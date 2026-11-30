// BRIDGEWORKS — render.js: canvas drawing — themed backgrounds, textured parts,
// stress glow, particles, scenery. Sky is at most ~40% of the picture: the
// camera zooms tight on the action.
import { W, H, GROUND_Y } from './config.js';
import { themeOf } from './levels.js';
import { woodPattern, steelPattern, brickPattern, stonePattern } from './textures.js';
import { RINGS } from './catapult.js';
import { drawWreckballs } from './wind.js';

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
  // The canvas backing may be 1280×720 (live play) or 880×620 (shot mode):
  // centre the camera on the real canvas size, never the constants.
  const CW = ctx.canvas.width, CH = ctx.canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, CW, CH);
  // Camera: shake + zoom around the focus point.
  const shx = G.shake ? (Math.random() - 0.5) * G.shake : 0;
  const shy = G.shake ? (Math.random() - 0.5) * G.shake : 0;
  ctx.translate(CW / 2 + shx, CH / 2 + shy);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.cx, -cam.cy);

  drawSky(ctx, theme, G);
  drawHills(ctx, theme, G);
  drawScenery(ctx, G, theme);
  drawGround(ctx, theme, G);
  // Stress View: dim the scene so only the stress colours read.
  if (G.stressView) {
    ctx.fillStyle = 'rgba(8,10,24,0.55)';
    ctx.fillRect(cam.cx - 900, cam.cy - 650, 1800, 1300);
  }
  drawRings(ctx, G);
  drawBeams(ctx, G);
  drawNodes(ctx, G);
  drawBlocks(ctx, G);
  drawItems(ctx, G);
  drawWreckballs(ctx, G);
  drawCart(ctx, G);
  drawTruck(ctx, G);
  drawWeight(ctx, G);
  drawCannon(ctx, G);
  drawPowder(ctx, G);
  drawFires(ctx, G);
  drawCatapultPreview(ctx, G);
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
  // The two gorge levels share the gorge theme but span different widths.
  const gorge = level.gorge || { left: 380, right: 900 };
  if (level.id === 'gap' || level.id === 'truck' || level.id === 'gale') {
    // Cliff faces with rock texture.
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(-400, 560, gorge.left + 400, 200);
    ctx.fillRect(gorge.right, 560, 1680 - gorge.right, 200);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 30; i++) {
      const x = (i * 53) % 1280;
      ctx.fillRect(x < gorge.left ? x : x + (gorge.right - gorge.left), 570 + ((i * 37) % 70), 26, 8);
    }
    // River at the bottom of the gorge.
    ctx.fillStyle = '#3f7fb8';
    ctx.fillRect(gorge.left, 690, gorge.right - gorge.left, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 8; i++) ctx.fillRect(gorge.left + 20 + i * 60 + Math.sin(G.time + i) * 6, 700 + (i % 3) * 12, 34, 3);
    // Rust Creek set dressing: a signboard on the left cliff and a water
    // tower silhouette on the right cliff.
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(gorge.left - 74, 596, 8, 44);
    ctx.fillRect(gorge.left - 18, 596, 8, 44);
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath(); ctx.roundRect(gorge.left - 94, 566, 104, 34, 4); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RUST CREEK', gorge.left - 42, 588);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3a2140';
    ctx.fillRect(gorge.right + 124, 396, 116, 64);
    ctx.beginPath(); ctx.moveTo(gorge.right + 116, 398); ctx.lineTo(gorge.right + 182, 360); ctx.lineTo(gorge.right + 248, 398); ctx.closePath(); ctx.fill();
    ctx.fillRect(gorge.right + 136, 460, 10, 180);
    ctx.fillRect(gorge.right + 218, 460, 10, 180);
    ctx.fillRect(gorge.right + 130, 520, 104, 8);
  }
  if (level.id === 'castle') {
    // The Old Gristmill: a waterwheel turning beside the castle and a
    // signboard on the approach.
    const wx = 1104, wy = 578, wr = 34;
    ctx.strokeStyle = '#5a3423'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.stroke();
    const wa = G.time * 0.5;
    for (let i = 0; i < 6; i++) {
      const a = wa + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
      ctx.stroke();
    }
    ctx.fillStyle = '#3f7fb8';
    ctx.fillRect(wx - 52, 612, 104, 28);
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(716, 596, 8, 44);
    ctx.fillRect(772, 596, 8, 44);
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath(); ctx.roundRect(696, 566, 104, 34, 4); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OLD GRISTMILL', 748, 587);
    ctx.textAlign = 'left';
  }
  if (level.id === 'catapult') {
    // Proving Field: hay bales by the rings and a signboard on the approach.
    ctx.fillStyle = '#c9a13a';
    ctx.beginPath(); ctx.roundRect(676, 606, 54, 34, 10); ctx.fill();
    ctx.beginPath(); ctx.roundRect(1232, 606, 54, 34, 10); ctx.fill();
    ctx.strokeStyle = '#8a6a1e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(676, 606, 54, 34, 10); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(1232, 606, 54, 34, 10); ctx.stroke();
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(266, 596, 8, 44);
    ctx.fillRect(322, 596, 8, 44);
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath(); ctx.roundRect(246, 566, 104, 34, 4); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PROVING FIELD', 298, 587);
    ctx.textAlign = 'left';
  }
  if (level.id === 'free') {
    // The Yard: a fence along the ground and a signboard.
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(60, 622); ctx.lineTo(1220, 622); ctx.stroke();
    for (let x = 100; x <= 1200; x += 110) {
      ctx.beginPath(); ctx.moveTo(x, 606); ctx.lineTo(x, 640); ctx.stroke();
    }
    ctx.fillStyle = '#5a3423';
    ctx.fillRect(866, 596, 8, 44);
    ctx.fillRect(922, 596, 8, 44);
    ctx.fillStyle = '#7a4a12';
    ctx.beginPath(); ctx.roundRect(846, 566, 104, 34, 4); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE YARD', 898, 588);
    ctx.textAlign = 'left';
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
    // Side interest so the tower's left/right thirds aren't empty night
    // sky: a timber scaffold on the left, a small lamp-store on the right.
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(430, GROUND_Y); ctx.lineTo(430, 330);
    ctx.moveTo(520, GROUND_Y); ctx.lineTo(520, 330);
    ctx.moveTo(430, 330); ctx.lineTo(520, 330);
    ctx.moveTo(430, 470); ctx.lineTo(520, 470);
    ctx.moveTo(430, 330); ctx.lineTo(520, 470);
    ctx.moveTo(520, 330); ctx.lineTo(430, 470);
    ctx.stroke();
    ctx.fillStyle = 'rgba(107,68,35,0.85)';
    ctx.fillRect(420, 320, 110, 12);
    // Lamp-store: stone hut with a warm lit window.
    ctx.fillStyle = '#3a3f4d';
    ctx.fillRect(830, 560, 110, 80);
    ctx.fillStyle = '#5a3423';
    ctx.beginPath(); ctx.moveTo(820, 562); ctx.lineTo(885, 516); ctx.lineTo(950, 562); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(862, 586, 22, 26);
    ctx.fillStyle = 'rgba(255,210,74,0.25)';
    ctx.beginPath(); ctx.arc(873, 599, 34, 0, Math.PI * 2); ctx.fill();
    // The Signal Spire's beacon: a lamp glowing at the pole top, its light
    // sweeping slowly across the night sky.
    const bg = ctx.createRadialGradient(fx, top, 4, fx, top, 90);
    bg.addColorStop(0, 'rgba(255,210,74,0.9)');
    bg.addColorStop(1, 'rgba(255,210,74,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(fx, top, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(fx, top, 9, 0, Math.PI * 2); ctx.fill();
    const sweep = Math.sin(G.time * 0.7) * 0.5;
    ctx.fillStyle = 'rgba(255,210,74,0.10)';
    ctx.beginPath();
    ctx.moveTo(fx, top);
    ctx.lineTo(fx + Math.cos(-0.6 + sweep) * 420, top + Math.sin(-0.6 + sweep) * 420);
    ctx.lineTo(fx + Math.cos(-0.2 + sweep) * 420, top + Math.sin(-0.2 + sweep) * 420);
    ctx.closePath(); ctx.fill();
  }
}

function drawGround(ctx, theme, G) {
  if (G.level.id === 'gap' || G.level.id === 'truck' || G.level.id === 'gale') {
    const gorge = G.level.gorge || { left: 380, right: 900 };
    ctx.fillStyle = theme.ground;
    ctx.fillRect(-400, GROUND_Y, gorge.left + 400, 90);
    ctx.fillRect(gorge.right, GROUND_Y, 1680 - gorge.right, 90);
    ctx.fillStyle = theme.grass;
    ctx.fillRect(-400, GROUND_Y, gorge.left + 400, 12);
    ctx.fillRect(gorge.right, GROUND_Y, 1680 - gorge.right, 12);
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
    } else if (G.stressView) {
      // Stress View: flat stress colour only, no texture.
      ctx.fillStyle = stressColor(Math.max(beam.stress, 0.02));
      ctx.beginPath(); ctx.roundRect(-len / 2, -thick / 2, len, thick, 3); ctx.fill();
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

function drawTruck(ctx, G) {
  const truck = G.sim.truck;
  if (!truck) return;
  const b = truck.body;
  ctx.save();
  ctx.translate(b.position.x, b.position.y);
  ctx.rotate(b.angle);
  // Long flatbed + cab, in rust red so it reads apart from the amber cart.
  ctx.fillStyle = '#a83a2a';
  ctx.beginPath(); ctx.roundRect(-75, -20, 150, 40, 6); ctx.fill();
  ctx.fillStyle = '#5c1f16';
  ctx.fillRect(-75, -20, 150, 9);
  ctx.fillStyle = '#d8dceb';
  ctx.fillRect(38, -16, 26, 16);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('1,200 kg', -6, 8);
  ctx.textAlign = 'left';
  ctx.restore();
  for (const w of truck.wheels) {
    ctx.fillStyle = '#2c2c34'; ctx.beginPath(); ctx.arc(w.position.x, w.position.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b98a8'; ctx.beginPath(); ctx.arc(w.position.x, w.position.y, 8, 0, Math.PI * 2); ctx.fill();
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

function drawCatapultPreview(ctx, G) {
  const cat = G.sim.catapult;
  if (G.level.id !== 'catapult' || !cat || cat.released || !cat.arm || !cat.ball) return;
  // Same launch numbers as releaseCatapult in catapult.js: the ball leaves
  // the arm tip at (5.4k, -16.8k) px/tick, k = ball distance from the pivot
  // (235,549) / 158. Step the same arc forward and dot it, so the player
  // sees where the ball will go before releasing.
  const arm = cat.arm.body;
  const tip = { x: arm.position.x + Math.cos(arm.angle) * 152, y: arm.position.y + Math.sin(arm.angle) * 152 };
  const bp = cat.ball.body.position;
  const k = Math.hypot(bp.x - 235, bp.y - 549) / 158;
  let x = tip.x, y = tip.y, vx = 5.4 * k, vy = -16.8 * k;
  ctx.fillStyle = '#ffd24a';
  for (let i = 0; i < 160; i++) {
    vx *= 0.99; vy = vy * 0.99 + 0.28;
    x += vx; y += vy;
    if (y > GROUND_Y - 4) break;
    if (i % 4 === 0) {
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWinRibbon(ctx, G) {
  if (!G.won) return;
  const CW = ctx.canvas.width;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); // screen space
  ctx.fillStyle = 'rgba(20,26,44,0.92)';
  const text = G.winText || '★ LEVEL COMPLETE ★';
  ctx.font = 'bold 20px sans-serif';
  const tw = ctx.measureText(text).width;
  ctx.beginPath(); ctx.roundRect(CW - tw - 48, 14, tw + 32, 40, 8); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.fillText(text, CW - tw - 32, 41);
  ctx.restore();
}
