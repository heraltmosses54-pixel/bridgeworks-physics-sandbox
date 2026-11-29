// BRIDGEWORKS — particles.js: dust, chips, sparks, smoke, steam, flames, trails.
export class Particles {
  constructor() { this.list = []; }
  get length() { return this.list.length; }
  spawn(p) { if (this.list.length < 900) this.list.push(p); }
  dust(x, y, n = 8, spread = 60) {
    for (let i = 0; i < n; i++) this.spawn({ type: 'dust', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * spread, vy: -Math.random() * 30, life: 0.7 + Math.random() * 0.5, max: 1.2, size: 4 + Math.random() * 7, color: '#cbb89a' });
  }
  chips(x, y, n = 14) {
    const cols = ['#b07a3e', '#8a5a26', '#d9a860'];
    for (let i = 0; i < n; i++) this.spawn({ type: 'chip', x, y, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 220 - 40, life: 0.9 + Math.random() * 0.6, max: 1.5, size: 2 + Math.random() * 4, color: cols[i % 3], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12 });
  }
  explosion(x, y, n = 40) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 320;
      this.spawn({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.4 + Math.random() * 0.7, max: 1.1, size: 2 + Math.random() * 3, color: Math.random() < 0.5 ? '#ffd24a' : '#ff7a2a' });
    }
    for (let i = 0; i < 12; i++) this.spawn({ type: 'smoke', x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 50, life: 1.4 + Math.random(), max: 2.4, size: 10 + Math.random() * 14, color: '#5a5a5a' });
    this.spawn({ type: 'flash', x, y, vx: 0, vy: 0, life: 0.16, max: 0.16, size: 70, color: '#fff2b0' });
  }
  flame(x, y) {
    this.spawn({ type: 'flame', x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 16, vy: -50 - Math.random() * 60, life: 0.4 + Math.random() * 0.4, max: 0.8, size: 5 + Math.random() * 9, color: Math.random() < 0.5 ? '#ff9a2a' : '#ffd24a' });
    if (Math.random() < 0.25) this.spawn({ type: 'smoke', x, y: y - 20, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 30, life: 1.6, max: 1.6, size: 8 + Math.random() * 8, color: '#4a4a4a' });
  }
  steam(x, y) {
    this.spawn({ type: 'steam', x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 24, vy: -60 - Math.random() * 40, life: 0.9 + Math.random() * 0.6, max: 1.5, size: 6 + Math.random() * 8, color: '#e8f2f2' });
  }
  trail(x, y, color = '#ffd24a') {
    this.spawn({ type: 'trail', x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: 5 + Math.random() * 4, color });
  }
  waterDrop(x, y) {
    this.spawn({ type: 'water', x, y, vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 60, life: 1.2, max: 1.2, size: 3 + Math.random() * 3, color: '#4aa8e8' });
  }
  update(dt) {
    const g = 500;
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'chip' || p.type === 'spark') p.vy += g * dt * 0.6;
      if (p.type === 'smoke' || p.type === 'steam') { p.size += 14 * dt; p.vy -= 20 * dt; }
      if (p.type === 'flame') { p.size *= (1 - dt * 0.8); }
      if (p.type === 'water') p.vy += g * dt;
      if (p.rot !== undefined) p.rot += p.vr * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      ctx.globalAlpha = p.type === 'flash' ? a : a * 0.9;
      if (p.type === 'chip') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.type === 'flash') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a), 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'flame' || p.type === 'trail') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, p.size * a), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.type === 'smoke' || p.type === 'steam' ? 1 : a), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
