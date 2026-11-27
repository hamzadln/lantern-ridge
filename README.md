# lantern-ridge

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/hamzadln/lantern-ridge/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/hamzadln/lantern-ridge/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Lantern Ridge is a flight game over a coastal highland, in the browser, from plain files. You fly the Kestrel, a light single, out of Lantern Field at dawn: throttle and turn discipline, fuel that burns with the throttle, a wing that stops lifting when you get too slow, and three sorties that each want something different — put the aeroplane back on the strip, fly the five lit rings over the ridge, or drop parcels at three cut-off villages and get home on what is left of the fuel.

Everything is drawn on a canvas: the terrain from a seeded heightmap with a river, a coast, worked fields, forest and the town below the strip; the Kestrel in frame from the chase view; a six-pack instrument panel with a head-up display; and the lights on the runway at the end of it. No library, no asset, no network request: every file is in `game/`.

## The files

| file | what it does |
| --- | --- |
| `game/src/terrain.js` | the heightmap: the ridge, the river, the sea, the fields, the airfield's flat strip |
| `game/src/aircraft.js` | the flight model: lift, drag, stall, fuel, damage and the landing check |
| `game/src/render.js` | the ground, the sky, the clouds, the runway, the rings and the aeroplane |
| `game/src/instruments.js` | the six-pack and the engine gauges |
| `game/src/hud.js` | the head-up display: altitude, speed, heading, throttle, fuel |
| `game/src/missions.js` | the three sorties, the rings, the drop zones and the scoring |
| `game/src/input.js` | the keyboard and the mouse |
| `game/src/scenes.js` | the title, the briefing, the pause and the result screens |
| `game/src/shots.js` | the poses the screenshots are taken from |
| `game/src/main.js` | the loop, the states and the camera |

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080> and fly. The mouse is the stick; `W` climbs and `S` dives, `A` and `D` roll, `Shift` and `Ctrl` are the throttle, `C` changes between the chase and cockpit views, `Space` drops a parcel, `P` pauses.

To hand it in, the program at the root of this repository copies the game and the screenshots into the output directory and writes the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=3fs48rp2&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
