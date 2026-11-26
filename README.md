# Future Thinkers Community mod bot

Runs 24/7 on Coolify (mikeg-main). The behaviour is described in the docstring at the top of `bot.py`.

Env vars: `DISCORD_TOKEN` (required), `REGULARS_ROLE_ID`, and the optional tuning vars listed at the top of `bot.py`. `DRY_RUN=1` logs and alerts but takes no action.

Slash commands (mods only): `/regular member [remove]` and `/digest`.

To test locally: `DRY_RUN=1 python bot.py` (stop the Coolify copy first, or both will act). Run `python test_logic.py` to check the raid detection.
