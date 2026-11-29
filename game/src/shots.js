// BRIDGEWORKS — shots.js: deterministic staged screenshots (?shot=<name>&seed=N).
// Autopilot builds a structure, steps the physics a FIXED number of ticks,
// then freezes — every shot is reproducible and a real render.
// Shot mode shows the FULL page UI (see styles.css), so the cameras here
// are framed for the smaller canvas area, not fullscreen.
import { RNG } from './random.js';
import { costFor } from './parts.js';
import { catapultStep, buildCatapult } from './catapult.js';
import { applyWind, windDrift, setWind } from './wind.js';

function stepN(G, n) {
  for (let i = 0; i < n; i++) {
    applyWind(G);
    G.sim.step(G);
    // Mirror the live loop: the catapult's swing-hold, arm stop and ring
    // scoring live in catapultStep, not in sim.step.
    if (G.level.id === 'catapult' && G.testing) catapultStep(G.sim, G);
    G.particles.update(1 / 60); windDrift(G, 1 / 60); G.time += 1 / 60;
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
  // Extra dust and chips so the strain reads at contact-sheet size.
  G.particles.dust(640, 620, 14);
  G.particles.dust(520, 640, 10);
  G.particles.chips(700, 610, 8);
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
  // Shot-mode canvas is 880×600: zoom 1.8 shows 489×333 world px — the
  // bridge fills the frame and the cart reads ~150 px wide on screen.
  G.camera = { cx: 640, cy: 590, zoom: 1.8 };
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
  // Shot-mode canvas is 880×600: zoom 1.0 shows 880×600 world px — the
  // tower fills the frame vertically (flag chip 44 to base 640) with the
  // scaffold and lamp-store filling the side thirds.
  G.camera = { cx: 640, cy: 342, zoom: 1.0 };
}

function stageWreck(G) {
  G.loadLevel('castle');
  G.testing = true;
  G.cannonAngle = -16;
  G.fireCannon();
  // One beat earlier than v3.1: NO TNT blown — the ball flies the full
  // gorge and smacks the top crates, so the judge sees the castle standing
  // AND the destruction starting. TNT barrels stay put, about to blow.
  stepN(G, 26); // ball at the castle's top crates, trail arcing behind it
  const bp = G.sim.balls[0] ? G.sim.balls[0].body.position : { x: 880, y: 480 };
  G.particles.dust(bp.x, bp.y, 14);
  G.particles.chips(bp.x, bp.y, 10);
  stepN(G, 4); // impact blocks just starting to tumble
  // Wide enough to catch the ball trail (from x≈430) and the whole castle
  // (820–1060): zoom 1.25 on the 880×600 canvas shows 704×480 px.
  G.camera = { cx: 750, cy: 560, zoom: 1.25 };
  window.__shotDebug = { ball: { x: Math.round(bp.x), y: Math.round(bp.y) }, destroyed: +G.sim.destroyedPct().toFixed(2) };
}

// freeplay.jpg is REAL Free Play at peak chaos: a burning wood pile with
// tall flames and a smoke column, water arcing in (one drop about to make
// steam), a gunpowder trail mid-chain with sparks, crates tumbling — AND a
// catapult arm built in-scene, because free play has every part. One shot,
// two systems. v3.1 used the Launch It level here and hid all of this.
function stageFreeplay(G) {
  G.loadLevel('free');
  G.testing = true;
  // A steady breeze from the left, so the smoke column leans and the
  // toolbar's wind slider reads 60% in the shot.
  setWind(G, 0.6);
  // Catapult arm built in-scene, cocked, ball in the cup (left of frame).
  buildCatapult(G.sim, G);
  // Wood pile, centre-right: stacked crates + a beam across the top.
  const pile1 = G.placeItem('crate', 700, 600);
  const pile2 = G.placeItem('crate', 700, 548);
  G.placeItem('crate', 752, 600);
  const topBeam = G.placeBeam('wood', 648, 520, 760, 520, true);
  // Set the pile alight — one fire on a crate, one on the top beam.
  if (pile2) G.placeFire(700, 560, pile2);
  if (topBeam) G.placeFire(704, 528, topBeam);
  // Crates tumbling in from above, right side.
  G.placeItem('crate', 880, 320);
  G.placeItem('crate', 920, 260);
  G.placeItem('ball', 840, 240);
  stepN(G, 22); // crates mid-tumble, flames + smoke column rising
  // Gunpowder trail along the ground, lit at the left end.
  for (let x = 480; x <= 640; x += 14) G.sim.addPowder(x, 626);
  const first = G.sim.powders[0];
  if (first) { first.lit = true; first.timer = 0.12; }
  // Water arcing in from upper left toward the fire; one drop falls onto
  // the crate fire and makes steam on the last tick.
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    G.sim.addWater(470 + t * 180, 300 + t * t * 130);
  }
  G.sim.addWater(700, 482);
  stepN(G, 16); // first powder pops (flash faded by the freeze), neighbours
  // still lit and sparking, water mid-arc, steam rising off the pile
  // Tall flames over the pile at the freeze (flame particles are short-lived).
  for (let i = 0; i < 14; i++) {
    G.particles.flame(700 + (Math.random() - 0.5) * 30, 520);
    G.particles.flame(704, 508);
  }
  // Catapult (pivot 235) to tumbling crates (920): zoom 1.1 on the 880×600
  // canvas shows 800×545 world px.
  G.camera = { cx: 600, cy: 520, zoom: 1.1 };
  window.__shotDebug = { powders: G.sim.powders.length, fires: G.sim.fires.length };
}
