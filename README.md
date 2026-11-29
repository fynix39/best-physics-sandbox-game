[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/fynix39/best-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/fynix39/best-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built for the [best-physics-sandbox-game bounty on make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).

# TumbleWorks — a 2D physics sandbox

Build it. Break it. Drive it. TumbleWorks is an original 2D physics sandbox
that runs in a desktop browser from its own static files: no libraries, no
network, no build step. Open `game/index.html` (or run `node serve.ts` and
visit http://localhost:8080) and play with keyboard and mouse.

## What you can do

- **Build** — a toolbar spawns wooden blocks, planks, balls, wheels, ropes
  and a drivable vehicle. Drag a plank to size it; hang ropes from the sky;
  weld two parts together with a joint that snaps when overloaded.
- **Break** — the world runs on a verlet particle engine: gravity, circle
  and segment collisions, and distance joints with real break thresholds.
  Towers lean, bridges sag and snap under too much weight, and a wrecking
  ball on a rope smashes whatever it hits. Stress shows on the joints
  before they give way.
- **Drive** — spawn the vehicle and drive it with **A / D** (or the arrow
  keys). **Space** fires the boost thruster, so you can jump the gap or fly
  off the launch ramp.
- **Goals** — three challenges track your builds: knock the golden star off
  its ledge, bridge the gap and drive across it, and stack a tower five
  blocks high. Presets (Tower, Bridge, Catapult, Wrecker) give you a
  starting point; **Ctrl+Z** undoes, **P** pauses, and the gravity slider
  runs the yard from weightless to double Earth.
- **Sound** — every thud, snap, click and win chime is synthesized live
  with the WebAudio API. There are no audio files.

## How it is built

Vanilla JavaScript ES modules, split by job so each file does one thing:

- `game/src/physics.js` — verlet particles, distance sticks, static
  segment colliders, breakable joints, wheel motors
- `game/src/materials.js` — part factories (block, plank, ball, wheel,
  rope, vehicle, star target) and presets
- `game/src/tools.js` — the sandbox: tools, mouse and keyboard, undo,
  presets, challenges
- `game/src/render.js` — sky, ground, textured materials, strain glow,
  dust, placement ghosts
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files)
- `game/src/shots.js` — deterministic screenshot scenes: each plays the
  real physics forward from a seeded yard for a fixed number of steps
- `game/src/main.js` — the game loop and wiring

The four images in `screenshots/` are real renders of the game's own code,
taken in a browser from deterministic scenes (`shots.json`): a tower
mid-collapse with the wrecker swinging and the vehicle off the ramp (the
cover), a half-built bridge with a plank being placed, a bridge snapping
under a vehicle, and the result — the star knocked down and the vehicle
across the gap.

## Handing it in

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library in
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
