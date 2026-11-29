// BRIDGEWORKS — render.js: canvas drawing — themed backgrounds, textured parts,
// stress glow, particles, scenery. Sky is at most ~40% of the picture: the
// camera zooms tight on the action.
import { W, H, GROUND_Y } from './config.js';
import { themeOf } from './levels.js';
import { woodPattern, steelPattern, brickPattern, stonePattern } from './textures.js';
import { RINGS } from './catapult.js';

function stressColor(s) {
  if (s < 0.45) return '#37c978';
  if (s < 0.75) return '#ffb02e';
  return '#ff3b30';
}

export function draw(ctx, G) {
  const sim = G.sim;
  const level = G.level;
  const theme = themeOf(level);
  const cam = G.camera;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  // Camera: shake + zoom around the focus point.
  const shx = G.shake ? (Math.random() - 0.5) * G.shake : 0;
  const shy = G.shake ? (Math.random() - 0.5) * G.shake : 0;
  ctx.translate(W / 2 + shx, H / 2 + shy);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);

  drawSky(ctx, theme, G);
  drawHills(ctx, theme, G);
  drawScenery(ctx, G, theme);
  drawGround(ctx, theme, G);
  drawRings(ctx, G);
  drawBeams(ctx, G);
  drawNodes(ctx, G);
  drawBlocks(ctx, G);
  drawItems(ctx, G);
  drawCart(ctx, G);
  drawWeight(ctx, G);
  drawCannon(ctx, G);
  drawPowder(ctx, G);
  drawFires(ctx, G);
  G.particles.draw(ctx);
  drawWinRibbon(ctx, G);
  ctx.restore();
  if (G.shake > 0) G.shake = Math.max(0, G.shake - 0.6);
}

function drawSky(ctx, theme, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, 560);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(0.6, theme.sky[1]);
  grad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(-400, -300, W + 800, 1000);
  // Sun / moon glow.
  const glow = ctx.createRadialGradient(theme.sunX, theme.sunY, 10, theme.sunX, theme.sunY, 190);
  glow.addColorStop(0, theme.sun);
  glow.addColorStop(0.35, theme.sun + '88');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(theme.sunX - 200, theme.sunY - 200, 400, 400);
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(theme.sunX, theme.sunY, theme.night ? 34 : 46, 0, Math.PI * 2); ctx.fill();
  if (theme.night) {
    ctx.fillStyle = '#d8dceb';
    ctx.beginPath(); ctx.arc(theme.sunX - 12, theme.sunY - 8, 30, 0, Math.PI * 2); ctx.fill();
  }
  // Stars at night.
  if (theme.night) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = (i * 173) % 1280, y = (i * 97) % 300;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(G.time * 2 + i));
      ctx.globalAlpha = tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Drifting clouds (soft, translucent).
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 320 + G.time * (6 + i * 2)) % 1500) - 120;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 32, cy + 4, 38, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 34, cy + 6, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds.
  ctx.strokeStyle = 'rgba(30,30,40,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 300 + G.time * 22) % 1400) - 60;
    const by = 120 + i * 30 + Math.sin(G.time * 2 + i) * 8;
    const flap = Math.sin(G.time * 6 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 10, by + flap); ctx.quadraticCurveTo(bx, by - 4, bx, by);
    ctx.quadraticCurveTo(bx, by - 4, bx + 10, by + flap);
    ctx.stroke();
  }
}

function drawHills(ctx, theme, G) {
  // Two layers of distant hills — the scene looks built, not dumped.
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = theme.hills[layer];
    ctx.beginPath();
    ctx.moveTo(-400, 640);
    for (let x = -400; x <= 1700; x += 40) {
      const y = 560 - layer * 30 - Math.sin(x * 0.004 + layer * 2.4) * 46 - Math.sin(x * 0.011 + layer) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(1700, 640); ctx.closePath(); ctx.fill();
  }
  // Trees on the far hill.
  ctx.fillStyle = theme.hills[1];
  for (let i = 0; i < 14; i++) {
    const x = (i * 97 + 40) % 1300;
    const y = 512 - Math.sin(x * 0.004 + 2.4) * 46;
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 2, y, 4, 10);
  }
}

function drawScenery(ctx, G, theme) {
  const level = G.level;
  if (level.id === 'gap') {
    // Cliff faces with rock texture.
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(-400, 560, 780, 200);
    ctx.fillRect(900, 560, 780, 200);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 30; i++) {
      const x = (i * 53) % 1280;
      ctx.fillRect(x < 380 ? x : x + 520, 570 + ((i * 37) % 70), 26, 8);
    }
    // River at the bottom of the gorge.
    ctx.fillStyle = '#3f7fb8';
    ctx.fillRect(380, 690, 520, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 8; i++) ctx.fillRect(400 + i * 60 + Math.sin(G.time + i) * 6, 700 + (i % 3) * 12, 34, 3);
  }
  if (level.id === 'flag') {
    // Flag pole + flag with a dark chip label so it never overlaps clouds unreadably.
    const fx = 640, top = 78;
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(fx, GROUND_Y); ctx.lineTo(fx, top); ctx.stroke();
    const wave = Math.sin(G.time * 5) * 6;
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.moveTo(fx, top); ctx.lineTo(fx + 62, top + 12 + wave); ctx.lineTo(fx, top + 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(10,14,30,0.85)';
    const label = 'FLAG · 560 px';
    ctx.font = 'bold 15px sans-serif';
    const tw = ctx.measureText(label).width;
    // Chip sits left of the flag, clear of the tower's left column (which
    // runs up to x≈606 and would cover the label's right end).
    ctx.beginPath(); ctx.roundRect(fx - tw - 74, top - 34, tw + 16, 26, 6); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillText(label, fx - tw - 66, top - 16);
  }
}

function drawGround(ctx, theme, G) {
  if (G.level.id === 'gap') {
    ctx.fillStyle = theme.ground;
    ctx.fillRect(-400, GROUND_Y, 780, 90);
    ctx.fillRect(900, GROUND_Y, 780, 90);
    ctx.fillStyle = theme.grass;
    ctx.fillRect(-400, GROUND_Y, 780, 12);
    ctx.fillRect(900, GROUND_Y, 780, 12);
    return;
  }
  ctx.fillStyle = theme.ground;
  ctx.fillRect(-400, GROUND_Y, W + 800, 90);
  ctx.fillStyle = theme.grass;
  ctx.fillRect(-400, GROUND_Y, W + 800, 12);
  // Grass tufts.
  ctx.strokeStyle = theme.grass; ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = (i * 67) % 1300;
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y); ctx.lineTo(x - 3, GROUND_Y - 8); ctx.moveTo(x + 4, GROUND_Y); ctx.lineTo(x + 7, GROUND_Y - 9); ctx.stroke();
  }
}

function drawRings(ctx, G) {
  if (G.level.id !== 'catapult') return;
  for (let i = 0; i < RINGS.length; i++) {
    const r = RINGS[i];
    ctx.strokeStyle = i === 2 ? '#ffd24a' : '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(r.x, GROUND_Y - 2, r.r, 12, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(10,14,30,0.8)';
    ctx.font = 'bold 14px sans-serif';
    const label = `RING ${i + 1}`;
    const tw = ctx.measureText(label).width;
    ctx.beginPath(); ctx.roundRect(r.x - tw / 2 - 8, GROUND_Y - 52, tw + 16, 24, 6); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillText(label, r.x - tw / 2, GROUND_Y - 35);
  }
}

function drawBeams(ctx, G) {
  const sim = G.sim;
  for (const beam of sim.beams) {
    const b = beam.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    const len = beam.len;
    const thick = beam.kind === 'steel' ? 9 : beam.kind === 'rope' ? 4 : 11;
    if (beam.kind === 'rope') {
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-len / 2, 0);
      ctx.quadraticCurveTo(0, 14, len / 2, 0); ctx.stroke();
    } else {
      ctx.fillStyle = beam.kind === 'steel' ? steelPattern(ctx) : woodPattern(ctx);
      ctx.beginPath(); ctx.roundRect(-len / 2, -thick / 2, len, thick, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(-len / 2, -thick / 2, len, thick, 3); ctx.stroke();
    }
    ctx.restore();
    // Stress glow: green -> amber -> red, thick halo on the worst beams.
    if (beam.stress > 0.3 && beam.kind !== 'rope') {
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = stressColor(beam.stress);
      ctx.globalAlpha = Math.min(1, 0.35 + beam.stress * 0.55);
      ctx.lineWidth = beam.stress > 0.75 ? 5 : 3;
      ctx.beginPath(); ctx.roundRect(-len / 2, -thick / 2 - 2, len, thick + 4, 4); ctx.stroke();
      ctx.restore();
    }
  }
}

function drawNodes(ctx, G) {
  ctx.fillStyle = '#1c2340';
  for (const n of G.sim.nodes) {
    const x = n.static ? n.x : n.body.position.x;
    const y = n.static ? n.y : n.body.position.y;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c2340';
  }
  for (const a of G.sim.anchors) {
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(a.x, a.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1c2340'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(a.x, a.y, 6, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawBlocks(ctx, G) {
  for (const blk of G.sim.blocks) {
    const b = blk.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    const w = 58, h = 30;
    ctx.fillStyle = blk.kind === 'brick' ? brickPattern(ctx) : blk.kind === 'stone' ? stonePattern(ctx) : woodPattern(ctx);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  for (const t of G.sim.tnt) {
    const b = t.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#c22a1e';
    ctx.beginPath(); ctx.roundRect(-17, -18, 34, 36, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TNT', 0, 5);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

function drawItems(ctx, G) {
  for (const it of G.sim.items) {
    const b = it.body;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    if (it.kind === 'wheel') {
      ctx.fillStyle = '#2c2c34'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8b98a8'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8b98a8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
    } else if (it.kind === 'ball') {
      const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, 18);
      grad.addColorStop(0, '#c8d2de'); grad.addColorStop(1, '#5a6675');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    } else if (it.kind === 'crate') {
      ctx.fillStyle = woodPattern(ctx);
      ctx.fillRect(-26, -26, 52, 52);
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3;
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.beginPath(); ctx.moveTo(-26, -26); ctx.lineTo(26, 26); ctx.moveTo(26, -26); ctx.lineTo(-26, 26); ctx.stroke();
    } else if (it.kind === 'bomb') {
      ctx.fillStyle = '#1e1e26'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(8, -28, 14, -24); ctx.stroke();
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath(); ctx.arc(14, -24, 3 + Math.sin(G.time * 12) * 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const ball of G.sim.balls) {
    const b = ball.body;
    ctx.fillStyle = '#22222a';
    ctx.beginPath(); ctx.arc(b.position.x, b.position.y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b98a8';
    ctx.beginPath(); ctx.arc(b.position.x - 4, b.position.y - 5, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCart(ctx, G) {
  const cart = G.sim.cart;
  if (!cart) return;
  const b = cart.body;
  ctx.save();
  ctx.translate(b.position.x, b.position.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = '#e8a13a';
  ctx.beginPath(); ctx.roundRect(-42, -22, 84, 34, 6); ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.fillRect(-42, -22, 84, 8);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('500 kg', 0, 8);
  ctx.textAlign = 'left';
  ctx.restore();
  for (const w of cart.wheels) {
    ctx.fillStyle = '#2c2c34'; ctx.beginPath(); ctx.arc(w.position.x, w.position.y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b98a8'; ctx.beginPath(); ctx.arc(w.position.x, w.position.y, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWeight(ctx, G) {
  const w = G.sim.weight;
  if (!w) return;
  const b = w.body;
  ctx.save();
  ctx.translate(b.position.x, b.position.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = '#3a3f4d';
  ctx.beginPath(); ctx.roundRect(-32, -22, 64, 44, 5); ctx.fill();
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2;
  ctx.strokeRect(-32, -22, 64, 44);
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('300 kg', 0, 5);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawCannon(ctx, G) {
  if (G.level.id !== 'castle') return;
  const a = (G.cannonAngle * Math.PI) / 180;
  ctx.save();
  ctx.translate(160, 596);
  ctx.rotate(a);
  ctx.fillStyle = '#3a3f4d';
  ctx.beginPath(); ctx.roundRect(0, -13, 62, 26, 8); ctx.fill();
  ctx.fillStyle = '#5a6675';
  ctx.beginPath(); ctx.arc(58, 0, 14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#2c2f45';
  ctx.beginPath(); ctx.arc(160, 612, 22, 0, Math.PI); ctx.fill();
  ctx.fillRect(138, 612, 44, 28);
  ctx.fillStyle = '#ffd24a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${G.cannonAngle}°`, 196, 622);
}

function drawPowder(ctx, G) {
  for (const p of G.sim.powders) {
    ctx.fillStyle = p.lit ? '#ff7a2a' : '#2a2a30';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.lit ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const w of G.sim.waters) {
    ctx.fillStyle = '#4aa8e8';
    ctx.beginPath(); ctx.arc(w.body.position.x, w.body.position.y, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFires(ctx, G) {
  for (const f of G.sim.fires) {
    const r = 26 + Math.sin(G.time * 9 + f.x) * 6;
    const grad = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, r);
    grad.addColorStop(0, 'rgba(255,190,60,0.55)');
    grad.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWinRibbon(ctx, G) {
  if (!G.won) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); // screen space
  ctx.fillStyle = 'rgba(20,26,44,0.92)';
  const text = G.winText || '★ LEVEL COMPLETE ★';
  ctx.font = 'bold 20px sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.beginPath(); ctx.roundRect(W - tw - 48, 14, tw + 32, 40, 8); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.fillText(text, W - tw - 32, 41);
  ctx.restore();
}
