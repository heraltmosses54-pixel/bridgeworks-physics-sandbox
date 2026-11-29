// BRIDGEWORKS — game loop, modes and level state. One job: own the
// session (build / test), the budget, the snapshot that lets TEST return
// to BUILD with the structure intact, and the win/lose checks.
import { CFG } from './config.js';
import { mulberry32 } from './random.js';
import { Physics } from './physics.js';
import { Particles } from './particles.js';
import { Renderer } from './render.js';
import { Sfx } from './audio.js';
import { Toolbar } from './toolbar.js';
import { Input } from './input.js';
import { LEVELS, LEVEL_BY_ID } from './levels.js';
import { PART_BY_ID } from './parts.js';
import { runShot } from './shots.js';
import { recordWin, starsText } from './progress.js';

const M = window.Matter;
const { Bodies, Body, Composite } = M;

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.seed = seed ?? 20261129;
    this.rng = mulberry32(this.seed);
    this.sfx = new Sfx();
    this.particles = new Particles();
    this.particles.rng = mulberry32(this.seed + 7);
    this.renderer = new Renderer(canvas);
    this.level = LEVELS[0];
    this.mode = 'build';
    this.selectedPart = 'beamWood';
    this.budget = this.level.budget;
    this.undoStack = [];
    this.snapshot = null;
    this.ghost = null;
    this.mouse = { x: 640, y: 360 };
    this.cart = null;
    this.weightBody = null;
    this.weightDropped = false;
    this.weightHold = 0;
    this.shotsLeft = 3;
    this.cannonAim = { x: 500, y: 460 };
    this.aiming = false;
    this.castleBricks = [];
    this.castleStart = new Map();
    this.settleTimer = 0;
    this.testTime = 0;
    this.result = null;
    this.placedCount = 0;
    this.speed = 1; // test playback: 0.5 / 1 / 2
    this.paused = false;
    this.slowmoUntil = 0;
    this.discoveries = { burn: false, steam: false, chain: false, bomb: false };
    this.lastBreakText = '';
    this.lastFireTime = 0;
    this.winRecord = null;
    this._prevDestroyed = 0;
    this._dustTick = 0;
    this.camera = null;
    this.toolbar = new Toolbar(this);
    this.input = new Input(this, canvas);
    this._freshWorld();
    this.loadLevel('gap');
    this.toolbar.select(this.selectedPart);
    this.toolbar.setLevel('gap');
    this.toolbar.update();
  }

  _freshWorld() {
    this.physics = new Physics((type, data) => this._onPhysicsEvent(type, data));
    this.physics.rng = this.rng;
  }

  // ---- levels -----------------------------------------------------------

  loadLevel(id) {
    const level = LEVEL_BY_ID[id];
    if (!level) return;
    this._freshWorld();
    this.particles = new Particles();
    this.particles.rng = mulberry32(this.seed + 7);
    this.level = level;
    this.mode = 'build';
    this.budget = level.budget;
    this.undoStack = [];
    this.snapshot = null;
    this.result = null;
    this.cart = null;
    this.weightBody = null;
    this.weightDropped = false;
    this.weightHold = 0;
    this.shotsLeft = level.shots ?? 3;
    this.castleBricks = [];
    this.castleStart = new Map();
    this.settleTimer = 0;
    this.testTime = 0;
    this.placedCount = 0;
    this.discoveries = { burn: false, steam: false, chain: false, bomb: false };
    this.lastBreakText = '';
    this.lastFireTime = 0;
    this.winRecord = null;
    this._prevDestroyed = 0;
    this._dustTick = 0;
    this.paused = false;
    this.slowmoUntil = 0;
    this.camera = null;
    for (const [x, y, w, h, label] of level.terrain) {
      this.physics.addStatic(x, y, w, h, { label });
    }
    for (const a of level.anchors || []) this.physics.addAnchor(a.x, a.y);
    if (level.cart) this.cart = this.physics.addCart(level.cart.x, level.cart.y);
    if (level.id === 'castle') this._buildCastle();
    // Starter triangle on level 1 (Poly Bridge 3's trick: showing beats
    // telling). Free, pre-placed, and never in shot mode — the cover
    // shot stages its own full bridge.
    if (level.id === 'gap' && !this.shotMode) {
      this.placeBeam(380, 620, 510, 620, 'steel', 0, true);
      this.placeBeam(380, 620, 445, 520, 'wood', 0, true);
      this.placeBeam(445, 520, 510, 620, 'wood', 0, true);
      this.placedCount = 0; // the starter is the level's, not the player's
    }
    this.toolbar.setLevel(id);
    this.toolbar.hideResult();
    this.toolbar.update();
  }

  _buildCastle() {
    // Mixed-material castle, centred x=1000: heavy stone footing (needs
    // a direct hit), brick middle, light wood crown — and two TNT barrels
    // tucked into the brickwork that chain-react when hit.
    const rows = [
      { n: 8, kind: 'stone' },
      { n: 7, kind: 'stone' },
      { n: 6, kind: 'brick', tntAt: 2 },
      { n: 5, kind: 'brick' },
      { n: 4, kind: 'brick', tntAt: 1 },
      { n: 3, kind: 'woodblock' },
    ];
    rows.forEach((row, ri) => {
      const y = 608 - ri * 24;
      const x0 = 1000 - (row.n * 60) / 2 + 30;
      for (let i = 0; i < row.n; i++) {
        const x = x0 + i * 60;
        let b;
        if (row.tntAt === i) {
          b = this.physics.addTnt(x, y);
        } else {
          const density = row.kind === 'stone' ? 0.0028 : row.kind === 'woodblock' ? 0.0007 : 0.0012;
          b = Bodies.rectangle(x, y, 60, 24, {
            density, friction: 0.8, restitution: 0.05, label: row.kind,
          });
          b.plug = { kind: row.kind, cracked: false };
          Composite.add(this.physics.world, b);
          this.physics.bodies.push(b);
        }
        this.castleBricks.push(b);
        this.castleStart.set(b, { x: b.position.x, y: b.position.y, angle: b.angle });
      }
    });
  }

  resetLevel() {
    this.loadLevel(this.level.id);
  }

  // ---- placement --------------------------------------------------------

  _spend(cost) {
    if (this.level.budget === Infinity) return true;
    if (this.budget < cost) return false;
    this.budget -= cost;
    return true;
  }

  placeBeam(x1, y1, x2, y2, material, cost, free) {
    if (!free && !this._spend(cost)) return null;
    const beam = this.physics.addBeam(x1, y1, x2, y2, material);
    if (!beam) { if (!free) this.budget += cost; return null; }
    this.undoStack.push({ kind: 'beam', ref: beam, cost: free ? 0 : cost });
    this.placedCount++;
    this.sfx.place(material);
    this.toolbar.update();
    return beam;
  }

  placeRope(x1, y1, x2, y2, cost, free) {
    if (!free && !this._spend(cost)) return null;
    const rope = this.physics.addRope(x1, y1, x2, y2);
    if (!rope) { if (!free) this.budget += cost; return null; }
    this.undoStack.push({ kind: 'rope', ref: rope, cost: free ? 0 : cost });
    this.placedCount++;
    this.sfx.place();
    this.toolbar.update();
    return rope;
  }

  placeFree(partId, x, y) {
    const p = PART_BY_ID[partId];
    if (!p || !this._spend(p.cost)) return null;
    let body = null;
    if (partId === 'wheel') body = this.physics.addWheel(x, y);
    else if (partId === 'ball') body = this.physics.addBall(x, y);
    else if (partId === 'crate') body = this.physics.addCrate(x, y);
    else if (partId === 'bomb') body = this.physics.addBomb(x, y);
    if (!body) { this.budget += p.cost; return null; }
    this.undoStack.push({ kind: 'free', ref: body, cost: p.cost });
    this.placedCount++;
    this.sfx.place();
    this.toolbar.update();
    return body;
  }

  paintAt(partId, x, y) {
    const p = PART_BY_ID[partId];
    if (!p) return;
    if (!this._spend(p.cost)) return;
    if (partId === 'water') this.particles.addWater(x, y);
    else if (partId === 'fire') this.particles.flame(x, y, 2);
    else if (partId === 'powder') this.particles.addPowder(x, y);
    this.toolbar.update();
  }

  eraseAt(x, y) {
    // Nearest beam (by segment distance) or free body within 30 px.
    let bestBeam = null;
    let bestD = 30;
    for (const beam of this.physics.beams) {
      const d = this._segDist(x, y, beam.a, beam.b);
      if (d < bestD) { bestD = d; bestBeam = beam; }
    }
    if (bestBeam) {
      this.physics.removeBeam(bestBeam);
      this.undoStack = this.undoStack.filter((a) => a.ref !== bestBeam);
      this.sfx.click();
      this.toolbar.update();
      return;
    }
    let bestBody = null;
    bestD = 30;
    for (const b of this.physics.bodies) {
      const d = Math.hypot(b.position.x - x, b.position.y - y);
      if (d < bestD && b.plug && !['brick', 'cart', 'cartwheel'].includes(b.plug.kind)) {
        bestD = d; bestBody = b;
      }
    }
    if (bestBody) {
      const cost = PART_BY_ID[bestBody.plug.kind]?.cost || 0;
      this.physics.removeBody(bestBody);
      if (this.level.budget !== Infinity) this.budget += Math.floor(cost / 2);
      this.undoStack = this.undoStack.filter((a) => a.ref !== bestBody);
      this.sfx.click();
      this.toolbar.update();
    }
  }

  _segDist(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((px - a.x) * dx + (py - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  undo() {
    if (this.mode !== 'build') return;
    const a = this.undoStack.pop();
    if (!a) return;
    if (a.kind === 'beam') this.physics.removeBeam(a.ref);
    else if (a.kind === 'rope') {
      Composite.remove(this.physics.world, a.ref.constraint);
      this.physics.ropes = this.physics.ropes.filter((r) => r !== a.ref);
    } else if (a.kind === 'free') this.physics.removeBody(a.ref);
    if (this.level.budget !== Infinity) this.budget += a.cost;
    this.sfx.click();
    this.toolbar.update();
  }

  selectPart(id) {
    this.selectedPart = id;
    this.toolbar.select(id);
    this.sfx.click();
  }

  // ---- modes ------------------------------------------------------------

  _takeSnapshot() {
    this.snapshot = {
      beams: this.physics.beams.map((b) => ({ x1: b.a.x, y1: b.a.y, x2: b.b.x, y2: b.b.y, material: b.material })),
      ropes: this.physics.ropes.map((r) => ({ x1: r.a.x, y1: r.a.y, x2: r.b.x, y2: r.b.y })),
      frees: this.physics.bodies
        .filter((b) => b.plug && ['wheel', 'ball', 'crate', 'bomb'].includes(b.plug.kind))
        .map((b) => ({ kind: b.plug.kind, x: b.position.x, y: b.position.y })),
      budget: this.budget,
      placedCount: this.placedCount,
      castle: this.castleBricks.map((b) => ({ x: b.position.x, y: b.position.y, angle: b.angle })),
    };
  }

  _restoreSnapshot() {
    const s = this.snapshot;
    if (!s) return;
    this._freshWorld();
    for (const [x, y, w, h, label] of this.level.terrain) {
      this.physics.addStatic(x, y, w, h, { label });
    }
    for (const a of this.level.anchors || []) this.physics.addAnchor(a.x, a.y);
    for (const b of s.beams) this.physics.addBeam(b.x1, b.y1, b.x2, b.y2, b.material);
    for (const r of s.ropes) this.physics.addRope(r.x1, r.y1, r.x2, r.y2);
    for (const f of s.frees) {
      if (f.kind === 'wheel') this.physics.addWheel(f.x, f.y);
      else if (f.kind === 'ball') this.physics.addBall(f.x, f.y);
      else if (f.kind === 'crate') this.physics.addCrate(f.x, f.y);
      else if (f.kind === 'bomb') this.physics.addBomb(f.x, f.y);
    }
    this.budget = s.budget;
    this.placedCount = s.placedCount;
    this.undoStack = [];
    if (this.level.cart) this.cart = this.physics.addCart(this.level.cart.x, this.level.cart.y);
    if (this.level.id === 'castle') {
      this._buildCastle();
      // Restore any bricks the test moved.
      this.castleBricks.forEach((b, i) => {
        const st = s.castle[i];
        if (st) Body.setPosition(b, { x: st.x, y: st.y });
        Body.setAngle(b, st ? st.angle : 0);
        Body.setVelocity(b, { x: 0, y: 0 });
        Body.setAngularVelocity(b, 0);
      });
    }
    this.weightBody = null;
    this.weightDropped = false;
    this.weightHold = 0;
    this.shotsLeft = this.level.shots ?? 3;
    this.settleTimer = 0;
    this.testTime = 0;
    this.result = null;
  }

  toggleTest() {
    if (this.mode === 'build') this.startTest();
    else this.backToBuild();
  }

  startTest() {
    if (this.mode === 'test') return;
    this._takeSnapshot();
    this.mode = 'test';
    this.testTime = 0;
    this.result = null;
    this.settleTimer = 0;
    if (this.cart) this.cart.driving = true;
    this.toolbar.hideResult();
    this.toolbar.update();
    this.sfx.unlock();
  }

  backToBuild() {
    if (this.mode !== 'test') return;
    this._restoreSnapshot();
    this.mode = 'build';
    this.camera = null;
    this.toolbar.hideResult();
    this.toolbar.update();
  }

  // ---- level helpers ----------------------------------------------------

  highestBeamTopY() {
    let top = null;
    for (const beam of this.physics.beams) {
      const b = beam.body;
      const y = b.position.y - (beam.len / 2) * Math.abs(Math.sin(b.angle)) - 10;
      if (top === null || y < top) top = y;
    }
    return top;
  }

  dropWeight() {
    if (this.weightDropped) return;
    this.weightDropped = true;
    const top = this.highestBeamTopY() ?? 200;
    const w = Bodies.rectangle(this.level.flag.x, Math.max(40, top - 90), 68, 52, {
      density: 0.0085, friction: 0.7, restitution: 0.05, label: 'weight',
    });
    w.plug = { kind: 'weight', kg: 300 };
    Composite.add(this.physics.world, w);
    this.physics.bodies.push(w);
    this.weightBody = w;
  }

  destroyedPct() {
    if (!this.castleBricks.length) return 0;
    let gone = 0;
    for (const b of this.castleBricks) {
      const s = this.castleStart.get(b);
      if (!s) continue;
      // A TNT barrel that detonated is gone from the world entirely.
      if (!this.physics.bodies.includes(b)) { gone++; continue; }
      const moved = Math.hypot(b.position.x - s.x, b.position.y - s.y);
      const tilted = Math.abs(((b.angle - s.angle + Math.PI) % (Math.PI * 2)) - Math.PI);
      // Displaced by two-thirds of its own width, knocked askew, or
      // dropped a full row as the structure under it gave way: destroyed.
      const dropped = b.position.y - s.y;
      if (moved > 40 || b.position.y > 640 || tilted > 0.5 || dropped > 24) gone++;
    }
    return Math.round((gone / this.castleBricks.length) * 100);
  }

  cannonFire(pos) {
    if (this.level.id !== 'castle' || this.shotsLeft <= 0 || this.result) return;
    const c = this.level.cannon;
    const dx = pos.x - c.x;
    const dy = pos.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 34; // Tuned: 26 px/tick loses too much energy to air drag
    // and rolls into the base dead; 38 punches through the stone and
    // flies out the back (52%); 34 with base aims + TNT clears 70%.
    this.physics.addCannonball(c.x + 40, c.y - 10, (dx / len) * speed, (dy / len) * speed);
    this.shotsLeft--;
    this.lastFireTime = this.testTime;
    this.settleTimer = 0;
    this.sfx.boom();
    this.toolbar.update();
  }

  progressText() {
    const l = this.level;
    if (l.id === 'gap') {
      if (this.cart) {
        const m = Math.max(0, Math.round((this.cart.body.position.x - 140) / 10));
        const strain = this.physics.beams.length
          ? Math.round(Math.max(...this.physics.beams.map((b) => b.strain)) * 100)
          : 0;
        return `Cart: ${m} m across · max beam strain ${strain}%`;
      }
    }
    if (l.id === 'tower') {
      if (this.weightDropped) return `HOLD: ${this.weightHold.toFixed(1)} s / 5 s — do not let it fall!`;
      const top = this.highestBeamTopY();
      if (top === null) return 'Build up to the flag.';
      return `Tower top: ${Math.max(0, Math.round(top - 60))} px below the flag.`;
    }
    if (l.id === 'castle') {
      return `Destroyed: ${this.destroyedPct()}% (need 70%) · Shots left: ${this.shotsLeft}`;
    }
    return `Parts placed: ${this.placedCount} · stress colours: green ok, amber strained, red snapping.`;
  }

  // ---- result stats + stars -------------------------------------------

  // One stats line for the persistent result banner: what it cost, what
  // it took, how long — and the stars the run earned.
  resultStats() {
    const l = this.level;
    const spent = l.budget === Infinity ? 0 : Math.max(0, Math.floor(l.budget - this.budget));
    const beams = this.physics.beams.length;
    const t = this.testTime.toFixed(1);
    const stars = this.winRecord ? starsText(this.winRecord.stars) : '';
    if (l.id === 'castle') {
      return `${stars} ${this.destroyedPct()}% destroyed · ${3 - this.shotsLeft} balls fired · ${t} s`.trim();
    }
    if (l.budget === Infinity) return `${this.placedCount} parts placed · ${t} s`;
    return `${stars} Cost $${spent} / $${l.budget} · ${beams} beams · ${t} s`.trim();
  }

  // ---- events -----------------------------------------------------------

  _onPhysicsEvent(type, data) {
    if (type === 'thud') this.sfx.thud(data);
    else if (type === 'break') {
      this.sfx.crack(data.material);
      this.particles.dust(data.x, data.y, 10);
      this.particles.sparks(data.x, data.y, 8);
      // Failure feedback that names the broken part (A12): material,
      // where it was, and the fix — the stress colours already show
      // *where*, this says *what to do*.
      const side = data.x < 520 ? 'left side' : data.x > 780 ? 'right side' : 'middle';
      this.lastBreakText = `Snapped: ${data.material} beam, ${side} — add a triangle there.`;
      // Slow-motion failure replay (A11): the first snap drops the sim
      // to half speed for a moment so the collapse can be watched.
      if (this.mode === 'test' && !this.shotMode && !this.slowmoUntil) {
        this.slowmoUntil = performance.now() + 1500;
      }
    } else if (type === 'boom' || type === 'bomb') {
      this.sfx.boom();
      this.particles.explosion(data.x, data.y);
      if (type === 'bomb') this.discoveries.bomb = true;
    }
  }

  // ---- speed / pause (A11) ----------------------------------------------

  setSpeed(s) {
    this.speed = s;
    const btn = document.getElementById('btn-speed');
    if (btn) btn.textContent = `${s}×`;
  }

  cycleSpeed() {
    this.setSpeed(this.speed === 1 ? 2 : this.speed === 2 ? 0.5 : 1);
  }

  togglePause() {
    this.paused = !this.paused;
    const btn = document.getElementById('btn-pause');
    if (btn) btn.textContent = this.paused ? '▶ Resume' : '⏸ Pause';
  }

  // ---- loop -------------------------------------------------------------

  // One fixed step. Used by the rAF loop and by the screenshot autopilot.
  tick(dt) {
    if (this.mode === 'test') {
      this.testTime += dt / 1000;
      // Free Play discoveries (A7/A8): burn / steam / powder chain.
      if (this.physics.beams.some((b) => b.burning > 0)) this.discoveries.burn = true;
      if (this.particles.sawSteam) this.discoveries.steam = true;
      if (this.particles.powderBooms >= 3) this.discoveries.chain = true;
      // Drive the cart (gentle: it should take ~4 s to cross the gap).
      if (this.cart && this.cart.driving) {
        for (const w of this.cart.wheels) Body.setAngularVelocity(w, 0.15);
        Body.applyForce(this.cart.body, this.cart.body.position, {
          x: 0.0002 * this.cart.body.mass, y: 0,
        });
        // Dust puffs under the wheels (A16) while it rolls.
        if (++this._dustTick % 6 === 0) {
          for (const w of this.cart.wheels) {
            this.particles.dust(w.position.x, w.position.y + 14, 1);
          }
        }
      }
      // Tower weight hold timer. The tower sways under the load, so the
      // weight rides a bouncing platform (up to ~3 px/tick vertical) and
      // a stillness test would never pass — the level would be
      // unwinnable. "Held" means still up on the tower and not in
      // free fall: a falling weight passes 6 px/tick within half a
      // second, so that line still separates held from dropped.
      if (this.weightDropped && this.weightBody) {
        const w = this.weightBody;
        if (w.position.y < 620 && Math.abs(w.velocity.y) < 6) this.weightHold += dt / 1000;
        else this.weightHold = Math.max(0, this.weightHold - dt / 1000);
      }
      // Castle settle timer: time since last cannonball motion. A ball
      // can creep or jitter forever on a pile, so 5 s after the last
      // shot the castle is judged settled whatever is still rolling.
      if (this.level.id === 'castle') {
        const moving = this.physics.bodies.some(
          (b) => b.plug && b.plug.kind === 'cannonball' && Math.hypot(b.velocity.x, b.velocity.y) > 3,
        );
        const sinceFire = this.testTime - (this.lastFireTime ?? 0);
        this.settleTimer = (moving && sinceFire < 4) ? 0 : this.settleTimer + dt / 1000;
      }
      this.physics.step(dt);
      // Castle collapse juice (A17): a sudden jump in destruction shakes
      // the screen and kicks up dust where the bricks went.
      if (this.level.id === 'castle') {
        const now = this.destroyedPct();
        if (now - this._prevDestroyed >= 3) {
          this.physics.shake = Math.min(16, this.physics.shake + 6);
          for (const b of this.castleBricks) {
            const s = this.castleStart.get(b);
            if (s && Math.hypot(b.position.x - s.x, b.position.y - s.y) > 40) {
              this.particles.dust(b.position.x, b.position.y, 3);
            }
          }
        }
        this._prevDestroyed = now;
      }
      // Strain creak (A13): the audio version of the stress colours.
      const maxStrain = this.physics.beams.length
        ? Math.max(...this.physics.beams.map((b) => b.strain)) : 0;
      if (maxStrain > 0.3) this.sfx.creak(maxStrain);
      // Camera follow during the gap test (A14): ease after the cart,
      // ease back to the whole gorge once the run ends.
      if (!this.shotMode && this.level.id === 'gap') {
        const target = this.result
          ? { cx: 640, cy: 480, zoom: 1 }
          : { cx: Math.max(560, Math.min(720, this.cart ? this.cart.body.position.x : 640)), cy: 480, zoom: 1.12 };
        const cur = this.camera || { cx: 640, cy: 480, zoom: 1 };
        this.camera = {
          cx: cur.cx + (target.cx - cur.cx) * 0.06,
          cy: cur.cy + (target.cy - cur.cy) * 0.06,
          zoom: cur.zoom + (target.zoom - cur.zoom) * 0.06,
        };
      }
      const verdict = this.level.check(this);
      if (verdict && verdict.won !== undefined && !this.result) {
        this.result = verdict;
        if (verdict.won) {
          // Stars + bests (A6/A19), then the stats line (A2).
          const spent = this.level.budget === Infinity ? 0
            : Math.max(0, Math.floor(this.level.budget - this.budget));
          this.winRecord = recordWin(this.level.id, {
            spent,
            budget: this.level.budget,
            beams: this.physics.beams.length,
            time: this.testTime,
            destroyed: this.level.id === 'castle' ? this.destroyedPct() : undefined,
            ballsLeft: this.level.id === 'castle' ? this.shotsLeft : undefined,
          }, { save: !this.shotMode });
          this.toolbar._buildLevelTabs();
          this.toolbar.setLevel(this.level.id);
          this.particles.confetti(640, 180);
          this.sfx.win();
        } else {
          this.sfx.fail();
        }
        const text = !verdict.won && this.lastBreakText
          ? `${verdict.text} ${this.lastBreakText}` : verdict.text;
        this.toolbar.showResult(verdict.won, text, this.resultStats());
      } else if (verdict && verdict.phase === 'weight') {
        // Tower reached the flag: banner as a transient note.
        this.toolbar.showResult(true, verdict.text);
        setTimeout(() => { if (!this.result) this.toolbar.hideResult(); }, 2200);
      }
      if (!this.result && this.testTime > this.level.testSeconds) {
        this.result = { won: false, text: 'Time up — the goal was not met.' };
        this.toolbar.showResult(false, this.result.text, this.resultStats());
        this.sfx.fail();
      }
    }
    this.particles.update(dt, this.physics);
    this.renderer.draw(this);
    this.toolbar.update();
  }

  loop() {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(100, now - last);
      last = now;
      // Speed control (A11): the accumulator runs at the chosen rate —
      // 2× steps twice per frame, 0.5× steps every other frame — so the
      // physics always steps at a stable 60 Hz.
      let rate = this.speed;
      if (this.slowmoUntil) {
        if (now < this.slowmoUntil) rate = 0.5;
        else this.slowmoUntil = 0;
      }
      if (!this.paused) {
        // Fixed-step accumulator (60 Hz).
        this.acc = (this.acc || 0) + dt * rate;
        let n = 0;
        while (this.acc >= 1000 / 60 && n < 4) {
          this.tick(1000 / 60);
          this.acc -= 1000 / 60;
          n++;
        }
        if (n === 4) this.acc = 0;
      } else {
        // Paused: no ticks, but keep drawing (camera/particles settle).
        this.renderer.draw(this);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // Boot: normal play, or a staged screenshot when ?shot= is present.
  static boot(canvas) {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    const seed = parseInt(params.get('seed') || '20261129', 10);
    const game = new Game(canvas, seed);
    game.toolbar.select(game.selectedPart);
    if (shot) {
      game.shotMode = shot;
      game.sfx.enabled = false;
      runShot(game, shot, seed);
      game.renderer.draw(game);
      window.__shotReady = true;
      // Shot-mode diagnostics in the title (harmless in normal play):
      // final destruction count, settle timer and verdict, so a headless
      // --dump-dom run can read the outcome without a console.
      const d = game.destroyedPct();
      const moved30 = game.castleBricks.filter((b) => {
        const s = game.castleStart.get(b);
        return s && Math.hypot(b.position.x - s.x, b.position.y - s.y) > 30;
      }).length;
      const tilted = game.castleBricks.filter((b) => {
        const s = game.castleStart.get(b);
        return s && Math.abs(((b.angle - s.angle + Math.PI) % (Math.PI * 2)) - Math.PI) > 0.45;
      }).length;
      document.title = `READY destroyed=${d}% moved30=${moved30} tilted45=${tilted} n=${game.castleBricks.length} settle=${game.settleTimer.toFixed(1)} result=${game.result ? (game.result.won ? 'win' : 'lose') : 'none'} wh=${game.weightHold.toFixed(1)} wy=${game.weightBody ? Math.round(game.weightBody.position.y) : '-'} wvy=${game.weightBody ? game.weightBody.velocity.y.toFixed(2) : '-'}`;
    } else {
      game.loop();
    }
    return game;
  }
}
