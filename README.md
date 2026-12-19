# sunset-courier-sky-ring-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/putriindahamelia28/sunset-courier-sky-ring-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/putriindahamelia28/sunset-courier-sky-ring-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Sunset Courier — Sky Ring Run.** Pilot a little mail biplane over a sunset archipelago and thread 12 gold sky rings, in order, before the clock runs out. Perfect lines (+500), combo streaks, gold stars (+250) and barrel rolls (+100 style) pad the score; storm balloons, rock spires and a ring-9 crosswind try to stop the mail. The sea and the ceiling bounce you back instead of ending the run — only hazards (3 hull) and the clock can stop the delivery, and a missed ring costs 6 seconds and loops ahead, so the run can always still be won.

Three seeded routes, each with its own sky, tighter rings, stronger crosswind and a saved best score:

- **Sunset** — 65 seconds, wide rings, learn the line.
- **Dusk** — 61 seconds, the true run under a magenta sky.
- **Night** — 57 seconds, moonlight, nav lights, the mail must fly.

The first ring arrives about 3 seconds in and hoops sit roughly 3.6 seconds apart at cruise, with a 10-second last-call banner before the sun sets. The HUD always shows score and combo, the 12-ring progress dots, time and hull, the current route, and the flight trio — speed in knots, compass heading, and altitude in feet with climb rate.

## Run it

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080 in desktop Chrome
```

Or simply open `game/index.html` in a browser — there is no build step.

## Controls

- **Mouse** steers by hover (move after clicking to fly); **touch** drags.
- **A/D or ←/→** bank, **W** climb, **S** dive, **Shift** boost, **Space** brake.
- **Double-tap A/D** barrel roll (+100), **1/2/3** pick a route on the title, **T** back to title, **P/Esc** pause, **M** mute (remembered between visits), **R** restart — press twice mid-flight, so a stray tap never throws a run away.
- Alt-tabbing auto-pauses and clears any latched steering key. A gold edge chevron points back to the ring if a hard bank pushes it off-frame, and `prefers-reduced-motion` disables screen shake and hit flash.

No network, no libraries, no asset files — plain Canvas 2D with a synthesized WebAudio pad loop and sound effects. The title screen flies itself on autopilot behind the menu; what you watch is the real game. Best scores and the mute choice persist per route in `localStorage`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=th2a97eh&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
