// BRIDGEWORKS — canvas renderer. One job: draw the world so a still
// frame reads at a glance: sky, terrain, materials with texture, stress
// colours on beams, and the force of impacts.
import { CFG } from './config.js';
import { constraintWorldPoints } from './physics.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 90, s: 1.1, v: 0.12 },
      { x: 520, y: 60, s: 0.8, v: 0.09 },
      { x: 900, y: 120, s: 1.3, v: 0.07 },
      { x: 1150, y: 70, s: 0.7, v: 0.11 },
    ];
    this.time = 0;
  }

  draw(game) {
    const ctx = this.ctx;
    const { physics, particles } = game;
    this.time += 1 / 60;
    // Per-level theme (A15): the level's palette overrides the default
    // colours, so each level reads as its own place.
    this.col = { ...CFG.COL, ...(game.level.theme || {}) };
    ctx.save();
    // Camera (A3/A14): an optional zoomed view centred on the action.
    // Everything drawn inside this save/restore is world space.
    if (game.camera) {
      const { cx, cy, zoom } = game.camera;
      ctx.translate(CFG.W / 2, CFG.H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
    }
    // Screen shake from impacts.
    if (physics.shake > 0.3) {
      ctx.translate(
        (Math.random() - 0.5) * physics.shake,
        (Math.random() - 0.5) * physics.shake,
      );
    }
    this._sky(ctx);
    this._hills(ctx);
    this._terrain(ctx, game);
    this._flag(ctx, game);
    this._cannon(ctx, game);
    this._ropes(ctx, physics);
    this._beams(ctx, physics);
    this._bodies(ctx, physics);
    particles.draw(ctx);
    this._cart(ctx, game);
    ctx.restore();
  }

  _sky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
    g.addColorStop(0, this.col.skyTop);
    g.addColorStop(0.75, this.col.skyBottom);
    g.addColorStop(1, this.col.skyHorizon || '#f6e8c8');
    ctx.fillStyle = g;
    // Oversized so a zoomed camera never sees past the sky.
    ctx.fillRect(-400, -400, CFG.W + 800, CFG.H + 800);
    // Sun (or moon on the night level).
    ctx.fillStyle = this.col.sun;
    ctx.beginPath();
    ctx.arc(1120, 92, 34, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(1120, 92, 48, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Stars on the night level.
    if (this.col.stars) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 42; i++) {
        const x = (i * 197 + 53) % 1280;
        const y = (i * 89 + 31) % 300;
        ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(this.time * 1.5 + i));
        ctx.beginPath();
        ctx.arc(x, y, i % 3 === 0 ? 2 : 1.2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Birds drift across the sky (A16).
    ctx.strokeStyle = 'rgba(29,39,51,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 430 + 100 + this.time * (9 + i * 3)) % 1400) - 60;
      const by = 120 + i * 55;
      const flap = Math.sin(this.time * 6 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
    // Clouds drift slowly.
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const c of this.clouds) {
      const x = ((c.x + this.time * c.v * 10) % (CFG.W + 220)) - 110;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 20 * c.s, 0, 0, TAU);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 16 * c.s, 0, 0, TAU);
      ctx.ellipse(x - 36 * c.s, c.y + 7, 32 * c.s, 15 * c.s, 0, 0, TAU);
      ctx.fill();
    }
  }

  _hills(ctx) {
    // Far hills.
    ctx.fillStyle = this.col.hillFar;
    ctx.beginPath();
    ctx.moveTo(-20, CFG.GROUND_Y);
    ctx.quadraticCurveTo(220, 470, 480, CFG.GROUND_Y);
    ctx.quadraticCurveTo(760, 500, 1020, CFG.GROUND_Y);
    ctx.quadraticCurveTo(1180, 540, 1300, CFG.GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Near hills.
    ctx.fillStyle = this.col.hillNear;
    ctx.beginPath();
    ctx.moveTo(-20, CFG.GROUND_Y);
    ctx.quadraticCurveTo(300, 540, 640, CFG.GROUND_Y);
    ctx.quadraticCurveTo(980, 560, 1300, CFG.GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Pine silhouettes on the hills.
    ctx.fillStyle = '#4e7d46';
    for (const [x, y, s] of [[60, 592, 1], [210, 600, 0.8], [700, 596, 0.9], [860, 602, 0.75], [1210, 594, 1]]) {
      this._pine(ctx, x, y, 26 * s);
    }
  }

  _pine(ctx, x, y, h) {
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - h * 0.42, y);
    ctx.lineTo(x + h * 0.42, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x - 2, y, 4, 6);
  }

  _terrain(ctx, game) {
    const level = game.level;
    ctx.fillStyle = this.col.ground;
    ctx.fillRect(-400, CFG.GROUND_Y, CFG.W + 800, CFG.H - CFG.GROUND_Y + 400);
    // Grass strip.
    ctx.fillStyle = this.col.groundTop;
    ctx.fillRect(-400, CFG.GROUND_Y, CFG.W + 800, 12);
    // Strata lines.
    ctx.strokeStyle = this.col.cliffDark;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    for (const y of [650, 678, 704]) {
      ctx.beginPath();
      ctx.moveTo(-20, y);
      for (let x = -20; x <= CFG.W + 20; x += 90) {
        ctx.lineTo(x, y + Math.sin(x * 0.05 + y) * 3);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Gorge: carve the gap for the bridge level.
    if (level.id === 'gap') {
      ctx.fillStyle = '#5d7d99';
      ctx.fillRect(380, CFG.GROUND_Y, 520, CFG.H - CFG.GROUND_Y + 400);
      // Water shimmer in the gorge.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (const y of [660, 690]) {
        ctx.beginPath();
        ctx.moveTo(400, y);
        ctx.lineTo(880, y);
        ctx.stroke();
      }
      // Cliff faces.
      ctx.fillStyle = this.col.cliff;
      ctx.fillRect(360, CFG.GROUND_Y, 20, CFG.H - CFG.GROUND_Y + 400);
      ctx.fillRect(900, CFG.GROUND_Y, 20, CFG.H - CFG.GROUND_Y + 400);
      ctx.fillStyle = this.col.cliffDark;
      ctx.fillRect(360, CFG.GROUND_Y, 20, 8);
      ctx.fillRect(900, CFG.GROUND_Y, 20, 8);
    }
    // Anchor bolts.
    for (const a of level.anchors || []) {
      ctx.fillStyle = '#3d5266';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3.5, 0, TAU);
      ctx.fill();
    }
  }

  _flag(ctx, game) {
    const flag = game.level.flag;
    if (!flag) return;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flag.x, CFG.GROUND_Y);
    ctx.lineTo(flag.x, flag.y);
    ctx.stroke();
    // Waving flag.
    const wave = Math.sin(this.time * 3) * 4;
    ctx.fillStyle = '#ef476f';
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y);
    ctx.quadraticCurveTo(flag.x + 22, flag.y + 4 + wave, flag.x + 44, flag.y + 8);
    ctx.lineTo(flag.x + 44, flag.y + 26);
    ctx.quadraticCurveTo(flag.x + 22, flag.y + 22 + wave, flag.x, flag.y + 26);
    ctx.closePath();
    ctx.fill();
    // "FLAG" label to the LEFT of the pole (A4): the 300 kg weight card
    // drops centred on the pole and used to cover the centred label.
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(29,39,51,0.85)';
    ctx.strokeText('FLAG — 560 px UP', flag.x - 50, flag.y + 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FLAG — 560 px UP', flag.x - 50, flag.y + 8);
    ctx.textAlign = 'center';
  }

  _cannon(ctx, game) {
    const c = game.level.cannon;
    if (!c) return;
    const aim = game.cannonAim || { x: c.x + 120, y: c.y - 60 };
    const ang = Math.atan2(aim.y - c.y, aim.x - c.x);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(ang);
    ctx.fillStyle = '#3c3c46';
    ctx.fillRect(0, -12, 64, 24);
    ctx.fillStyle = '#5a5a66';
    ctx.fillRect(52, -8, 18, 16);
    ctx.restore();
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(29,39,51,0.85)';
    ctx.strokeText(`SHOTS LEFT: ${game.shotsLeft}`, c.x + 10, c.y + 52);
    ctx.fillText(`SHOTS LEFT: ${game.shotsLeft}`, c.x + 10, c.y + 52);
    // Aim dotted line.
    if (game.mode === 'test' || game.aiming) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(aim.x, aim.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  _ropes(ctx, physics) {
    for (const rope of physics.ropes) {
      const c = rope.constraint;
      const { a, b } = constraintWorldPoints(c);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + Math.max(0, Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
      ctx.strokeStyle = this.col.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    }
  }

  // Stress colour: green -> amber -> red as strain rises to snap.
  _stressColor(strain, snapAt) {
    const t = Math.min(1, strain / snapAt);
    if (t < 0.45) return null;
    if (t < 0.75) return 'rgba(255,183,3,0.85)';
    return 'rgba(239,71,111,0.9)';
  }

  _beams(ctx, physics) {
    for (const beam of physics.beams) {
      const b = beam.body;
      const snapAt = beam.material === 'steel' ? CFG.STRAIN_SNAP_STEEL : CFG.STRAIN_SNAP_WOOD;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      const half = beam.len / 2;
      const h = beam.material === 'steel' ? CFG.BEAM_STEEL_H : CFG.BEAM_WOOD_H;
      // Body.
      ctx.fillStyle = beam.material === 'steel' ? this.col.steel : this.col.wood;
      ctx.strokeStyle = beam.material === 'steel' ? this.col.steelDark : this.col.woodDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-half, -h / 2, beam.len, h, 3);
      ctx.fill();
      ctx.stroke();
      // Texture: wood grain / steel rivets.
      if (beam.material === 'wood') {
        ctx.strokeStyle = this.col.woodDark;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(-half + 6, -h / 4);
        ctx.lineTo(half - 6, -h / 4);
        ctx.moveTo(-half + 6, h / 4);
        ctx.lineTo(half - 6, h / 4);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = this.col.steelLight;
        for (const rx of [-half + 10, 0, half - 10]) {
          ctx.beginPath();
          ctx.arc(rx, 0, 2.2, 0, TAU);
          ctx.fill();
        }
      }
      // Burning: charred black + flicker.
      if (beam.burning > 0) {
        ctx.fillStyle = `rgba(30,20,16,${Math.min(0.75, beam.burning)})`;
        ctx.beginPath();
        ctx.roundRect(-half, -h / 2, beam.len, h, 3);
        ctx.fill();
      }
      // Stress glow on the beam's edges.
      const sc = this._stressColor(beam.strain, snapAt);
      if (sc) {
        ctx.strokeStyle = sc;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-half, -h / 2, beam.len, h, 3);
        ctx.stroke();
      }
      ctx.restore();
      // Joint dots.
      for (const c of beam.joints) {
        const p = constraintWorldPoints(c).a;
        ctx.fillStyle = this._stressColor(beam.strain, snapAt) || '#3d5266';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, TAU);
        ctx.fill();
      }
    }
  }

  _bodies(ctx, physics) {
    for (const b of physics.bodies) {
      const plug = b.plug || {};
      const { x, y } = b.position;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(b.angle);
      if (plug.kind === 'wheel' || plug.kind === 'cartwheel') {
        ctx.fillStyle = this.col.wheel;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#22222a';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = this.col.wheelHub;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.fillStyle = this.col.wheelHub;
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, TAU);
        ctx.fill();
      } else if (plug.kind === 'ball') {
        ctx.fillStyle = '#ef476f';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#b62e4d';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0.4, 2.2);
        ctx.stroke();
      } else if (plug.kind === 'crate') {
        ctx.fillStyle = this.col.crate;
        ctx.fillRect(-19, -19, 38, 38);
        ctx.strokeStyle = '#7d5222';
        ctx.lineWidth = 2;
        ctx.strokeRect(-19, -19, 38, 38);
        ctx.beginPath();
        ctx.moveTo(-19, -19);
        ctx.lineTo(19, 19);
        ctx.moveTo(19, -19);
        ctx.lineTo(-19, 19);
        ctx.stroke();
      } else if (plug.kind === 'bomb') {
        ctx.fillStyle = this.col.bomb;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(8, -22, 14, -18);
        ctx.stroke();
        // Fuse spark.
        ctx.fillStyle = '#ffcf3d';
        ctx.beginPath();
        ctx.arc(14, -18, 3 + Math.sin(this.time * 20) * 1.5, 0, TAU);
        ctx.fill();
        // Fuse countdown.
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(Math.max(0, plug.fuse).toFixed(1), 0, 4);
      } else if (plug.kind === 'cannonball') {
        ctx.fillStyle = '#1d2733';
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.arc(-4, -4, 4, 0, TAU);
        ctx.fill();
      } else if (plug.kind === 'debris') {
        ctx.fillStyle = plug.material === 'steel' ? this.col.steelDark : this.col.woodDark;
        ctx.fillRect(-(plug.w || 20) / 2, -(plug.h || 12) / 2, plug.w || 40, plug.h || 12);
      } else if (plug.kind === 'brick') {
        ctx.fillStyle = '#b3502e';
        ctx.fillRect(-30, -12, 60, 24);
        ctx.strokeStyle = '#7e3419';
        ctx.lineWidth = 2;
        ctx.strokeRect(-30, -12, 60, 24);
        if (plug.cracked) {
          ctx.strokeStyle = '#5d2410';
          ctx.beginPath();
          ctx.moveTo(-10, -12);
          ctx.lineTo(0, 0);
          ctx.lineTo(8, 12);
          ctx.stroke();
        }
      } else if (plug.kind === 'stone') {
        ctx.fillStyle = '#8d99a6';
        ctx.fillRect(-30, -12, 60, 24);
        ctx.strokeStyle = '#5a6572';
        ctx.lineWidth = 2;
        ctx.strokeRect(-30, -12, 60, 24);
        ctx.fillStyle = '#6e7a88';
        ctx.fillRect(-18, -6, 10, 5);
        ctx.fillRect(6, 2, 12, 5);
        ctx.fillRect(-4, -10, 8, 4);
      } else if (plug.kind === 'woodblock') {
        ctx.fillStyle = '#d9a45b';
        ctx.fillRect(-30, -12, 60, 24);
        ctx.strokeStyle = '#a06a2c';
        ctx.lineWidth = 2;
        ctx.strokeRect(-30, -12, 60, 24);
        ctx.strokeStyle = '#a06a2c';
        ctx.beginPath();
        ctx.moveTo(-30, 0);
        ctx.lineTo(30, 0);
        ctx.stroke();
      } else if (plug.kind === 'tnt') {
        ctx.fillStyle = '#c1121f';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#7f0d18';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#7f0d18';
        ctx.font = 'bold 9px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TNT', 0, 3);
      } else if (plug.kind === 'weight') {
        ctx.fillStyle = '#3d5266';
        ctx.fillRect(-34, -26, 68, 52);
        ctx.strokeStyle = '#22303e';
        ctx.lineWidth = 3;
        ctx.strokeRect(-34, -26, 68, 52);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('300kg', 0, 5);
      }
      ctx.restore();
    }
  }

  _cart(ctx, game) {
    const cart = game.cart;
    if (!cart) return;
    const b = cart.body;
    const { x, y } = b.position;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.angle);
    // Cart body: little truck with a "500 kg" plate.
    ctx.fillStyle = '#118ab2';
    ctx.beginPath();
    ctx.roundRect(-48, -20, 96, 40, 6);
    ctx.fill();
    ctx.strokeStyle = '#0b5e7a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-48, -20, 30, 18);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('500kg', 8, 8);
    // Helmeted driver (A16): a little hard-hat head poking out of the cab.
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(-33, -26, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(-33, -27, 7.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-41, -28, 16, 3);
    ctx.restore();
  }
}
