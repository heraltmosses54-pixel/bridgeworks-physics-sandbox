// BRIDGEWORKS — textures.js: procedural canvas textures (no image files).
// Each returns a CanvasPattern built once from an offscreen canvas.
import { RNG } from './random.js';

const cache = {};
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

export function woodPattern(ctx) {
  if (cache.wood) return cache.wood;
  const rng = new RNG(7);
  const tile = makeCanvas(128, 64, (g) => {
    g.fillStyle = '#b07a3e'; g.fillRect(0, 0, 128, 64);
    // long darker grain streaks
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(90,50,15,${0.12 + rng.float(0, 0.2)})`;
      g.lineWidth = 0.8 + rng.float(0, 1.6);
      g.beginPath();
      const y = rng.float(0, 64);
      g.moveTo(0, y);
      g.bezierCurveTo(40, y + rng.float(-4, 4), 90, y + rng.float(-4, 4), 128, y + rng.float(-3, 3));
      g.stroke();
    }
    // knots
    for (let i = 0; i < 3; i++) {
      const x = rng.float(10, 118), y = rng.float(8, 56);
      g.strokeStyle = 'rgba(70,38,10,0.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(x, y, 5 + rng.float(0, 3), 3, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(x, y, 2, 1.2, 0, 0, Math.PI * 2); g.stroke();
    }
    // light streaks
    for (let i = 0; i < 10; i++) {
      g.strokeStyle = 'rgba(255,220,150,0.10)'; g.lineWidth = 1;
      const y = rng.float(0, 64);
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + rng.float(-3, 3)); g.stroke();
    }
  });
  cache.wood = ctx.createPattern(tile, 'repeat');
  return cache.wood;
}

export function steelPattern(ctx) {
  if (cache.steel) return cache.steel;
  const rng = new RNG(21);
  const tile = makeCanvas(128, 64, (g) => {
    g.fillStyle = '#8b98a8'; g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 40; i++) { // brushed lines
      g.strokeStyle = `rgba(255,255,255,${rng.float(0.03, 0.12)})`;
      g.lineWidth = 0.7;
      const y = rng.float(0, 64);
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
    }
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(40,50,65,${rng.float(0.08, 0.2)})`;
      const y = rng.float(0, 64);
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
    }
    // rivets
    for (const x of [14, 64, 114]) {
      g.fillStyle = '#6d7887'; g.beginPath(); g.arc(x, 10, 3.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#aeb9c6'; g.beginPath(); g.arc(x - 1, 9, 1.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6d7887'; g.beginPath(); g.arc(x, 54, 3.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#aeb9c6'; g.beginPath(); g.arc(x - 1, 53, 1.4, 0, Math.PI * 2); g.fill();
    }
  });
  cache.steel = ctx.createPattern(tile, 'repeat');
  return cache.steel;
}

export function brickPattern(ctx) {
  if (cache.brick) return cache.brick;
  const rng = new RNG(33);
  const tile = makeCanvas(120, 60, (g) => {
    g.fillStyle = '#a8543a'; g.fillRect(0, 0, 120, 60);
    g.strokeStyle = '#d8c8b0'; g.lineWidth = 2;
    for (let row = 0; row < 2; row++) {
      const y = row * 30;
      g.beginPath(); g.moveTo(0, y); g.lineTo(120, y); g.stroke();
      const off = row === 0 ? 0 : 30;
      for (let x = off; x <= 120; x += 30) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 30); g.stroke(); }
    }
    for (let i = 0; i < 90; i++) { // speckle
      g.fillStyle = `rgba(60,20,10,${rng.float(0.08, 0.3)})`;
      g.fillRect(rng.float(0, 120), rng.float(0, 60), 1.6, 1.6);
    }
  });
  cache.brick = ctx.createPattern(tile, 'repeat');
  return cache.brick;
}

export function stonePattern(ctx) {
  if (cache.stone) return cache.stone;
  const rng = new RNG(55);
  const tile = makeCanvas(120, 60, (g) => {
    g.fillStyle = '#9a938a'; g.fillRect(0, 0, 120, 60);
    for (let i = 0; i < 140; i++) {
      g.fillStyle = rng.chance(0.5) ? `rgba(70,64,58,${rng.float(0.1, 0.35)})` : `rgba(230,225,215,${rng.float(0.1, 0.3)})`;
      g.fillRect(rng.float(0, 120), rng.float(0, 60), rng.float(1, 3), rng.float(1, 3));
    }
    g.strokeStyle = 'rgba(60,56,50,0.35)'; g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, 119, 59);
  });
  cache.stone = ctx.createPattern(tile, 'repeat');
  return cache.stone;
}
