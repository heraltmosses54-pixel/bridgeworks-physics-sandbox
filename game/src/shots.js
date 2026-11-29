// BRIDGEWORKS — screenshot autopilot. One job: stage a deterministic
// scene for each screenshot (?shot=cover|goal|wreck|freeplay&seed=N):
// build the structure with scripted placements, run the test, step the
// physics a fixed number of 60 Hz ticks, then freeze on the frame.
// Nothing here is random except through the game's seeded rng.
import { CFG } from './config.js';

const DT = 1000 / 60;

function stepN(game, n, logEvery) {
  for (let i = 0; i < n; i++) {
    game.tick(DT);
    if (logEvery && (i + 1) % logEvery === 0) {
      const beams = game.physics.beams.length;
      const cart = game.cart;
      const maxStrain = game.physics.beams.length
        ? Math.max(...game.physics.beams.map((b) => b.strain)).toFixed(2)
        : '0';
      console.log(`[shot] tick ${i + 1} beams=${beams} cart=${cart ? `${Math.round(cart.body.position.x)},${Math.round(cart.body.position.y)}` : 'none'} maxStrain=${maxStrain}`);
    }
  }
}

// Build a beam for free (no budget in shot mode).
function beam(game, x1, y1, x2, y2, material = 'wood') {
  game.placeBeam(x1, y1, x2, y2, material, 0, true);
}

function shotCover(game) {
  // GAP level: a full Warren-truss bridge (8 diagonals). The top chord
  // sits 100 px above the deck so the 500 kg cart (66 px tall) clears it;
  // steep beams do not collide with the cart (through-truss: the truss
  // is beside the road, the cart rolls on the flat deck).
  game.loadLevel('gap');
  const B = [380, 510, 640, 770, 900];
  const T = [445, 575, 705, 835];
  const TY = 520;
  // Deck (steel: the cart needs something to roll on).
  for (let i = 0; i < 4; i++) beam(game, B[i], 620, B[i + 1], 620, 'steel');
  // Top chord.
  for (let i = 0; i < 3; i++) beam(game, T[i], TY, T[i + 1], TY, 'wood');
  // Diagonals — Warren zigzag, deck to top chord and back. The two
  // middle diagonals are deliberately OMITTED: the deck sags 20 px under
  // the cart there, which is the drama — it holds, but it works hard.
  beam(game, B[0], 620, T[0], TY);
  beam(game, T[0], TY, B[1], 620);
  beam(game, B[1], 620, T[1], TY);
  beam(game, T[2], TY, B[3], 620);
  beam(game, B[3], 620, T[3], TY);
  beam(game, T[3], TY, B[4], 620);
  game.startTest();
  stepN(game, game.__shotSteps || 180, game.__shotLog); // 3 s: cart mid-gap, deck sagging 20 px under it.
}

function shotGoal(game) {
  // TOWER level: an X-braced tower to the flag, weight dropped on top,
  // held 4.2 of 5 seconds — stress colours everywhere, flag in frame.
  game.loadLevel('tower');
  const xs = [560, 720];
  const ys = [620, 530, 440, 350, 260, 170, 80];
  for (let li = 0; li < ys.length - 1; li++) {
    const y0 = ys[li];
    const y1 = ys[li + 1];
    // All-steel frame: a 6-level tower only holds the 300 kg weight if
    // the uprights and horizontals are steel throughout (wood top
    // levels break under the drop). The X-braces stay wood.
    const mat = 'steel';
    beam(game, xs[0], y0, xs[0], y1, mat);
    beam(game, xs[1], y0, xs[1], y1, mat);
    // Cross-brace.
    beam(game, xs[0], y0, xs[1], y1, 'wood');
    beam(game, xs[1], y0, xs[0], y1, 'wood');
    // Horizontal.
    beam(game, xs[0], y1, xs[1], y1, mat);
  }
  // Small platform at the top.
  beam(game, 560, 80, 720, 80, 'steel');
  game.startTest();
  stepN(game, 30, game.__shotLog); // let the tower settle
  game.dropWeight();
  stepN(game, game.__shotSteps || 252, game.__shotLog); // 4.2 s of holding the 300 kg weight
}

function shotWreck(game) {
  // CASTLE level: three cannonballs aimed LOW at the base rows — a
  // castle falls from its feet. The balls drop ~80 px in flight, so aim
  // points sit ~80 px above the base rows they should smash (y~580).
  // The two TNT barrels in the brickwork chain-react when hit. Extra
  // settle ticks let the verdict fire so the WIN banner is in frame.
  // All three balls converge on the TNT column (x=970): the first
  // detonates the barrels, the blast takes the middle out, the rest
  // mop up the leaning remains. Staggered heights so each ball finds
  // a different row.
  game.loadLevel('castle');
  // Camera (A3): zoom onto the castle so the frame is rubble and
  // banner, not empty sky. The cannon sits off-frame left; the balls
  // fly in from the edge.
  game.camera = { cx: 920, cy: 500, zoom: 1.2 };
  game.startTest();
  game.cannonFire({ x: 970, y: 520 });
  stepN(game, 48, game.__shotLog); // 0.8 s
  game.cannonFire({ x: 970, y: 480 });
  stepN(game, 48, game.__shotLog); // 0.8 s
  game.cannonFire({ x: 970, y: 545 });
  stepN(game, game.__shotSteps || 420, game.__shotLog); // 7 s: collapse, dust, verdict + banner (settle forces at 4 s, needs 2 s)
}

function shotFree(game) {
  // FREE PLAY: a wood pile on fire, a water stream from the left, a
  // gunpowder trail lit mid-chain, a bomb about to go off — staged
  // big and centred, with the camera zoomed onto the action (A3)
  // instead of a small cluster under empty sky.
  game.loadLevel('free');
  game.camera = { cx: 780, cy: 520, zoom: 1.3 };
  // Wood pile: stacked beams and crates at centre.
  beam(game, 760, 620, 900, 620, 'wood');
  beam(game, 780, 600, 880, 600, 'wood');
  beam(game, 800, 580, 860, 580, 'wood');
  game.placeFree('crate', 830, 560);
  game.placeFree('crate', 790, 560);
  game.placeFree('ball', 920, 600);
  game.placeFree('wheel', 720, 600);
  // Gunpowder trail from the pile to the left, lit at the pile end.
  for (let x = 760; x >= 600; x -= 16) game.paintAt('powder', x, 616);
  // Bomb at the end of the trail.
  game.placeFree('bomb', 580, 600);
  // Fire on the wood pile.
  for (let i = 0; i < 10; i++) game.paintAt('fire', 800 + (i % 5) * 8, 585);
  // Water stream arcing in from the upper left onto the fire.
  for (let i = 0; i < 24; i++) game.paintAt('water', 520 + i * 6, 280 + i * 8);
  game.startTest();
  stepN(game, game.__shotSteps || 200, game.__shotLog); // 3.3 s: fire spreading, powder lit, water falling, bomb going off
}

export function runShot(game, shot, seed) {
  const shots = { cover: shotCover, goal: shotGoal, wreck: shotWreck, freeplay: shotFree };
  const fn = shots[shot];
  if (!fn) {
    document.title = 'READY';
    window.__shotReady = true;
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const steps = parseInt(params.get('steps') || '0', 10);
  const logEvery = params.get('log') ? 20 : 0;
  game.__shotSteps = steps;
  game.__shotLog = logEvery;
  window.__shotLog = !!logEvery;
  fn(game);
}
