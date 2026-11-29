// BRIDGEWORKS — particles and powder reactions. One job: everything that
// flies, burns, splashes or explodes, and the rules that link them:
// fire burns wood, water kills fire and makes steam, powder chains explode.
import { mulberry32, range } from './random.js';

export class Particles {
  constructor() {
    this.list = []; // {x,y,vx,vy,life,maxLife,size,type,color}
    this.powder = []; // {x,y,lit, fuse} static dots on the ground/structures
    this.water = []; // {x,y,vx,vy,r} simulated droplets
    this.rng = mulberry32(1337);
    this.sawSteam = false; // Free Play discovery: water met fire
    this.powderBooms = 0; // Free Play discovery: powder dots blown up
  }

  dust(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x, y,
        vx: range(this.rng, -1.6, 1.6), vy: range(this.rng, -2.2, -0.2),
        life: 0, maxLife: range(this.rng, 0.5, 1.1),
        size: range(this.rng, 2, 5), type: 'dust', color: '#b8a88f',
      });
    }
  }

  sparks(x, y, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = range(this.rng, 2, 7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
        life: 0, maxLife: range(this.rng, 0.25, 0.6),
        size: range(this.rng, 1.5, 3), type: 'spark', color: '#ffcf3d',
      });
    }
  }

  smoke(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + range(this.rng, -6, 6), y,
        vx: range(this.rng, -0.3, 0.3), vy: range(this.rng, -0.9, -0.4),
        life: 0, maxLife: range(this.rng, 1.2, 2.2),
        size: range(this.rng, 5, 10), type: 'smoke', color: '#8b8b93',
      });
    }
  }

  flame(x, y, n = 3) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + range(this.rng, -7, 7), y: y + range(this.rng, -3, 3),
        vx: range(this.rng, -0.4, 0.4), vy: range(this.rng, -2.4, -1.2),
        life: 0, maxLife: range(this.rng, 0.3, 0.7),
        size: range(this.rng, 5, 11), type: 'flame', color: '#ff7b1c',
      });
    }
  }

  steam(x, y, n = 6) {
    this.sawSteam = true;
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + range(this.rng, -5, 5), y,
        vx: range(this.rng, -0.3, 0.3), vy: range(this.rng, -1.6, -0.8),
        life: 0, maxLife: range(this.rng, 0.7, 1.4),
        size: range(this.rng, 4, 8), type: 'steam', color: '#e8f4f8',
      });
    }
  }

  // Win confetti: bright paper squares bursting from a point.
  confetti(x, y) {
    const colors = ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#ff7b1c'];
    for (let i = 0; i < 90; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = range(this.rng, 2, 8);
      this.list.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4,
        life: 0, maxLife: range(this.rng, 1.2, 2.4),
        size: range(this.rng, 4, 8), type: 'confetti',
        color: colors[Math.floor(this.rng() * colors.length)],
        rot: this.rng() * Math.PI, vr: range(this.rng, -0.2, 0.2),
      });
    }
  }

  explosion(x, y) {
    this.sparks(x, y, 26);
    this.smoke(x, y, 10);
    this.flame(x, y, 12);
    this.dust(x, y, 14);
  }

  addWater(x, y) {
    this.water.push({ x, y, vx: range(this.rng, -0.5, 0.5), vy: 0, r: 5 });
  }

  addPowder(x, y) {
    this.powder.push({ x, y, lit: false, fuse: 0 });
  }

  // One tick: move particles, run reactions. Needs the physics world so
  // fire can find wood and water can find fire.
  update(dt, physics) {
    const step = dt / 1000;
    // Particles.
    for (const p of this.list) {
      p.life += step;
      p.x += p.vx;
      p.y += p.vy;
      if (p.type === 'flame') { p.vy -= 0.05; p.size *= 0.985; }
      if (p.type === 'smoke' || p.type === 'steam') { p.size *= 1.01; p.vy -= 0.01; }
      if (p.type === 'spark') p.vy += 0.12;
      if (p.type === 'dust') p.vy += 0.02;
      if (p.type === 'confetti') { p.vy += 0.08; p.vx *= 0.99; p.rot += p.vr; }
    }
    this.list = this.list.filter((p) => p.life < p.maxLife && p.size > 0.5);
    // Water droplets: fall, splash on the ground, douse flames.
    for (const w of this.water) {
      w.vy += 0.35;
      w.x += w.vx;
      w.y += w.vy;
      if (w.y > 616) { w.y = 616; w.vy *= -0.25; w.vx *= 0.7; }
    }
    this.water = this.water.filter((w) => Math.abs(w.vy) > 0.05 || w.y < 616);
    for (const w of this.water) {
      for (const p of this.list) {
        if (p.type === 'flame' && Math.hypot(p.x - w.x, p.y - w.y) < 16) {
          p.life = p.maxLife;
          this.steam(p.x, p.y, 2);
        }
      }
    }
    // Fire vs wood: flames touching a beam set it burning.
    if (physics) {
      for (const beam of physics.beams) {
        if (beam.material === 'steel') continue;
        if (beam.burning > 0) {
          beam.burning += step;
          const { x, y } = beam.body.position;
          if (this.rng() < 0.5) this.flame(x + range(this.rng, -beam.len / 2, beam.len / 2), y, 1);
          if (this.rng() < 0.2) this.smoke(x, y - 8, 1);
          // Spread to a touching beam.
          if (this.rng() < 0.02) {
            for (const other of physics.beams) {
              if (other !== beam && other.material !== 'steel' && other.burning === 0) {
                const d = Math.hypot(other.body.position.x - x, other.body.position.y - y);
                if (d < beam.len * 0.7) other.burning = 0.01;
              }
            }
          }
          continue;
        }
        for (const p of this.list) {
          if (p.type !== 'flame') continue;
          const dx = p.x - beam.body.position.x;
          const dy = p.y - beam.body.position.y;
          const along = Math.abs(dx * Math.cos(beam.body.angle) + dy * Math.sin(beam.body.angle));
          const across = Math.abs(-dx * Math.sin(beam.body.angle) + dy * Math.cos(beam.body.angle));
          if (along < beam.len / 2 + 4 && across < 14) {
            beam.burning = 0.01;
            break;
          }
        }
      }
      // Water douses burning beams.
      for (const beam of physics.beams) {
        if (beam.burning === 0) continue;
        for (const w of this.water) {
          if (Math.hypot(w.x - beam.body.position.x, w.y - beam.body.position.y) < beam.len / 2 + 10) {
            beam.burning = 0;
            this.steam(beam.body.position.x, beam.body.position.y, 4);
            break;
          }
        }
      }
      // Gunpowder: lit dots burn down their fuse, then explode and light
      // neighbours — the chain reaction.
      for (const dot of this.powder) {
        if (!dot.lit) {
          for (const p of this.list) {
            if (p.type === 'flame' && Math.hypot(p.x - dot.x, p.y - dot.y) < 14) {
              dot.lit = true;
              dot.fuse = 0.12;
              break;
            }
          }
          continue;
        }
        dot.fuse -= step;
        if (this.rng() < 0.6) this.sparks(dot.x, dot.y, 1);
        if (dot.fuse <= 0) {
          physics.explode(dot.x, dot.y, 90, 1.1);
          this.explosion(dot.x, dot.y);
          this.powderBooms++;
          dot.done = true;
          for (const other of this.powder) {
            if (!other.lit && !other.done && Math.hypot(other.x - dot.x, other.y - dot.y) < 34) {
              other.lit = true;
              other.fuse = 0.12;
            }
          }
        }
      }
      this.powder = this.powder.filter((d) => !d.done);
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = p.type === 'smoke' || p.type === 'steam' ? a * 0.45 : a;
      ctx.fillStyle = p.color;
      if (p.type === 'flame') {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + p.size * 0.2, p.size * 0.3, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'spark') {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.type === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Water droplets.
    ctx.fillStyle = '#3fa7e0';
    for (const w of this.water) {
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gunpowder dots.
    for (const d of this.powder) {
      ctx.fillStyle = d.lit ? '#ff5a1c' : '#3a3a42';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
