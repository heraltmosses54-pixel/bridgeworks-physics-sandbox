# BRIDGEWORKS — build it, break it, fix it

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/heraltmosses54-pixel/bridgeworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/heraltmosses54-pixel/bridgeworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the make.fun bounty
`best-physics-sandbox-game-20261129-0300`. Build structures from wood,
steel, rope, wheels, crates and bombs — then test them, watch the beams
glow green → amber → red under stress, snap with a crack, and fix the
design. Six modes:

1. **Cross the Gap** — span a 520 px gorge and get the 500 kg cart across ($1,000 budget).
2. **Touch the Flag** — build a tower to the flag 560 px up, hold a 300 kg weight for 5 s ($1,200).
3. **Knock It Down** — demolish a stone/brick/wood castle with 3 cannonballs; TNT chain-reacts.
4. **Launch It** — build a catapult arm and fling a ball at three distant rings.
5. **Free Play** — every part plus fire, water and gunpowder. Wood burns, water makes steam, powder chains explode. Wind, gravity and wrecking-ball tools included.
6. **The Heavy Haul** — span a wider 680 px gorge and get the 1,200 kg three-axle truck across ($1,600 budget).

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` on localhost).
Click a part in the left toolbar, click-drag on the canvas to place it.
Beams snap to a grid (hold Shift for fine placement). Right-click erases.
Ctrl+Z undoes. Press **▶ TEST** (or Space) to run the physics; the first
beam snap drops the sim to half speed so you can see it. Stars (★★★ per
level) and best costs save on your device.

## Tech

- Matter.js 0.20.0, vendored as `game/vendor/matter.min.js` — the only library.
- Plain static files: no build step, no network at runtime, no audio files
  (WebAudio synth SFX), procedural canvas textures (wood grain, steel
  rivets, brick coursing, stone speckle).
- Deterministic staged screenshots: `?shot=cover|goal|wreck|freeplay&seed=N`
  builds a structure, steps the physics a fixed number of ticks, and freezes.

## Run the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
