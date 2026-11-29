// BRIDGEWORKS — physics world (matter.js). One job: the engine, the
// bodies, the joints, and the stress that breaks them.
// Bodies carry a `label` and a `plug` object with game data.
import { CFG } from './config.js';

const M = window.Matter;
const { Engine, Bodies, Body, Composite, Constraint, Vector, Events } = M;

// Matter's solver rewrites constraint.pointA/pointB as bodies rotate, so
// a strain read that rotates them again double-counts the angle. Keep our
// own copies of the local offsets (plug.la / plug.lb) and compute world
// points from those — correct before and after any engine step.
// Matter keeps constraint.pointA/pointB as the offset in the body's current
// orientation (it rotates them itself as the body turns, via angleA/angleB),
// so the world point of an end is simply body.position + pointA. (Do NOT
// rotate pointA again — that double-counts the angle and reads a phantom
// strain that grows as the beam turns.)
export function constraintWorldPoints(c) {
  const a = c.bodyA
    ? { x: c.bodyA.position.x + c.pointA.x, y: c.bodyA.position.y + c.pointA.y }
    : c.pointA;
  const b = c.bodyB
    ? { x: c.bodyB.position.x + c.pointB.x, y: c.bodyB.position.y + c.pointB.y }
    : c.pointB;
  return { a, b };
}

// Node key for a world point (snapped so beam ends that meet share a node).
function nodeKey(x, y) {
  return `${Math.round(x / 10)}:${Math.round(y / 10)}`;
}

export class Physics {
  constructor(onEvent) {
    this.onEvent = onEvent || (() => {});
    this.engine = Engine.create({
      positionIterations: CFG.POSITION_ITERATIONS,
      velocityIterations: CFG.VELOCITY_ITERATIONS,
      constraintIterations: CFG.CONSTRAINT_ITERATIONS,
    });
    this.world = this.engine.world;
    this.world.gravity.y = 1;
    this.beams = []; // {id, body, material, len, health, strain, burning, burnHealth, joints[]}
    this.ropes = [];
    this.bodies = []; // free bodies (wheel/ball/crate/bomb/cart parts/cannonball)
    this.nodes = new Map(); // key -> {x, y, anchored, members: [beam]}
    this.nextId = 1;
    this.shake = 0;
    this.time = 0;
    this.rng = null; // set by Game for deterministic debris
    this.collisionPairs = [];
    this._pendingBooms = []; // TNT detonations queued from collision events
    Events.on(this.engine, 'collisionStart', (e) => {
      for (const pair of e.pairs) {
        const speed = Math.hypot(
          pair.bodyA.velocity.x - pair.bodyB.velocity.x,
          pair.bodyA.velocity.y - pair.bodyB.velocity.y,
        );
        if (speed > 3.5) this.onEvent('thud', Math.min(12, speed));
        // A hard hit detonates a TNT barrel (cannonball, falling brick).
        for (const b of [pair.bodyA, pair.bodyB]) {
          if (b.plug && b.plug.kind === 'tnt' && !b.plug.detonating && speed > 1.8) {
            b.plug.detonating = true;
            this._pendingBooms.push({ x: b.position.x, y: b.position.y, body: b });
          }
        }
      }
    });
  }

  addStatic(x, y, w, h, opts = {}) {
    const b = Bodies.rectangle(x, y, w, h, {
      isStatic: true,
      friction: opts.friction ?? 0.9,
      restitution: 0,
      label: opts.label || 'ground',
    });
    b.plug = { kind: opts.label || 'ground', ...opts.plug };
    Composite.add(this.world, b);
    return b;
  }

  // Register a fixed anchor point (cliff edge, ground bolt, flag pole base).
  addAnchor(x, y) {
    const k = nodeKey(x, y);
    if (!this.nodes.has(k)) this.nodes.set(k, { x, y, anchored: true, members: [] });
    return this.nodes.get(k);
  }

  _nodeAt(x, y) {
    const k = nodeKey(x, y);
    if (!this.nodes.has(k)) this.nodes.set(k, { x, y, anchored: false, members: [] });
    return this.nodes.get(k);
  }

  // A beam from (x1,y1) to (x2,y2). Joints form where its ends meet other
  // beam ends or anchors. Returns the beam record, or null if too short.
  addBeam(x1, y1, x2, y2, material) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < CFG.BEAM_MIN_LEN || len > CFG.BEAM_MAX_LEN) return null;
    const h = material === 'steel' ? CFG.BEAM_STEEL_H : CFG.BEAM_WOOD_H;
    const density = material === 'steel' ? 0.0022 : 0.0009;
    const angle = Math.atan2(dy, dx);
    const body = Bodies.rectangle((x1 + x2) / 2, (y1 + y2) / 2, len, h, {
      angle,
      density,
      friction: 0.6,
      frictionStatic: 0.8,
      restitution: 0.05,
      label: 'beam',
    });
    // Collision layers: the cart (category 0x2) must roll on the road, not
    // through the truss. A through-truss bridge has its truss BESIDE the
    // road — in side view the diagonals cross the road line, so steep beams
    // (category 0x4) do not collide with the cart, while near-horizontal
    // beams (the road itself) do. The cart's mask excludes 0x4 in return.
    if (Math.abs(Math.sin(angle)) > 0.3) {
      body.collisionFilter.category = 0x0004;
      body.collisionFilter.mask = 0xffffffff & ~0x0002;
    }
    body.plug = { kind: 'beam', material };
    const beam = {
      id: this.nextId++,
      body,
      material,
      len,
      a: { x: x1, y: y1 },
      b: { x: x2, y: y2 },
      health: 100,
      strain: 0,
      burning: 0,
      burnHealth: 100,
      joints: [],
    };
    body.plug.beam = beam;
    Composite.add(this.world, body);
    this.beams.push(beam);
    // Joint each end to the node there (anchor, or another beam's end).
    for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
      const node = this._nodeAt(ex, ey);
      // Matter expects pointA/pointB as the offset in the body's CURRENT
      // orientation (world offset at creation); the solver then tracks
      // rotation itself via angleA/angleB. Passing a body-local offset
      // (rotated by -angle) makes Matter see a phantom ~len/2 error and
      // the solver explodes the structure on the first step.
      const local = { x: ex - body.position.x, y: ey - body.position.y };
      if (node.anchored) {
        const c = Constraint.create({
          bodyA: body,
          pointA: local,
          pointB: { x: node.x, y: node.y },
          length: 0,
          stiffness: CFG.JOINT_STIFFNESS,
          damping: 0.08,
        });
        c.plug = { beam, kind: 'anchor', la: { x: local.x, y: local.y }, wb: { x: node.x, y: node.y } };
        Composite.add(this.world, c);
        beam.joints.push(c);
      }
      for (const other of node.members) {
        if (other === beam) continue;
        const otherLocal = { x: ex - other.body.position.x, y: ey - other.body.position.y };
        const c = Constraint.create({
          bodyA: body,
          pointA: local,
          bodyB: other.body,
          pointB: otherLocal,
          length: 0,
          stiffness: CFG.JOINT_STIFFNESS,
          damping: 0.08,
        });
        c.plug = { beam, other, kind: 'joint', la: { x: local.x, y: local.y }, lb: { x: otherLocal.x, y: otherLocal.y } };
        Composite.add(this.world, c);
        beam.joints.push(c);
        other.joints.push(c);
      }
      node.members.push(beam);
    }
    return beam;
  }

  // A rope between two points: one soft constraint with visible sag.
  addRope(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 30 || len > 320) return null;
    // Find a body near each end to tie to, else tie to the world point.
    const tie = (x, y) => {
      const found = this._bodyNear(x, y, 26);
      if (found) {
        return { body: found, local: { x: x - found.position.x, y: y - found.position.y } };
      }
      return { body: null, point: { x, y } };
    };
    const a = tie(x1, y1);
    const b = tie(x2, y2);
    const opts = { length: len, stiffness: 0.03, damping: 0.12 };
    if (a.body) { opts.bodyA = a.body; opts.pointA = a.local; }
    else { opts.pointA = a.point; }
    if (b.body) { opts.bodyB = b.body; opts.pointB = b.local; }
    else { opts.pointB = b.point; }
    const c = Constraint.create(opts);
    c.plug = {
      kind: 'rope',
      la: a.body ? { x: a.local.x, y: a.local.y } : undefined,
      wa: a.body ? undefined : { x: a.point.x, y: a.point.y },
      lb: b.body ? { x: b.local.x, y: b.local.y } : undefined,
      wb: b.body ? undefined : { x: b.point.x, y: b.point.y },
    };
    Composite.add(this.world, c);
    const rope = { id: this.nextId++, constraint: c, a: { x: x1, y: y1 }, b: { x: x2, y: y2 }, rest: len };
    this.ropes.push(rope);
    return rope;
  }

  _bodyNear(x, y, r) {
    let best = null;
    let bestD = r;
    for (const b of Composite.allBodies(this.world)) {
      if (b.isStatic) continue;
      const d = Math.hypot(b.position.x - x, b.position.y - y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  addWheel(x, y) {
    const b = Bodies.circle(x, y, 22, {
      density: 0.0012, friction: 0.9, frictionStatic: 1, restitution: 0.2, label: 'wheel',
    });
    b.plug = { kind: 'wheel' };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  addBall(x, y) {
    const b = Bodies.circle(x, y, 16, {
      density: 0.001, friction: 0.3, restitution: 0.55, label: 'ball',
    });
    b.plug = { kind: 'ball' };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  addCrate(x, y) {
    const b = Bodies.rectangle(x, y, 38, 38, {
      density: 0.001, friction: 0.7, restitution: 0.1, label: 'crate',
    });
    b.plug = { kind: 'crate' };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  addBomb(x, y) {
    const b = Bodies.circle(x, y, 14, {
      density: 0.0015, friction: 0.5, restitution: 0.3, label: 'bomb',
    });
    b.plug = { kind: 'bomb', fuse: 3.0 };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  // TNT barrel: sits inert until a hard hit or a nearby blast sets it
  // off, then it chains — one barrel can take a whole wall with it.
  addTnt(x, y) {
    const b = Bodies.circle(x, y, 16, {
      density: 0.0012, friction: 0.6, restitution: 0.2, label: 'tnt',
    });
    b.plug = { kind: 'tnt', detonating: false };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  addCannonball(x, y, vx, vy) {
    const b = Bodies.circle(x, y, 13, {
      density: 0.02, friction: 0.2, restitution: 0.25, label: 'cannonball',
    });
    Body.setVelocity(b, { x: vx, y: vy });
    b.plug = { kind: 'cannonball' };
    Composite.add(this.world, b);
    this.bodies.push(b);
    return b;
  }

  // A drivable cart: box body + two wheels on axle constraints.
  addCart(x, y) {
    const body = Bodies.rectangle(x, y - 26, 96, 40, {
      density: 0.011, friction: 0.4, restitution: 0.05, label: 'cart',
      collisionFilter: { group: 0, category: 0x0002, mask: 0xffffffff & ~0x0004 },
    });
    body.plug = { kind: 'cart' };
    const w1 = Bodies.circle(x - 30, y, 20, { density: 0.002, friction: 1, restitution: 0.1, label: 'cartwheel', collisionFilter: { group: 0, category: 0x0002, mask: 0xffffffff & ~0x0004 } });
    const w2 = Bodies.circle(x + 30, y, 20, { density: 0.002, friction: 1, restitution: 0.1, label: 'cartwheel', collisionFilter: { group: 0, category: 0x0002, mask: 0xffffffff & ~0x0004 } });
    w1.plug = { kind: 'cartwheel' };
    w2.plug = { kind: 'cartwheel' };
    const ax1 = Constraint.create({ bodyA: body, pointA: { x: -30, y: 26 }, bodyB: w1, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 });
    const ax2 = Constraint.create({ bodyA: body, pointA: { x: 30, y: 26 }, bodyB: w2, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 });
    Composite.add(this.world, [body, w1, w2, ax1, ax2]);
    const cart = { body, wheels: [w1, w2], axles: [ax1, ax2], driving: false };
    this.bodies.push(body, w1, w2);
    return cart;
  }

  removeBody(body) {
    Composite.remove(this.world, body);
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  // Eraser: remove a beam quietly — drop its joints, no debris, no event.
  removeBeam(beam) {
    if (!this.beams.includes(beam)) return;
    for (const c of beam.joints) Composite.remove(this.world, c);
    for (const other of this.beams) {
      if (other !== beam) other.joints = other.joints.filter((c) => !beam.joints.includes(c));
    }
    Composite.remove(this.world, beam.body);
    this.beams = this.beams.filter((b) => b !== beam);
  }

  // Break a beam: drop its joints, spawn two debris chunks, report it.
  breakBeam(beam, cause) {
    if (!this.beams.includes(beam)) return;
    for (const c of beam.joints) Composite.remove(this.world, c);
    for (const other of this.beams) {
      if (other !== beam) other.joints = other.joints.filter((c) => !beam.joints.includes(c));
    }
    const { x, y } = beam.body.position;
    const angle = beam.body.angle;
    const half = beam.len / 2 - 6;
    for (const s of [-1, 1]) {
      const cx = x + Math.cos(angle) * half * s * 0.5;
      const cy = y + Math.sin(angle) * half * s * 0.5;
      const d = Bodies.rectangle(cx, cy, beam.len / 2, beam.material === 'steel' ? 10 : 14, {
        angle,
        density: 0.001,
        friction: 0.5,
        label: 'debris',
      });
      d.plug = { kind: 'debris', material: beam.material, w: beam.len / 2, h: beam.material === 'steel' ? 10 : 14 };
      const rnd = this.rng || Math.random;
      Body.setVelocity(d, {
        x: beam.body.velocity.x + (rnd() - 0.5) * 4,
        y: beam.body.velocity.y - 2 - rnd() * 2,
      });
      Body.setAngularVelocity(d, (rnd() - 0.5) * 0.3);
      Composite.add(this.world, d);
      this.bodies.push(d);
    }
    Composite.remove(this.world, beam.body);
    this.beams = this.beams.filter((b) => b !== beam);
    this.shake = Math.min(14, this.shake + 7);
    this.onEvent('break', { x, y, material: beam.material, cause });
  }

  // Radial explosion: impulse to nearby bodies + break weak joints.
  explode(x, y, radius, power) {
    for (const b of Composite.allBodies(this.world)) {
      if (b.isStatic) continue;
      const d = Math.hypot(b.position.x - x, b.position.y - y);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power;
        const dir = { x: (b.position.x - x) / d, y: (b.position.y - y) / d - 0.4 };
        Body.applyForce(b, b.position, { x: dir.x * f * b.mass * 0.02, y: dir.y * f * b.mass * 0.02 });
      }
    }
    for (const beam of [...this.beams]) {
      const d = Math.hypot(beam.body.position.x - x, beam.body.position.y - y);
      if (d < radius * 0.7) beam.health -= (1 - d / radius) * 120;
    }
    // Chain reaction: a blast sets off nearby TNT barrels.
    for (const b of [...this.bodies]) {
      if (b.plug && b.plug.kind === 'tnt' && !b.plug.detonating) {
        const d = Math.hypot(b.position.x - x, b.position.y - y);
        if (d < radius * 0.9) {
          b.plug.detonating = true;
          this._pendingBooms.push({ x: b.position.x, y: b.position.y, body: b });
        }
      }
    }
    this.shake = Math.min(18, this.shake + 12);
    this.onEvent('boom', { x, y });
  }

  // One fixed step. Returns beams that broke this step.
  step(dt) {
    this.time += dt / 1000;
    // Detonate queued TNT barrels (from hard hits or chain reactions).
    if (this._pendingBooms.length) {
      const booms = this._pendingBooms;
      this._pendingBooms = [];
      for (const boom of booms) {
        if (boom.body) this.removeBody(boom.body);
        this.explode(boom.x, boom.y, 240, 2.6);
      }
    }
    // Stress: measure every joint's extension, drain health, snap.
    const broke = [];
    for (const beam of [...this.beams]) {
      let worst = 0;
      for (const c of beam.joints) {
        const { a: pa, b: pb } = constraintWorldPoints(c);
        const len = Vector.magnitude(Vector.sub(pb, pa));
        // Joint constraints have rest length 0: strain is the extension
        // in px, scaled so 1 px = 0.1 strain (see CFG thresholds).
        const strain = len / 10;
        if (strain > worst) worst = strain;
      }
      // Smooth the raw reading: the solver leaves a transient residual on
      // big trusses, and a single noisy tick must never snap a beam. A real
      // overload persists for many ticks, so it still breaks — ~0.2 s later,
      // which reads as the beam groaning before it gives way.
      const s = beam.strain * 0.75 + worst * 0.25;
      beam.strain = s;
      const yieldAt = beam.material === 'steel' ? CFG.STRAIN_YIELD_STEEL : CFG.STRAIN_YIELD_WOOD;
      const snapAt = beam.material === 'steel' ? CFG.STRAIN_SNAP_STEEL : CFG.STRAIN_SNAP_WOOD;
      if (s > yieldAt) {
        beam.health -= (s - yieldAt) * CFG.HEALTH_DRAIN * (dt / 1000);
      }
      if (beam.burning > 0) {
        beam.burnHealth -= 26 * (dt / 1000);
        if (beam.burnHealth <= 0) beam.health = 0;
      }
      if (beam.health <= 0 || s > snapAt) broke.push(beam);
    }
    for (const b of broke) this.breakBeam(b, b.health <= 0 ? 'stress' : 'snap');
    // Bomb fuses.
    for (const b of [...this.bodies]) {
      if (b.plug && b.plug.kind === 'bomb') {
        b.plug.fuse -= dt / 1000;
        if (b.plug.fuse <= 0) {
          const { x, y } = b.position;
          this.removeBody(b);
          this.explode(x, y, 170, 1.6);
          this.onEvent('bomb', { x, y });
        }
      }
    }
    Engine.update(this.engine, dt);
    this.shake *= 0.88;
    if (this.shake < 0.2) this.shake = 0;
    return broke;
  }

  allBodies() {
    return Composite.allBodies(this.world);
  }
}
