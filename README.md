# sunset-courier-sky-ring-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/putriindahamelia28/sunset-courier-sky-ring-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/putriindahamelia28/sunset-courier-sky-ring-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Sunset Courier — Sky Ring Run: pilot a little mail biplane over a sunset archipelago and thread 12 gold sky rings before the clock runs out. Perfect lines, combo streaks, gold stars and barrel rolls pad the score; storm balloons, rock spires and a late crosswind try to stop the mail. Three routes — Sunset (65s), Dusk (61s), Night (57s) — each with its own sky, tighter rings, a ring-9 crosswind and a saved best score. First ring is ~3 seconds in; rings sit ~3.6 seconds apart at cruise, a 10-second last-call banner warns before the sun sets, and the sea and ceiling bounce you back instead of ending the run — only hazards and the clock can stop the mail.

## Run it

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080 in desktop Chrome
```

Mouse steers by hover (move after clicking to fly), touch drags; keyboard: A/D or ←/→ bank, W climb, S dive, Shift boost, Space brake, double-tap A/D barrel roll (+100), 1/2/3 pick route on the title, T back to title to change route, P pause, M mute (remembered between visits), R restart (press twice mid-flight, so a stray tap never throws a run away). Alt-tabbing auto-pauses and clears any latched steering key. A gold edge chevron points back to the ring if a hard bank pushes it off-frame, and `prefers-reduced-motion` disables screen shake and hit flash. A missed ring costs 6 seconds and loops ahead — the run can always still be won. No network, no build step, no libraries, no asset files — plain Canvas 2D with synthesized WebAudio sound and music.

---

<sub>Entered on [make.fun](https://make.fun/?ref=th2a97eh&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
