// BRIDGEWORKS — wind.js: Free Play environment tools — wind, gravity modes,
// wrecking ball. Pure additions; existing levels untouched. Wind pushes
// light bodies (wood, crates, rope, water) and drifts smoke, flame and
// dust; gravity is a three-way toggle; the wrecking ball is a heavy ball
// on a rope the player places, and physics does the swinging.
export const GRAVITY_MODES = [
  { label: 'Gravity: Normal', g: 1 },
  { label: 'Gravity: Low', g: 0.35 },
  { label: 'Gravity: Zero — float', g: 0 },
];

// Lateral force on light bodies. Matter integrates force/mass over the
// 16.66 ms step, so force = mass * 0.00009 * strength gives a visible
// drift without shoving steel or the cart.
export function applyWind(G) {
  const s = G.wind ? G.wind.strength : 0;
  if (!s || !G.sim || !G.sim.engine) return;
  const M = window.Matter;
  for (const b of M.Composite.allBodies(G.sim.engine.world)) {
    if (b.isStatic) continue;
    if (b.density > 0.0012) continue; // wood, crates, rope, water only
    M.Body.applyForce(b, b.position, { x: b.mass * 0.00009 * s, y: 0 });
  }
}

// Wind drift on particles — smoke and steam catch it most.
export function windDrift(G, dt) {
  const s = G.wind ? G.wind.strength : 0;
  if (!s || !G.particles) return;
  for (const p of G.particles.list) {
    if (p.type === 'smoke' || p.type === 'steam' || p.type === 'flame' || p.type === 'dust') p.vx += s * 90 * dt;
    else if (p.type === 'chip' || p.type === 'spark') p.vx += s * 30 * dt;
  }
}

export function setWind(G, v) {
  if (!G.wind) G.wind = { strength: 0 };
  G.wind.strength = Math.max(-1, Math.min(1, v));
  const slider = document.getElementById('wind-slider');
  if (slider) slider.value = String(Math.round(G.wind.strength * 100));
  syncWindLabel(G);
}

function syncWindLabel(G) {
  const el = document.getElementById('wind-label');
  if (!el) return;
  const s = G.wind ? G.wind.strength : 0;
  el.textContent = s === 0 ? 'Wind: calm' : s > 0 ? `Wind: → ${Math.round(s * 100)}%` : `Wind: ← ${Math.round(-s * 100)}%`;
}

export function applyGravityMode(G) {
  const m = GRAVITY_MODES[G.gravityMode || 0];
  if (G.sim && G.sim.engine) {
    G.sim.engine.gravity.y = m.g;
    if (G.sim.engine.world) G.sim.engine.world.gravity.y = m.g;
  }
  const btn = document.getElementById('gravity-btn');
  if (btn) btn.textContent = '🌍 ' + m.label;
}

export function cycleGravity(G) {
  G.gravityMode = ((G.gravityMode || 0) + 1) % GRAVITY_MODES.length;
  applyGravityMode(G);
  return GRAVITY_MODES[G.gravityMode].label;
}

// A heavy ball on a rope: the click sets where the ball hangs, the anchor
// sits above it, and the swing is pure physics from there.
export function placeWreckingBall(G, x, y) {
  const M = window.Matter;
  const { Bodies, Composite, Constraint } = M;
  const ay = Math.max(110, y - 190);
  const ball = Bodies.circle(x, y, 26, { density: 0.012, friction: 0.4, restitution: 0.2, label: 'wreckball' });
  Composite.add(G.sim.engine.world, ball);
  const rope = Constraint.create({ pointA: { x, y: ay }, bodyB: ball, stiffness: 1, length: Math.max(40, y - ay) });
  Composite.add(G.sim.engine.world, rope);
  const rec = { anchor: { x, y: ay }, ball, rope };
  G.sim.wreckballs.push(rec);
  return rec;
}

export function drawWreckballs(ctx, G) {
  for (const w of G.sim.wreckballs || []) {
    const b = w.ball;
    ctx.fillStyle = '#2c2f45';
    ctx.fillRect(w.anchor.x - 16, w.anchor.y - 8, 32, 12);
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(w.anchor.x, w.anchor.y); ctx.lineTo(b.position.x, b.position.y); ctx.stroke();
    ctx.fillStyle = '#22222a';
    ctx.beginPath(); ctx.arc(b.position.x, b.position.y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(b.position.x, b.position.y, 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#8b98a8';
    ctx.beginPath(); ctx.arc(b.position.x - 7, b.position.y - 8, 7, 0, Math.PI * 2); ctx.fill();
  }
}

// Toolbar section for the environment tools (Free Play only — hidden on
// the goal levels, where wind and zero-g would break the puzzle).
export function buildEnvSection(G, onSelect) {
  const sec = document.createElement('div');
  sec.id = 'env-section';
  sec.innerHTML = `
    <div class="tb-title">ENVIRONMENT</div>
    <label id="wind-label" class="env-label">Wind: calm</label>
    <input id="wind-slider" type="range" min="-100" max="100" value="0" step="5">
    <button id="gravity-btn" class="env-btn">🌍 Gravity: Normal</button>
    <button class="part-btn" data-part="wreckball">
      <span class="part-name">Wrecking Ball</span>
      <span class="part-price">Free</span>
      <span class="part-desc">Heavy ball on a rope — place it, let it swing.</span>
    </button>`;
  sec.querySelector('#wind-slider').addEventListener('input', (e) => setWind(G, parseInt(e.target.value, 10) / 100));
  sec.querySelector('#gravity-btn').addEventListener('click', () => { cycleGravity(G); });
  sec.querySelector('[data-part="wreckball"]').addEventListener('click', () => onSelect('wreckball'));
  return sec;
}

// Called on every level load: show the section only in Free Play, and
// reset gravity (each level builds a fresh engine at normal gravity).
export function updateEnvUI(G) {
  const sec = document.getElementById('env-section');
  if (sec) sec.style.display = G.level && G.level.id === 'free' ? '' : 'none';
  if (G.level && G.level.id !== 'free' && G.gravityMode) {
    G.gravityMode = 0;
    applyGravityMode(G);
  }
  syncWindLabel(G);
}
