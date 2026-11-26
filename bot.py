"""Future Thinkers Community moderation bot.

What it does:
  * Raid catcher: a member with no role who posts in RAID_CHANNELS+ channels within RAID_WINDOW
    seconds, or floods the same message, is timed out for 24h and their recent posts are deleted.
    An alert goes to the mod channel with ✅ (ban) / ❌ (release) reactions. Bans only happen when a
    mod or admin reacts ✅.
  * New-account link watch: accounts younger than NEW_ACCOUNT_DAYS posting a link get flagged
    (✅ ban / 🗑 delete message / ❌ dismiss). Nothing happens without a mod reaction.
  * Auto-Regulars: members who post on REG_DAYS different days (REG_MSGS+ messages) get the
    Regulars role, which allows images and link previews. /regular lets mods grant it by hand.
  * Daily digest in the mod channel.
State lives in memory and in the alert embeds themselves, so a restart loses nothing important.
"""
import os, re, asyncio, logging, datetime as dt
from collections import defaultdict, deque

import discord
from discord import app_commands
from aiohttp import web

log = logging.getLogger('ftbot')
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')

TOKEN = os.environ['DISCORD_TOKEN']
GUILD_ID = int(os.getenv('GUILD_ID', '499983772930932747'))
MOD_CHANNEL_ID = int(os.getenv('MOD_CHANNEL_ID', '857766913877868645'))      # #🤖-bot-mod-actions
REGULARS_ROLE_ID = int(os.getenv('REGULARS_ROLE_ID', '0'))
PING_USER_IDS = [int(x) for x in os.getenv('PING_USER_IDS', '367406809104777217').split(',') if x]
RAID_CHANNELS = int(os.getenv('RAID_CHANNELS', '3'))
RAID_WINDOW = int(os.getenv('RAID_WINDOW', '180'))
FLOOD_COUNT = int(os.getenv('FLOOD_COUNT', '5'))
FLOOD_WINDOW = int(os.getenv('FLOOD_WINDOW', '60'))
NEW_ACCOUNT_DAYS = int(os.getenv('NEW_ACCOUNT_DAYS', '7'))
REG_MSGS = int(os.getenv('REG_MSGS', '5'))
REG_DAYS = int(os.getenv('REG_DAYS', '2'))
REG_MIN_MEMBER_DAYS = int(os.getenv('REG_MIN_MEMBER_DAYS', '3'))
SEED_DAYS = int(os.getenv('SEED_DAYS', '60'))
DIGEST_HOUR_UTC = int(os.getenv('DIGEST_HOUR_UTC', '17'))                     # 9am Pacific (winter)
DRY_RUN = os.getenv('DRY_RUN', '0') == '1'
PORT = int(os.getenv('PORT', '8080'))

LINK_RE = re.compile(r'https?://|discord\.gg/|www\.', re.I)
TAG_RAID, TAG_LINK = 'FT-RAID', 'FT-LINK'
BAN, RELEASE, DELETE = '✅', '❌', '🗑️'

intents = discord.Intents.default()
intents.members = True
intents.message_content = True
intents.auto_moderation_execution = True


def utcnow():
    return dt.datetime.now(dt.timezone.utc)


class FTBot(discord.Client):
    def __init__(self):
        super().__init__(intents=intents)
        self.tree = app_commands.CommandTree(self)
        self.recent = defaultdict(deque)          # uid -> deque[(ts, channel_id, message_id, fingerprint)]
        self.active_days = defaultdict(set)        # uid -> {date}
        self.msg_counts = defaultdict(int)         # uid -> messages seen (seed + live)
        self.handled = {}                          # uid -> ts of last raid action (avoid double alerts)
        self.stats = self.fresh_stats()
        self.started = utcnow()

    @staticmethod
    def fresh_stats():
        return {'messages': 0, 'by_channel': defaultdict(int), 'posters': set(), 'joins': 0, 'leaves': 0,
                'raids': 0, 'flags': 0, 'automod': 0, 'promoted': [], 'since': utcnow()}

    # ---------- helpers ----------
    @property
    def guild(self):
        return self.get_guild(GUILD_ID)

    @property
    def mod_channel(self):
        return self.get_channel(MOD_CHANNEL_ID)

    def is_staff(self, member):
        return isinstance(member, discord.Member) and (member.guild_permissions.ban_members or member.guild_permissions.administrator)

    def is_untrusted(self, member):
        """Members with no role at all (everyone except @everyone)."""
        return isinstance(member, discord.Member) and not member.bot and len(member.roles) <= 1

    async def mod_post(self, **kw):
        ch = self.mod_channel
        if ch is None:
            log.error('mod channel missing'); return None
        return await ch.send(**kw)

    # ---------- startup ----------
    async def setup_hook(self):
        g = discord.Object(id=GUILD_ID)
        self.tree.copy_global_to(guild=g)
        await self.tree.sync(guild=g)
        self.loop.create_task(self.health_server())
        self.loop.create_task(self.digest_loop())

    async def on_ready(self):
        log.info('logged in as %s (dry_run=%s)', self.user, DRY_RUN)
        if not getattr(self, '_seeded', False):
            self._seeded = True
            self.loop.create_task(self.seed_activity())

    async def seed_activity(self):
        """Read the last SEED_DAYS of history so auto-Regulars counts survive restarts."""
        after = utcnow() - dt.timedelta(days=SEED_DAYS)
        n = 0
        for ch in self.guild.text_channels:
            perms = ch.permissions_for(self.guild.me)
            if not perms.read_message_history:
                continue
            try:
                async for m in ch.history(limit=None, after=after):
                    if not m.author.bot:
                        self.active_days[m.author.id].add(m.created_at.date())
                        self.msg_counts[m.author.id] += 1
                        n += 1
            except discord.HTTPException as e:
                log.warning('seed %s: %s', ch.name, e)
        log.info('seeded %d messages from %d people', n, len(self.msg_counts))

    async def health_server(self):
        async def ok(_):
            return web.Response(text='ok' if self.is_ready() else 'starting')
        app = web.Application(); app.router.add_get('/', ok); app.router.add_get('/health', ok)
        runner = web.AppRunner(app); await runner.setup()
        await web.TCPSite(runner, '0.0.0.0', PORT).start()

    # ---------- message handling ----------
    async def on_message(self, m: discord.Message):
        if m.guild is None or m.guild.id != GUILD_ID or m.author.bot or m.webhook_id:
            return
        self.stats['messages'] += 1
        self.stats['by_channel'][getattr(m.channel, 'name', '?')] += 1
        self.stats['posters'].add(m.author.id)
        self.active_days[m.author.id].add(m.created_at.date())
        self.msg_counts[m.author.id] += 1

        member = m.author if isinstance(m.author, discord.Member) else m.guild.get_member(m.author.id)
        if member is None or self.is_staff(member):
            return
        if self.is_untrusted(member):
            await self.check_raid(m, member)
            await self.check_new_account_link(m, member)
            await self.maybe_promote(member)

    async def check_raid(self, m, member):
        now = utcnow()
        fp = (m.content.strip().lower()[:200], len(m.attachments))
        q = self.recent[member.id]
        q.append((now, m.channel.id, m.id, fp))
        while q and (now - q[0][0]).total_seconds() > max(RAID_WINDOW, FLOOD_WINDOW):
            q.popleft()
        chans = {c for t, c, _, _ in q if (now - t).total_seconds() <= RAID_WINDOW}
        flood = [x for x in q if (now - x[0]).total_seconds() <= FLOOD_WINDOW and x[3] == fp]
        reason = None
        if len(chans) >= RAID_CHANNELS:
            reason = f'posted in {len(chans)} channels within {RAID_WINDOW // 60} min'
        elif len(flood) >= FLOOD_COUNT:
            reason = f'posted the same message {len(flood)} times within {FLOOD_WINDOW}s'
        if not reason:
            return
        last = self.handled.get(member.id)
        if last and (now - last).total_seconds() < 600:
            # already caught: keep deleting new posts silently
            if not DRY_RUN:
                try: await m.delete()
                except discord.HTTPException: pass
            return
        self.handled[member.id] = now
        self.stats['raids'] += 1
        await self.act_on_raid(member, list(q), reason, m)

    async def act_on_raid(self, member, items, reason, trigger):
        deleted = 0
        sample = (trigger.content or '')[:300] or f'[{len(trigger.attachments)} attachment(s), no text]'
        chan_names = sorted({getattr(self.get_channel(c), 'name', str(c)) for _, c, _, _ in items})
        if not DRY_RUN:
            try:
                await member.timeout(dt.timedelta(hours=24), reason=f'Raid catcher: {reason}')
            except discord.HTTPException as e:
                log.warning('timeout failed: %s', e)
            for _, cid, mid, _ in items:
                ch = self.get_channel(cid)
                try:
                    await ch.get_partial_message(mid).delete(); deleted += 1
                except discord.HTTPException:
                    pass
                await asyncio.sleep(0.3)
        e = discord.Embed(title='Raid caught' + (' (DRY RUN - nothing done)' if DRY_RUN else ''),
                          colour=discord.Colour.red(), timestamp=utcnow(),
                          description=f'{member.mention} `{member}` {reason}.\n'
                                      f'{"Timed out 24h, " + str(deleted) + " posts deleted." if not DRY_RUN else ""}')
        e.add_field(name='Account created', value=discord.utils.format_dt(member.created_at, 'R'))
        e.add_field(name='Joined server', value=discord.utils.format_dt(member.joined_at, 'R') if member.joined_at else '?')
        e.add_field(name='Channels', value=', '.join('#' + n for n in chan_names)[:1000] or '-', inline=False)
        e.add_field(name='Sample', value=sample, inline=False)
        e.add_field(name='What now', value=f'{BAN} ban (deletes their last 7 days)   {RELEASE} release (remove timeout)', inline=False)
        e.set_footer(text=f'{TAG_RAID} uid={member.id}')
        pings = ' '.join(f'<@{u}>' for u in PING_USER_IDS)
        msg = await self.mod_post(content=pings, embed=e, allowed_mentions=discord.AllowedMentions(users=True))
        if msg:
            await msg.add_reaction(BAN); await msg.add_reaction(RELEASE)
        log.info('raid: %s %s', member, reason)

    async def check_new_account_link(self, m, member):
        if not LINK_RE.search(m.content or ''):
            return
        age = (utcnow() - member.created_at).days
        if age >= NEW_ACCOUNT_DAYS:
            return
        self.stats['flags'] += 1
        e = discord.Embed(title='New account posted a link', colour=discord.Colour.orange(), timestamp=utcnow(),
                          description=f'{member.mention} `{member}` (account {age} days old) in {m.channel.mention}\n[jump to message]({m.jump_url})')
        e.add_field(name='Message', value=(m.content or '-')[:1000], inline=False)
        e.add_field(name='What now', value=f'{BAN} ban   {DELETE} delete message   {RELEASE} looks fine', inline=False)
        e.set_footer(text=f'{TAG_LINK} uid={member.id} cid={m.channel.id} mid={m.id}')
        msg = await self.mod_post(embed=e)
        if msg:
            for r in (BAN, DELETE, RELEASE):
                await msg.add_reaction(r)

    async def maybe_promote(self, member):
        if not REGULARS_ROLE_ID or member.id in self.handled:
            return
        if self.msg_counts[member.id] < REG_MSGS or len(self.active_days[member.id]) < REG_DAYS:
            return
        if member.joined_at and (utcnow() - member.joined_at).days < REG_MIN_MEMBER_DAYS:
            return
        role = member.guild.get_role(REGULARS_ROLE_ID)
        if role is None or role in member.roles:
            return
        if not DRY_RUN:
            await member.add_roles(role, reason='Auto-Regulars: active on several days')
        self.stats['promoted'].append(str(member))
        await self.mod_post(content=f'⭐ {member.mention} `{member}` is now a **Regular** '
                                    f'({self.msg_counts[member.id]} messages over {len(self.active_days[member.id])} days).'
                                    + (' (DRY RUN)' if DRY_RUN else ''),
                            allowed_mentions=discord.AllowedMentions.none())

    # ---------- mod reactions ----------
    async def on_raw_reaction_add(self, p: discord.RawReactionActionEvent):
        if p.channel_id != MOD_CHANNEL_ID or p.user_id == self.user.id:
            return
        emoji = str(p.emoji)
        if emoji not in (BAN, RELEASE, DELETE, '🗑'):
            return
        g = self.guild
        mod = p.member or g.get_member(p.user_id)
        if not self.is_staff(mod):
            return
        msg = await self.mod_channel.fetch_message(p.message_id)
        if msg.author.id != self.user.id or not msg.embeds or not msg.embeds[0].footer.text:
            return
        e = msg.embeds[0]
        foot = e.footer.text
        if 'DONE' in foot:
            return
        kv = dict(x.split('=', 1) for x in foot.split() if '=' in x)
        uid = int(kv['uid'])
        result = None
        try:
            if emoji == BAN:
                await g.ban(discord.Object(id=uid), delete_message_seconds=7 * 86400, reason=f'Approved by {mod} via raid catcher')
                result = f'{BAN} Banned by {mod.display_name}'
            elif emoji == RELEASE:
                target = g.get_member(uid)
                if target and target.is_timed_out():
                    await target.timeout(None, reason=f'Released by {mod}')
                self.handled.pop(uid, None)
                result = f'{RELEASE} Released / dismissed by {mod.display_name}'
            elif emoji in (DELETE, '🗑') and foot.startswith(TAG_LINK):
                ch = self.get_channel(int(kv['cid']))
                await ch.get_partial_message(int(kv['mid'])).delete()
                result = f'{DELETE} Message deleted by {mod.display_name}'
        except discord.HTTPException as ex:
            result = f'⚠️ Failed: {ex}'
        if result:
            e.colour = discord.Colour.dark_grey()
            e.add_field(name='Outcome', value=result, inline=False)
            e.set_footer(text=foot + ' DONE')
            await msg.edit(embed=e)

    # ---------- other events ----------
    async def on_member_join(self, member):
        if member.guild.id == GUILD_ID:
            self.stats['joins'] += 1

    async def on_member_remove(self, member):
        if member.guild.id == GUILD_ID:
            self.stats['leaves'] += 1

    async def on_automod_action(self, execution):
        if execution.guild_id == GUILD_ID and execution.action.type == discord.AutoModRuleActionType.block_message:
            self.stats['automod'] += 1

    # ---------- daily digest ----------
    async def digest_loop(self):
        await self.wait_until_ready()
        while not self.is_closed():
            now = utcnow()
            nxt = now.replace(hour=DIGEST_HOUR_UTC, minute=0, second=0, microsecond=0)
            if nxt <= now:
                nxt += dt.timedelta(days=1)
            await asyncio.sleep((nxt - now).total_seconds())
            try:
                await self.post_digest()
            except Exception:
                log.exception('digest failed')

    async def post_digest(self):
        s = self.stats
        top = sorted(s['by_channel'].items(), key=lambda kv: -kv[1])[:5]
        lines = [f'**Daily digest** since {discord.utils.format_dt(s["since"], "f")}',
                 f'Messages: **{s["messages"]}** from **{len(s["posters"])}** people'
                 + (f' (top: {", ".join(f"#{c} {n}" for c, n in top)})' if top else ''),
                 f'Joins: {s["joins"]}  ·  Leaves: {s["leaves"]}  ·  Members: {self.guild.member_count}',
                 f'Raids caught: {s["raids"]}  ·  Link flags: {s["flags"]}  ·  AutoMod blocks: {s["automod"]}']
        if s['promoted']:
            lines.append('New Regulars: ' + ', '.join(s['promoted']))
        await self.mod_post(content='\n'.join(lines), allowed_mentions=discord.AllowedMentions.none())
        self.stats = self.fresh_stats()


bot = FTBot()


@bot.tree.command(name='regular', description='Give or remove the Regulars role (lets someone post images and link previews)')
@app_commands.describe(member='Who', remove='Remove the role instead of giving it')
@app_commands.default_permissions(ban_members=True)
async def regular(inter: discord.Interaction, member: discord.Member, remove: bool = False):
    role = inter.guild.get_role(REGULARS_ROLE_ID)
    if role is None:
        return await inter.response.send_message('Regulars role is not configured.', ephemeral=True)
    if remove:
        await member.remove_roles(role, reason=f'/regular by {inter.user}')
    else:
        await member.add_roles(role, reason=f'/regular by {inter.user}')
    await inter.response.send_message(f'{"Removed" if remove else "Gave"} Regulars {"from" if remove else "to"} {member.mention}.',
                                      ephemeral=True, allowed_mentions=discord.AllowedMentions.none())


@bot.tree.command(name='digest', description='Post the moderation digest now')
@app_commands.default_permissions(ban_members=True)
async def digest(inter: discord.Interaction):
    await inter.response.send_message('Posting digest in the mod channel.', ephemeral=True)
    await bot.post_digest()


if __name__ == '__main__':
    bot.run(TOKEN, log_handler=None)
