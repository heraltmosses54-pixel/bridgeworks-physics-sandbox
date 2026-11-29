[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/heraltmosses54-pixel/bridgeworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/heraltmosses54-pixel/bridgeworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# BRIDGEWORKS — Physics Sandbox

Build it. Break it. Fix it. A 2D physics sandbox where you build bridges,
towers and machines from beams, ropes, wheels and powder — then test them
against real goals.

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.mjs` and open
http://localhost:8080). No network, no build step, no install.

- **Build mode:** pick a part from the toolbar, click-drag to place it.
  Beams snap to a grid; hold Shift for fine placement. Right-click or the
  eraser deletes. Ctrl+Z undoes.
- **Test mode:** press ▶ TEST and watch the physics run — the cart crosses,
  the weight drops, the cannon fires. Beams glow green → amber → red as
  their stress rises, then snap. **1× / 2× / 0.5×** speed and **⏸ Pause**
  let you watch a collapse in slow motion; the first snap drops the sim
  to half speed by itself. The goal card always shows live **MAX STRESS**.
- **Free Play:** every part plus fire, water and gunpowder. Fire burns wood,
  water puts fire out (and makes steam), gunpowder chains explode. The
  goal card lists things to try — tick them all off.
- **Stars & bests:** every level pays ★★★ — finish, finish cheap (≤90% of
  budget), finish cheaper still (≤75%); the castle pays for balls to spare
  and 90%+ destruction. Best costs and stars are saved on the device and
  shown on the level tabs.

## Challenges

1. **Cross the Gap** — span the gorge and get the 500 kg cart across.
   Budget $1,000. A starter triangle is pre-built — extend it.
2. **Touch the Flag** — build a tower to the flag, then hold a 300 kg weight
   on top for 5 seconds. Budget $1,200.
3. **Knock It Down** — demolish the stone, brick and wood castle with
   3 cannonballs. Destroy 70% to win — the red TNT barrels chain-react.

## How it works

- Physics: [matter.js 0.20.0](https://brm.io/matter-js/) (MIT), vendored as
  `game/vendor/matter.min.js`.
- Everything else is original code in `game/src/`, split by job: `physics.js`
  (engine + stress + breakage), `parts.js` (part catalogue), `levels.js`
  (goals + scoring + per-level themes), `toolbar.js` (build UI), `input.js` (placement),
  `render.js` (canvas drawing), `particles.js` (debris, fire, water, smoke),
  `audio.js` (synthesised sound effects), `progress.js` (stars + bests),
  `shots.js` (deterministic screenshot staging), `main.js` (game loop + modes).
- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `buildDossier` from
  `vendor/makefun-game.ts`.

## Screenshots

`?shot=cover|goal|wreck|freeplay&seed=N` stages a deterministic scene
(autopilot builds, steps the physics a fixed number of ticks, then freezes)
so every screenshot is a real render of the game's own code.

## License

MIT — see [LICENSE](LICENSE).
