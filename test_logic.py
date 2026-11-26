import os, asyncio, types, datetime as dt
os.environ.setdefault('DISCORD_TOKEN', 'x'); os.environ['DRY_RUN'] = '1'
import bot as B

caught = []
async def fake_act(member, items, reason, trigger): caught.append((member.id, reason, len(items)))
b = B.FTBot(); b.act_on_raid = fake_act

def msg(uid, cid, mid, text='', att=0):
    return types.SimpleNamespace(content=text, attachments=[0]*att, channel=types.SimpleNamespace(id=cid), id=mid)
mem = lambda uid: types.SimpleNamespace(id=uid)

async def main():
    # 1) raider: 3 channels quickly -> caught once
    for i, c in enumerate([1, 2, 3, 4]):
        await b.check_raid(msg(10, c, 100 + i, att=4), mem(10))
    # 2) normal user: 5 different messages in one channel -> not caught
    for i in range(5):
        await b.check_raid(msg(20, 1, 200 + i, f'thought {i}'), mem(20))
    # 3) flooder: same text 5 times in one channel -> caught
    for i in range(5):
        await b.check_raid(msg(30, 1, 300 + i, 'BUY NOW'), mem(30))
    # 4) two channels only -> not caught
    for i, c in enumerate([1, 2]):
        await b.check_raid(msg(40, c, 400 + i, 'hi'), mem(40))
    print(caught)
    assert [c[0] for c in caught] == [10, 30], caught
    foot = f'{B.TAG_LINK} uid=5 cid=6 mid=7'
    kv = dict(x.split('=', 1) for x in foot.split() if '=' in x); assert kv == {'uid': '5', 'cid': '6', 'mid': '7'}
    print('ALL OK')
asyncio.run(main())
