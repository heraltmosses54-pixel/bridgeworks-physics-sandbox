// BRIDGEWORKS — physics.js: Matter.js engine, beams + joints, stress + breakage,
// cart drive, castle destruction, TNT, fire/water/powder, explosions.
import { GROUND_Y, W } from './config.js';
import { MATERIALS } from './parts.js';
import { levelById } from './levels.js';

const M = () => window.Matter;

// Matter constraint points are world-oriented offsets from the body centre,
// NOT local coordinates: a local point must be pre-rotated by the body's
// angle at creation, or the solver treats it as a point 80+ px away and
// yanks the body across the map.
function rotPt(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export class Sim {
  constructor() {
    this.engine = null;
    this.beams = []; this.nodes = []; this.items = [];
    this.blocks = []; this.tnt = []; this.balls = [];
    this.fires = []; this.powders = []; this.waters = [];
    this.cart = null; this.truck = null; this.weight = null; this.grounds = [];
    this.anchors = [];
    this.wreckballs = []; // wind.js: heavy balls on ropes (Free Play)
    this.brokenCount = 0; this.firstSnapDone = false;
    this.destroyed0 = 0;
  }

  reset(levelId) {
    const { Engine, World } = M();
    this.engine = Engine.create({ enableSleeping: false });
    this.engine.positionIterations = 8;
    this.engine.velocityIterations = 6;
    this.engine.constraintIterations = 4;
    this.beams = []; this.nodes = []; this.items = [];
    this.blocks = []; this.tnt = []; this.balls = [];
    this.fires = []; this.powders = []; this.waters = [];
    this.cart = null; this.truck = null; this.weight = null; this.grounds = [];
    this.wreckballs = [];
    this.brokenCount = 0; this.firstSnapDone = false;
    this.levelId = levelId;
    const { Bodies, Composite } = M();
    // Grounds per level. The gorge levels read their gorge from the
    // level config: gap 380–900 (520 px), truck 340–1020 (680 px).
    this.gorge = (levelById(levelId) || {}).gorge || null;
    if (levelId === 'gap' || levelId === 'truck' || levelId === 'gale') {
      const g = this.gorge;
      this.addGround(-200, GROUND_Y, g.left + 200, 160); // left: -200..left
      this.addGround(g.right, GROUND_Y, 1680 - g.right, 160); // right: right..1680
      this.anchors = [];
      for (const ax of [g.left, g.right]) {
        for (const ay of [632, 652, 620, 640, 560]) this.anchors.push({ x: ax, y: ay });
      }
    } else {
      this.addGround(-200, GROUND_Y, W + 400, 160);
      this.anchors = [];
    }
    // Side walls keep balls in the world.
    const wallL = Bodies.rectangle(-30, 360, 40, 900, { isStatic: true });
    const wallR = Bodies.rectangle(W + 30, 360, 40, 900, { isStatic: true });
    Composite.add(this.engine.world, [wallL, wallR]);
    void World;
  }

  addGround(x, y, w, h) {
    const { Bodies, Composite } = M();
    const g = Bodies.rectangle(x + w / 2, y + h / 2, w, h, { isStatic: true, friction: 0.9 });
    Composite.add(this.engine.world, g);
    this.grounds.push(g);
    return g;
  }

  // --- beams: each end joints directly to the nearest existing beam end
  // or static anchor (rigid, stiffness 1). A free end gets no joint — the
  // beam hangs from its other end. No floating node bodies.
  endPoint(beam, lx) {
    const cos = Math.cos(beam.body.angle), sin = Math.sin(beam.body.angle);
    return { x: beam.body.position.x + lx * cos, y: beam.body.position.y + lx * sin };
  }
  jointFor(x, y, selfBeam) {
    let best = null, bd = 36;
    for (const a of this.anchors) {
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < bd) { bd = d; best = { kind: 'anchor', x: a.x, y: a.y }; }
    }
    for (const b of this.beams) {
      if (b === selfBeam) continue;
      for (const lx of [-b.len / 2, b.len / 2]) {
        const p = this.endPoint(b, lx);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = { kind: 'beam', beam: b, lx }; }
      }
    }
    return best;
  }

  addBeam(kind, x1, y1, x2, y2) {
    const { Bodies, Composite, Constraint } = M();
    // Endpoints must not start embedded in the ground: a beam end cap
    // whose corner dips even 3 px below the ground top gets ejected by
    // the solver with a huge impulse, launching the whole frame.
    const overGround = (x) => {
      if (this.levelId !== 'gap' && this.levelId !== 'truck' && this.levelId !== 'gale') return true;
      if (!this.gorge) return true;
      return x <= this.gorge.left || x >= this.gorge.right;
    };
    if (overGround(x1)) y1 = Math.min(y1, GROUND_Y - 6);
    if (overGround(x2)) y2 = Math.min(y2, GROUND_Y - 6);
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 24 || len > 620) return null;
    const mat = MATERIALS[kind] || MATERIALS.wood;
    const thick = kind === 'steel' ? 9 : kind === 'rope' ? 4 : 11;
    const angle = Math.atan2(dy, dx);
    const body = Bodies.rectangle((x1 + x2) / 2, (y1 + y2) / 2, len, thick, {
      angle, density: mat.density, friction: mat.friction, restitution: 0.05,
      chamfer: { radius: 3 },
      // Jointed beams share endpoints and overlap there — same negative
      // group means they never collide with each other (no joint explosion),
      // while still colliding with the ground, cart, blocks and balls.
      collisionFilter: { group: -2 },
    });
    body.label = 'beam';
    Composite.add(this.engine.world, body);
    const beam = { kind, body, cons: [], stress: 0, overTicks: 0, broken: false, len, health: 1, strength: mat.strength, starter: false, restAngle: angle };
    this.beams.push(beam);
    const ends = [
      { lx: -len / 2, wx: x1, wy: y1 },
      { lx: len / 2, wx: x2, wy: y2 },
    ];
    for (const e of ends) {
      const j = this.jointFor(e.wx, e.wy, beam);
      if (!j) continue;
      if (j.kind === 'anchor') {
        // A point anchor: one pin at the beam tip. The beam's other end
        // carries the weld, so the joint as a whole is still stiff.
        // NOTE: Matter constraint points are world-oriented offsets, not
        // local coords — the local point must be pre-rotated by the body's
        // angle at creation, or the solver yanks the beam across the map.
        const pa = rotPt({ x: e.lx, y: 0 }, angle);
        const c = Constraint.create({ bodyA: body, pointA: pa, pointB: { x: j.x, y: j.y }, stiffness: kind === 'rope' ? 0.08 : 0.6, damping: 0.1, length: 0 });
        c.label = 'joint';
        Composite.add(this.engine.world, c);
        beam.cons.push({ c, lx: e.lx });
        continue;
      }
      if (kind === 'rope') {
        const pa = rotPt({ x: e.lx, y: 0 }, angle);
        const pb = rotPt({ x: j.lx, y: 0 }, j.beam.body.angle);
        const c = Constraint.create({ bodyA: body, pointA: pa, bodyB: j.beam.body, pointB: pb, stiffness: 0.08, damping: 0.1, length: 0 });
        c.label = 'joint';
        Composite.add(this.engine.world, c);
        beam.cons.push({ c, lx: e.lx });
        continue;
      }
      // Weld: pin BOTH corners of this beam's end cap to the matching
      // points on the other beam (world offsets from the other beam's
      // centre, so both constraints start at exactly length 0). Two pins
      // 12 px apart resist rotation — a truss welded this way stands.
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const bc = j.beam.body;
      for (const dy of [-6, 6]) {
        const wx = (x1 + x2) / 2 + e.lx * cos - dy * sin;
        const wy = (y1 + y2) / 2 + e.lx * sin + dy * cos;
        const pa = rotPt({ x: e.lx, y: dy }, angle);
        const pb = { x: wx - bc.position.x, y: wy - bc.position.y };
        const c = Constraint.create({ bodyA: body, pointA: pa, bodyB: bc, pointB: pb, stiffness: 0.7, damping: 0.1, length: 0 });
        c.label = 'joint';
        Composite.add(this.engine.world, c);
        beam.cons.push({ c, lx: e.lx });
      }
    }
    return beam;
  }

  removeBeam(beam) {
    const { Composite } = M();
    for (const { c } of beam.cons) Composite.remove(this.engine.world, c);
    Composite.remove(this.engine.world, beam.body);
    this.beams = this.beams.filter((b) => b !== beam);
  }

  addItem(kind, x, y) {
    const { Bodies, Composite } = M();
    let body;
    if (kind === 'wheel') body = Bodies.circle(x, y, 20, { density: 0.002, friction: 0.6, restitution: 0.2 });
    else if (kind === 'ball') body = Bodies.circle(x, y, 16, { density: 0.006, friction: 0.4, restitution: 0.35 });
    else if (kind === 'crate') body = Bodies.rectangle(x, y, 52, 52, { density: 0.0008, friction: 0.6 });
    else if (kind === 'bomb') body = Bodies.circle(x, y, 18, { density: 0.003, friction: 0.4, restitution: 0.1 });
    else return null;
    body.label = kind;
    Composite.add(this.engine.world, body);
    const item = { kind, body, health: 1, starter: false };
    this.items.push(item);
    return item;
  }

  removeItem(item) {
    const { Composite } = M();
    Composite.remove(this.engine.world, item.body);
    this.items = this.items.filter((i) => i !== item);
  }

  // --- cart (gap level) ---
  makeCart(x, y) {
    const { Bodies, Composite, Constraint } = M();
    const body = Bodies.rectangle(x, y, 84, 34, { density: 0.004, friction: 0.3, label: 'cart' });
    const w1 = Bodies.circle(x - 26, y + 22, 17, { density: 0.003, friction: 0.8 });
    const w2 = Bodies.circle(x + 26, y + 22, 17, { density: 0.003, friction: 0.8 });
    const c1 = Constraint.create({ bodyA: body, pointA: { x: -26, y: 16 }, bodyB: w1, stiffness: 0.9, length: 0 });
    const c2 = Constraint.create({ bodyA: body, pointA: { x: 26, y: 16 }, bodyB: w2, stiffness: 0.9, length: 0 });
    Composite.add(this.engine.world, [body, w1, w2, c1, c2]);
    this.cart = { body, wheels: [w1, w2], cons: [c1, c2] };
    return this.cart;
  }

  makeWeight(x, y) {
    const { Bodies, Composite } = M();
    const body = Bodies.rectangle(x, y, 64, 44, { density: 0.012, friction: 0.7, label: 'weight' });
    Composite.add(this.engine.world, body);
    this.weight = { body };
    return this.weight;
  }

  // --- castle (demolition level) ---
  buildCastle() {
    const { Bodies, Composite } = M();
    const kinds = ['stone', 'brick', 'wood'];
    const rows = [
      { y: 625, xs: [820, 880, 940, 1000, 1060], w: 58, h: 30 },
      { y: 595, xs: [850, 910, 970, 1030], w: 58, h: 30 },
      { y: 565, xs: [880, 940, 1000], w: 58, h: 30 },
      { y: 535, xs: [910, 970], w: 58, h: 30 },
      { y: 505, xs: [940], w: 58, h: 30 },
    ];
    rows.forEach((row, ri) => {
      row.xs.forEach((x, i) => {
        const kind = kinds[(ri + i) % 3];
        const mat = MATERIALS[kind];
        const body = Bodies.rectangle(x, row.y, row.w, row.h, { density: mat.density, friction: 0.7, label: 'block' });
        Composite.add(this.engine.world, body);
        this.blocks.push({ body, kind, home: { x, y: row.y }, destroyed: false });
      });
    });
    // TNT barrels tucked into the base.
    for (const x of [895, 985]) {
      const body = Bodies.rectangle(x, 622, 34, 36, { density: 0.001, friction: 0.6, label: 'tnt' });
      Composite.add(this.engine.world, body);
      this.tnt.push({ body, timer: null });
    }
    // A couple of crates on top for good measure.
    for (const x of [910, 970]) {
      const body = Bodies.rectangle(x, 470, 46, 46, { density: 0.0008, friction: 0.6, label: 'block' });
      Composite.add(this.engine.world, body);
      this.blocks.push({ body, kind: 'wood', home: { x, y: 470 }, destroyed: false });
    }
    this.destroyed0 = 0;
  }

  fireCannon(angleDeg, power = 26) {
    const { Bodies, Composite } = M();
    const a = (angleDeg * Math.PI) / 180;
    const x = 185 + Math.cos(a) * 46, y = 588 + Math.sin(a) * 46;
    const ball = Bodies.circle(x, y, 15, { density: 0.008, friction: 0.3, restitution: 0.2, label: 'cannonball' });
    M().Body.setVelocity(ball, { x: Math.cos(a) * power, y: Math.sin(a) * power });
    Composite.add(this.engine.world, ball);
    this.balls.push({ body: ball, trail: [] });
    return ball;
  }

  explode(x, y, r, G) {
    const { Body, Composite } = M();
    const bodies = M().Composite.allBodies(this.engine.world);
    for (const b of bodies) {
      if (b.isStatic) continue;
      const dx = b.position.x - x, dy = b.position.y - y;
      const d = Math.hypot(dx, dy);
      if (d < r && d > 1) {
        const f = (1 - d / r) * 0.09 * b.mass;
        Body.applyForce(b, b.position, { x: (dx / d) * f, y: (dy / d) * f - f * 0.4 });
      }
    }
    // Chain TNT.
    for (const t of this.tnt) {
      const d = Math.hypot(t.body.position.x - x, t.body.position.y - y);
      if (d < r + 60 && t.timer === null) t.timer = 0.25;
    }
    // Light powder nearby — with a short fuse, so the chain visibly crawls
    // dot to dot instead of detonating the whole trail in one step.
    for (const p of this.powders) {
      if (Math.hypot(p.x - x, p.y - y) < r + 40 && !p.lit) { p.lit = true; p.timer = 0.15; }
    }
    if (G) {
      G.particles.explosion(x, y, 34);
      G.shake = Math.min(14, (G.shake || 0) + 9);
    }
  }

  // --- fire / water / powder ---
  addFire(x, y, target) { this.fires.push({ x, y, target: target || null, life: 6 }); }
  addWater(x, y) {
    const { Bodies, Composite } = M();
    const body = Bodies.circle(x, y, 6, { density: 0.001, friction: 0.1, label: 'water' });
    Composite.add(this.engine.world, body);
    this.waters.push({ body, life: 3 });
    return body;
  }
  addPowder(x, y) { this.powders.push({ x, y, lit: false, timer: 0 }); }

  destroyedPct() {
    if (!this.blocks.length) return 0;
    let n = 0;
    for (const b of this.blocks) {
      const dx = b.body.position.x - b.home.x, dy = b.body.position.y - b.home.y;
      if (Math.hypot(dx, dy) > 70 || Math.abs(b.body.angle) > 0.8 || b.body.position.y > GROUND_Y + 4) n++;
    }
    return n / this.blocks.length;
  }

  maxStress() {
    let m = 0, worst = null;
    for (const b of this.beams) if (b.stress > m) { m = b.stress; worst = b; }
    return { max: m, worst };
  }

  // One fixed step. G carries particles, shake, callbacks, testing flags.
  step(G) {
    const { Engine, Body, Composite } = M();
    Engine.update(this.engine, 1000 / 60);

    // Stress + breakage. Stress is deflection from the beam's rest angle
    // plus motion — a truss under load visibly bends before it snaps.
    for (const beam of [...this.beams]) {
      if (beam.broken || beam.noBreak || !beam.cons.length) continue;
      let defl = beam.body.angle - beam.restAngle;
      while (defl > Math.PI) defl -= 2 * Math.PI;
      while (defl < -Math.PI) defl += 2 * Math.PI;
      const speed = Math.hypot(beam.body.velocity.x, beam.body.velocity.y);
      // Load: a heavy body near this beam adds stress that grows with the
      // beam's span — a single 520 px flat beam must fail under the cart,
      // while short triangulated pieces hold. Distance is measured to the
      // beam's whole axis segment, not its centre, so a long beam is loaded
      // for the whole crossing, not just the moment the cart passes mid-span.
      let load = 0;
      const spanK = beam.len / 140;
      const hx = Math.cos(beam.body.angle) * beam.len / 2;
      const hy = Math.sin(beam.body.angle) * beam.len / 2;
      const segDist = (px, py) => {
        const dx = px - beam.body.position.x, dy = py - beam.body.position.y;
        const t = Math.max(-1, Math.min(1, (dx * hx + dy * hy) / (hx * hx + hy * hy)));
        return Math.hypot(px - (beam.body.position.x + hx * t), py - (beam.body.position.y + hy * t));
      };
      if (this.cart && segDist(this.cart.body.position.x, this.cart.body.position.y) < 250) load += 0.3 * spanK;
      // The truck is ~2.5× the cart's mass, so it loads a beam twice as hard.
      if (this.truck && segDist(this.truck.body.position.x, this.truck.body.position.y) < 250) load += 0.6 * spanK;
      if (this.weight && segDist(this.weight.body.position.x, this.weight.body.position.y) < 250) load += 0.3 * spanK;
      const target = Math.abs(defl) * 3.0 + Math.abs(beam.body.angularVelocity) * 0.8 + speed * 0.02 + load;
      beam.stress += (target - beam.stress) * 0.2;
      const limit = beam.kind === 'rope' ? 1.7 : beam.strength;
      if (beam.stress > limit) {
        beam.overTicks++;
        if (beam.overTicks > 25) {
          // Snap the worst joint — both constraints at that end go.
          const gone = beam.cons.shift();
          if (gone) {
            Composite.remove(this.engine.world, gone.c);
            for (const other of beam.cons.filter((x) => x.lx === gone.lx)) Composite.remove(this.engine.world, other.c);
            beam.cons = beam.cons.filter((x) => x.lx !== gone.lx);
          }
          beam.broken = true; this.brokenCount++;
          G.particles.chips(beam.body.position.x, beam.body.position.y, 16);
          G.particles.dust(beam.body.position.x, beam.body.position.y, 8);
          if (G.onSnap) G.onSnap(beam);
          if (!this.firstSnapDone) { this.firstSnapDone = true; if (G.onFirstSnap) G.onFirstSnap(); }
          if (!beam.cons.length) this.beams = this.beams.filter((b) => b !== beam);
        }
      } else beam.overTicks = Math.max(0, beam.overTicks - 2);
    }

    // Vehicle drive (cart on the gap, truck on the heavy haul). Cap the
    // wheels too — the axle constraints drag the body faster than the
    // body's own cap otherwise.
    const vehicle = this.cart || this.truck;
    if (vehicle && G.testing && (this.levelId === 'gap' || this.levelId === 'truck' || this.levelId === 'gale')) {
      Body.applyForce(vehicle.body, vehicle.body.position, { x: 0.004 * vehicle.body.mass, y: 0 });
      if (vehicle.body.velocity.x > 4) Body.setVelocity(vehicle.body, { x: 4, y: vehicle.body.velocity.y });
      for (const w of vehicle.wheels) if (w.velocity.x > 4) Body.setVelocity(w, { x: 4, y: w.velocity.y });
    }

    // Cannonball trails + TNT trigger on hard impact.
    for (const b of this.balls) {
      if (G.particles && Math.hypot(b.body.velocity.x, b.body.velocity.y) > 8) {
        G.particles.trail(b.body.position.x, b.body.position.y);
      }
    }
    // Catapult ball trail — the same trajectory dots, so the launch arc reads in play and in shots.
    const cat = this.catapult;
    if (cat && cat.released && cat.ball) {
      const bp = cat.ball.body;
      if (G.particles && Math.hypot(bp.velocity.x, bp.velocity.y) > 8) {
        G.particles.trail(bp.position.x, bp.position.y);
      }
    }
    for (const t of [...this.tnt]) {
      const v = Math.hypot(t.body.velocity.x, t.body.velocity.y);
      if (t.timer === null && v > 9) t.timer = 0.15;
      if (t.timer !== null) {
        t.timer -= 1 / 60;
        if (t.timer <= 0) {
          Composite.remove(this.engine.world, t.body);
          this.tnt = this.tnt.filter((x) => x !== t);
          this.explode(t.body.position.x, t.body.position.y, 190, G);
          if (G.onBoom) G.onBoom();
        }
      }
    }
    // Bombs explode on hard impact.
    for (const it of [...this.items]) {
      if (it.kind === 'bomb') {
        const v = Math.hypot(it.body.velocity.x, it.body.velocity.y);
        if (v > 11) {
          this.explode(it.body.position.x, it.body.position.y, 150, G);
          this.removeItem(it);
          if (G.onBoom) G.onBoom();
        }
      }
    }

    // Fire burns its target.
    for (const f of [...this.fires]) {
      f.life -= 1 / 60;
      if (G.particles) G.particles.flame(f.x + (Math.random() - 0.5) * 10, f.y);
      if (f.target) {
        f.target.health -= 0.012;
        f.x = f.target.body ? f.target.body.position.x : f.x;
        f.y = f.target.body ? f.target.body.position.y - 12 : f.y;
        if (f.target.health <= 0) {
          if (f.target.cons) { this.removeBeam(f.target); }
          else if (f.target.body) {
            Composite.remove(this.engine.world, f.target.body);
            this.items = this.items.filter((i) => i !== f.target);
            this.blocks = this.blocks.filter((b) => b !== f.target);
          }
          if (G.particles) G.particles.chips(f.x, f.y, 10);
          this.fires = this.fires.filter((x) => x !== f);
          continue;
        }
      }
      if (f.life <= 0) this.fires = this.fires.filter((x) => x !== f);
    }
    // Water falls, puts fire out, makes steam.
    for (const w of [...this.waters]) {
      w.life -= 1 / 60;
      let hit = false;
      for (const f of [...this.fires]) {
        if (Math.hypot(w.body.position.x - f.x, w.body.position.y - f.y) < 46) {
          this.fires = this.fires.filter((x) => x !== f);
          if (G.particles) { G.particles.steam(f.x, f.y); G.particles.steam(f.x, f.y); }
          hit = true;
        }
      }
      if (hit || w.life <= 0 || w.body.position.y > GROUND_Y - 2) {
        Composite.remove(this.engine.world, w.body);
        this.waters = this.waters.filter((x) => x !== w);
      }
    }
    // Powder chain.
    for (const p of [...this.powders]) {
      if (p.lit) {
        p.timer -= 1 / 60;
        if (G.particles && Math.random() < 0.5) G.particles.trail(p.x, p.y, '#ff7a2a');
        if (p.timer <= 0) {
          this.powders = this.powders.filter((x) => x !== p);
          this.explode(p.x, p.y, 90, G);
          if (G.onBoom) G.onBoom();
        }
      }
    }
    // Impact dust.
    if (G.particles && Math.random() < 0.06) {
      for (const b of Composite.allBodies(this.engine.world)) {
        if (!b.isStatic && Math.abs(b.velocity.y) > 6 && b.position.y > GROUND_Y - 30) {
          G.particles.dust(b.position.x, GROUND_Y - 4, 3, 30);
          break;
        }
      }
    }
  }
}
