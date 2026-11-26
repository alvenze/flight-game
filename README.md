# Skyhaul — Ring Runner of Kestrel Valley

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/alvenze/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/alvenze/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

An original flight game built for make.fun's
[**Make the best flight game**](https://make.fun/bounty/best-flight-game-20261126-0057)
bounty ($500 in USDC, 50 places paid).

You are the dawn pilot of Kestrel Valley. From a chase camera (or the
cockpit, press C) you fly a cream-and-red high-wing tourer over a river
valley of patchwork fields, pine forest, a lake, a small town and one
asphalt runway, threading golden rings hung in the air and bringing her
home to land. Three sorties, rising wind, a wing that stalls, fuel that
burns, and a debrief that tells you honestly how it went.

## Screenshots

| | |
|---|---|
| ![Title screen over the valley at dawn](screenshots/1-title.jpg) | ![Threading the golden rings, HUD and instruments lit](screenshots/2-rings.jpg) |
| ![On final approach to the runway, gear down](screenshots/3-final.jpg) | ![Debrief after a clean landing](screenshots/4-debrief.jpg) |

## How to play

Serve the game folder with any static server, or use the bundled one:

```
node serve.ts            # then open http://localhost:8080
```

Then open `game/index.html` in a desktop browser. No build step, no
network request: every file the game loads lives under `game/`.

| Control | Keys |
|---|---|
| Pitch and bank | Arrow keys, WASD, or the mouse (a virtual stick) |
| Throttle up / down | Shift / Ctrl |
| Landing gear | G |
| Flaps (up, 1/2, full) | F |
| Air brake | B |
| Chase / cockpit camera | C |
| Pause | P |
| Restart the sortie | R |
| Take off / next sortie | Enter or click |

## The sorties

1. **Dawn Patrol** — eight golden rings on a tour of the valley, then land.
2. **River Run** — ten rings threading the river, low and quick; flying a
   ring under 500 ft earns the low-pass bonus.
3. **Summit Post** — six rings climbing the north rim to the summit, then
   the long way home. The wind is strongest up there.

Scoring: 100 points a ring plus a speed bonus, a low-pass bonus on the
river, 500 for a clean landing plus up to 150 for touching down on the
centreline, and a time bonus against par when every ring is flown.
Landings are judged like landings: slow, gentle, gear down, aligned with
the runway. A belly landing is survivable but ends the sortie and bends
the aeroplane; meeting the terrain any other way ends it outright.

## What is in the game

- A pseudo-3D chase view rendered on a 2D canvas: perspective ground
  strips sampled from a heightfield, so hills, the river, the lake, the
  field patchwork and the runway all sit in one world.
- A flight model with bank-to-turn, pitch/speed trade, stalls with a
  dropping nose, flaps and gear drag, ground effect's honest absence,
  wind that veers and gusts harder on later sorties, and fuel burn.
- Lit instruments: attitude indicator that rolls and pitches with you,
  airspeed dial with a red stall band, altimeter, compass strip,
  throttle and fuel bars, three green gear lights, flap readout.
- A HUD with altitude, airspeed, heading and vertical speed, a mission
  panel, a live minimap of the valley, and warnings for stall, low fuel
  and gear-up flight near the ground.
- Runway furniture: centreline dashes, threshold bars, edge lights,
  PAPI lights, hangars, a control tower and a windsock.
- Synthesised sound only (WebAudio): engine note following the
  throttle, wind following airspeed, ring chimes, gear clunks, a
  touchdown thump and a small fanfare for a clean landing.
- Screenshot scenes: `game/index.html?shot=start|play|final|end&seed=1`
  renders fixed scenes through the game's own code, which is how the
  screenshots in `screenshots/` were taken.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  library in `vendor/makefun-game.ts` (copied from the kit unchanged).
- `serve.ts` — a small static server for local play-testing.
- `game/index.html`, `game/style.css` — the page.
- `game/src/` — the game, one job per file: `config.js` (tuning),
  `random.js` (seeded noise), `world.js` (the valley), `plane.js`
  (flight model), `missions.js` (sorties, rings, scoring), `input.js`
  (keyboard and mouse), `audio.js` (synthesised sound), `render.js`
  (the chase camera), `hud.js` (instruments and screens), `shots.js`
  (screenshot scenes), `main.js` (the loop).

## Handing it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/game`, `out/screenshots` and `out/dossier.json`,
deterministically: two runs produce identical bytes.

## License

MIT — see `LICENSE`.
