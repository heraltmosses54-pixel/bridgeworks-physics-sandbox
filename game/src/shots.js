// BRIDGEWORKS — shots.js: deterministic staged screenshots (?shot=<name>&seed=N).
// Autopilot builds a structure, steps the physics a FIXED number of ticks,
// then freezes — every shot is reproducible and a real render.
// Shot mode shows the FULL page UI (see styles.css), so the cameras here
// are framed for the smaller canvas area, not fullscreen.
import { RNG } from './random.js';
import { costFor } from './parts.js';
import { catapultStep } from './catapult.js';

function stepN(G, n) {
  for (let i = 0; i < n; i++) {
    G.sim.step(G);
    // Mirror the live loop: the catapult's swing-hold, arm stop and ring
    // scoring live in catapultStep, not in sim.step.
    if (G.level.id === 'catapult' && G.testing) catapultStep(G.sim, G);
    G.particles.update(1 / 60); G.time += 1 / 60;
  }
}

export function stageShot(G, name, seed = 42) {
  const rng = new RNG(seed);
  G.rng = rng;
  G.freeBuild = true; // staging ignores budget
  if (name === 'cover') stageCover(G);
  else if (name === 'goal') stageGoal(G);
  else if (name === 'wreck') stageWreck(G);
  else if (name === 'freeplay') stageFreeplay(G);
  else stageCover(G);
  G.freeBuild = false;
  // Plausible spend for the staged structure (so the goal card reads true).
  G.spent = G.sim.beams.reduce((n, b) => n + costFor(b.kind, b.len), 0)
    + G.sim.items.reduce((n, it) => n + costFor(it.kind), 0);
  G.frozen = true;
  G.won = false; // no modal/ribbon in shots — the scene is the subject
  G.shotReady = true;
  if (window.__shotDone) window.__shotDone(name);
}

function stageCover(G) {
  G.loadLevel('gap');
  // Remove the starter triangle — the staged truss is a flat deck the cart
  // rolls straight across at cliff level.
  for (const b of [...G.sim.beams]) if (b.starter) G.sim.removeBeam(b);
  const B = (x1, y1, x2, y2, k = 'wood') => G.placeBeam(k, x1, y1, x2, y2, true);
  // Flat deck at cliff level + deep truss below it.
  B(380, 632, 520, 632); B(520, 632, 660, 632); B(660, 632, 780, 632); B(780, 632, 900, 632);
  B(380, 652, 520, 672); B(520, 672, 780, 672); B(780, 672, 900, 652);
  B(520, 632, 520, 672); B(660, 632, 660, 672); B(780, 632, 780, 672);
  B(380, 632, 520, 672); B(520, 632, 660, 672); B(660, 632, 780, 672); B(780, 632, 900, 652);
  B(520, 632, 660, 672, 'steel'); B(660, 632, 520, 672, 'steel');
  G.testing = true;
  stepN(G, 40); // cart drives onto the bridge and the truss takes load
  G.testing = false; // stop the drive for the rest of the staging
  // Stress the picture: several beams amber/red, one snapped beam falling.
  const beams = G.sim.beams;
  beams.forEach((b, i) => { if (i % 3 === 0) b.stress = 0.62; if (i % 4 === 1) b.stress = 0.88; });
  if (beams[10]) beams[10].stress = 1.15;
  // The victim is the left-of-centre diagonal (beams[10]): when it snaps
  // it drops down-left into the gorge, clear of the cart at mid-span.
  const victim = beams[10];
  if (victim && victim.cons.length) {
    const { Composite } = window.Matter;
    const gone = victim.cons.shift();
    if (gone) {
      Composite.remove(G.sim.engine.world, gone.c);
      for (const other of victim.cons.filter((x) => x.lx === gone.lx)) Composite.remove(G.sim.engine.world, other.c);
      victim.cons = victim.cons.filter((x) => x.lx !== gone.lx);
    }
    victim.broken = true;
    window.Matter.Body.setVelocity(victim.body, { x: -1.5, y: 3 });
    window.Matter.Body.setAngularVelocity(victim.body, -0.4);
    G.particles.chips(victim.body.position.x, victim.body.position.y, 18);
    G.particles.dust(victim.body.position.x, victim.body.position.y, 12);
  }
  stepN(G, 6); // the snapped beam has just started to fall — still readable, dust in the air
  // Frame the cart upright, mid-span, for the freeze — done LAST so the
  // drive and the snap can't tip it over. Wheels move with the body, and
  // the angle is reset, or the wheel constraints yank it back.
  if (G.sim.cart) {
    const M = window.Matter;
    M.Body.setPosition(G.sim.cart.body, { x: 640, y: 580 });
    M.Body.setAngle(G.sim.cart.body, 0);
    M.Body.setVelocity(G.sim.cart.body, { x: 0, y: 0 });
    M.Body.setAngularVelocity(G.sim.cart.body, 0);
    M.Body.setPosition(G.sim.cart.wheels[0], { x: 614, y: 602 });
    M.Body.setPosition(G.sim.cart.wheels[1], { x: 666, y: 602 });
    for (const w of G.sim.cart.wheels) {
      M.Body.setAngle(w, 0);
      M.Body.setVelocity(w, { x: 0, y: 0 });
      M.Body.setAngularVelocity(w, 0);
    }
    // No settling steps after the reposition: the frame is frozen for the
    // shot, and extra ticks let the wheel constraints yank the cart tilted.
  }
  G.camera = { cx: 640, cy: 590, zoom: 2.2 };
}

function stageGoal(G) {
  G.loadLevel('flag');
  const B = (x1, y1, x2, y2, k = 'wood') => G.placeBeam(k, x1, y1, x2, y2, true);
  // Tall tower filling the frame vertically, cross-braced. Long beams
  // (124 px cells) — fewer joints, stiffer frame.
  const xs = [600, 680];
  for (let y = 640; y > 140; y -= 124) {
    B(xs[0], y, xs[0], y - 124, y > 400 ? 'steel' : 'wood');
    B(xs[1], y, xs[1], y - 124, y > 400 ? 'steel' : 'wood');
    if (y < 640) B(xs[0], y, xs[1], y); // no rung at ground level — it would sit half-buried in the ground
    if (y > 200) { B(xs[0], y, xs[1], y - 124); B(xs[1], y, xs[0], y - 124); }
  }
  B(xs[0], 144, xs[1], 144); // top rung
  G.sim.makeWeight(640, 116); // bottom of the weight just kisses the top rung
  G.testing = true;
  stepN(G, 60); // weight settles on top of the standing tower
  G.sim.beams.forEach((b, i) => { if (i % 6 === 2) b.stress = 0.6; if (i === 10) b.stress = 0.88; });
  G.camera = { cx: 640, cy: 345, zoom: 1.2 };
}

function stageWreck(G) {
  G.loadLevel('castle');
  G.testing = true;
  G.cannonAngle = -16;
  G.fireCannon();
  stepN(G, 16); // cannonball mid-flight with a motion trail
  // TNT flash: blow one barrel, blocks tumble with debris and dust.
  const t = G.sim.tnt[0];
  if (t) {
    const { Composite } = window.Matter;
    const { x, y } = t.body.position;
    Composite.remove(G.sim.engine.world, t.body);
    G.sim.tnt = G.sim.tnt.filter((v) => v !== t);
    G.sim.explode(x, y, 200, G);
  }
  G.particles.dust(940, 560, 16);
  G.particles.dust(880, 600, 12);
  stepN(G, 14); // blocks just starting to tumble — the castle is still readable
  G.camera = { cx: 860, cy: 560, zoom: 1.75 };
}

// freeplay.jpg is now the Launch It level: the catapult is the new depth
// (fire/water/powder is already evidenced by the wreck explosion and the
// Free Play tab). Release, let the ball fly to a ring and score — freeze
// right at the score so the arm is swung up and the goal card reads the
// ring hit. The ball's real flight path is recorded and re-dotted at the
// freeze (trail particles only live 0.35 s, so the early arc would
// otherwise have faded by landing time).
function stageFreeplay(G) {
  G.loadLevel('catapult');
  G.testing = true;
  G.releaseCatapult();
  const path = [];
  let apexY = 596, n = 0;
  while (!G.sim.catapult.scored && n < 300) {
    stepN(G, 1);
    n++;
    const bp = G.sim.catapult.ball.body.position;
    path.push({ x: bp.x, y: bp.y });
    if (bp.y < apexY) apexY = bp.y;
  }
  stepN(G, 2);
  for (let i = 0; i < path.length; i += 3) G.particles.trail(path[i].x, path[i].y);
  window.__shotDebug = { apexY: Math.round(apexY), ticks: n, ring: G.sim.catapult.ring, ball: { x: Math.round(G.sim.catapult.ball.body.position.x), y: Math.round(G.sim.catapult.ball.body.position.y) } };
  G.camera = { cx: 667, cy: 420, zoom: 1.18 };
}
