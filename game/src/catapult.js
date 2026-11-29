// BRIDGEWORKS — catapult.js: the Launch It level — arm, pivot, cup, release, rings.
import { GROUND_Y } from './config.js';

// Matter constraint points are WORLD offsets from the body centre at
// creation (the solver rotates them by the angle delta thereafter). So a
// point given in world coordinates is passed as (point − body centre)
// with no rotation; a point given in local coordinates is first rotated
// by +angle into a world offset (see physics.js rotPt).

export const RINGS = [
  { x: 760, r: 55, label: 'Ring 1' },
  { x: 960, r: 55, label: 'Ring 2' },
  { x: 1150, r: 55, label: 'Ring 3' },
];

// Build the catapult frame in the sim. Returns the catapult record.
//
// Geometry: the arm is cocked LONG-END-DOWN — short end up-left at
// (140,505), long end down-right at (410,630), pivot at (235,549). On
// release the arm whips counterclockwise, so the long end sweeps up and to
// the RIGHT, flinging the ball toward the rings at 760/960/1150. (The old
// arm pointed up-right, so the same whip threw the ball up-LEFT.)
// Pivot/hold points are the arm's true world offsets — a hand-picked
// world point a dozen px off makes the constraint fight the spin and
// wobble the arm instead of swinging it.
export function buildCatapult(sim, G) {
  const M = window.Matter;
  const { Bodies, Composite, Constraint } = M;
  // Frame: base beam + a post under the pivot.
  const base = Bodies.rectangle(230, 622, 200, 18, { isStatic: true, label: 'frame' });
  const post = Bodies.rectangle(235, 592, 18, 66, { isStatic: true, label: 'frame' });
  Composite.add(sim.engine.world, [base, post]);
  // Arm: a long wood beam, long end down-right.
  const arm = sim.addBeam('wood', 140, 505, 410, 630);
  // Replace its end joints with a single pivot at the fulcrum so it swings.
  if (arm) {
    for (const { c } of arm.cons) Composite.remove(sim.engine.world, c);
    arm.cons = [];
    arm.noBreak = true; // a mechanism, not a structure — it must not snap
    const pivotW = { x: 235, y: 549 };
    // pointA is the WORLD offset of the pivot from the arm's centre at
    // creation (Matter rotates it by the angle delta thereafter) — just
    // subtract, do not pre-rotate. (Pre-rotating by −angle gives the local
    // coords, which pinned the ball under the arm and fought the swing.)
    const pivot = Constraint.create({
      bodyA: arm.body, pointA: { x: pivotW.x - arm.body.position.x, y: pivotW.y - arm.body.position.y },
      pointB: pivotW, stiffness: 1, length: 0,
    });
    Composite.add(sim.engine.world, pivot);
    arm.cons.push({ c: pivot, node: { x: pivotW.x, y: pivotW.y, static: true }, lx: pivotW.x - arm.body.position.x });
    // Hold rope: ties the LONG end down to the ground until release.
    const hold = Constraint.create({
      bodyA: arm.body, pointA: { x: 410 - arm.body.position.x, y: 630 - arm.body.position.y },
      pointB: { x: 410, y: 640 }, stiffness: 1, length: 0,
    });
    Composite.add(sim.engine.world, hold);
    // Ball in the cup at the long end of the arm. It is NOT held by a lip —
    // a free ball on a rotating arm just gets left behind (single-point
    // contact can't carry it), so releaseCatapult pins the nearest ball to
    // the arm with a cup constraint and lets it go mid-swing.
    const ball = sim.addItem('ball', 378, 596);
    if (arm) arm.starter = true;
    if (ball) ball.starter = true;
    const cat = { arm, pivot, hold, ball, released: false, stopHit: false, scored: false, ring: 0 };
    sim.catapult = cat;
    G.catapult = cat;
    return cat;
  }
  return null;
}

export function releaseCatapult(sim, G) {
  const cat = sim.catapult;
  if (!cat || cat.released) return;
  cat.released = true;
  const M = window.Matter;
  const { Composite } = M;
  Composite.remove(sim.engine.world, cat.hold);
  // Launch: give the ball nearest the arm's tip an explicit velocity.
  // (A cup constraint was tried first — the ball it carries is released
  // with a damped, hard-to-predict velocity and the arm's follow-through
  // drags it left. An explicit launch is deterministic, and it still
  // scales with the ball's distance from the pivot, so extending the arm
  // is how the player reaches the farther rings.)
  const tip = {
    x: cat.arm.body.position.x + Math.cos(cat.arm.body.angle) * 152,
    y: cat.arm.body.position.y + Math.sin(cat.arm.body.angle) * 152,
  };
  let best = null, bestD = 90;
  for (const it of sim.items) {
    if (it.kind !== 'ball') continue;
    const d = Math.hypot(it.body.position.x - tip.x, it.body.position.y - tip.y);
    if (d < bestD) { bestD = d; best = it; }
  }
  if (best) {
    const pivotW = { x: 235, y: 549 };
    const r = Math.hypot(best.body.position.x - pivotW.x, best.body.position.y - pivotW.y);
    const k = r / 158; // starter ball sits ~158 px from the pivot
    M.Body.setVelocity(best.body, { x: 5.4 * k, y: -16.8 * k });
  }
  // Whip the arm counterclockwise — the long end sweeps up and right.
  // Purely the visual now; the ball is already gone. Kept slow (tip
  // ~8 px/tick, well under the ball's ~15) so the tip can't catch the
  // ball and smack it left mid-flight.
  M.Body.setAngularVelocity(cat.arm.body, -0.05);
  if (G.onLaunch) G.onLaunch();
}

// Called each step while testing: stop the arm, score the ball landing.
export function catapultStep(sim, G) {
  const cat = sim.catapult;
  if (!cat) return;
  // Hold the swing at a constant speed — friction and the pivot constraint
  // bleed the set angular velocity away within a few ticks otherwise.
  if (cat.released && !cat.stopHit) {
    window.Matter.Body.setAngularVelocity(cat.arm.body, -0.05);
  }
  // Stop the arm before its short end swings down into the base beam
  // (that happens past about −0.6 rad).
  if (cat.released && !cat.stopHit && cat.arm.body.angle < -0.6) {
    cat.stopHit = true;
    M_BodySetVel(cat);
  }
  if (cat.ball && !cat.scored) {
    const bp = cat.ball.body.position;
    const v = Math.hypot(cat.ball.body.velocity.x, cat.ball.body.velocity.y);
    if (bp.y > GROUND_Y - 18 && v < 2.5) {
      // Ball has landed — which ring?
      let ring = 0;
      RINGS.forEach((r, i) => { if (Math.abs(bp.x - r.x) < r.r) ring = i + 1; });
      cat.ring = ring; cat.scored = true;
      if (G.onLaunchScore) G.onLaunchScore(ring, bp.x);
    }
  }
}

function M_BodySetVel(cat) {
  window.Matter.Body.setAngularVelocity(cat.arm.body, 0);
  window.Matter.Body.setVelocity(cat.arm.body, { x: 0, y: 0 });
}
