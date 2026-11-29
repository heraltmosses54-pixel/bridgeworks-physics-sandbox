// BRIDGEWORKS — mouse + keyboard input. One job: turn pointer drags into
// placed parts, with a ghost preview, grid snap and erasing.
import { PART_BY_ID, dragCost, snap } from './parts.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.dragging = null; // {partId, x1, y1, x2, y2}
    this.painting = false;
    this.lastPaint = null;
    canvas.addEventListener('mousedown', (e) => this._down(e));
    canvas.addEventListener('mousemove', (e) => this._move(e));
    canvas.addEventListener('mouseup', (e) => this._up(e));
    canvas.addEventListener('mouseleave', () => { this.dragging = null; this.painting = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this._key(e));
  }

  _pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }

  _down(e) {
    const g = this.game;
    g.sfx.unlock();
    if (g.mode !== 'build') {
      // In test mode only the cannon aims/fires (castle level).
      if (g.level.id === 'castle' && g.mode === 'test') g.cannonFire(this._pos(e));
      return;
    }
    const p = this._pos(e);
    const part = PART_BY_ID[g.selectedPart];
    if (!part) return;
    if (g.selectedPart === 'eraser') {
      g.eraseAt(p.x, p.y);
      return;
    }
    if (part.drag && (part.id.startsWith('beam') || part.id === 'rope')) {
      this.dragging = { partId: part.id, x1: snap(p.x, e.shiftKey), y1: snap(p.y, e.shiftKey), x2: p.x, y2: p.y, fine: e.shiftKey };
    } else if (part.id === 'water' || part.id === 'fire' || part.id === 'powder') {
      this.painting = true;
      this.lastPaint = null;
      g.paintAt(part.id, p.x, p.y);
      this.lastPaint = p;
    } else {
      g.placeFree(part.id, snap(p.x, e.shiftKey), snap(p.y, e.shiftKey));
    }
  }

  _move(e) {
    const g = this.game;
    const p = this._pos(e);
    g.mouse = p;
    if (this.dragging) {
      this.dragging.x2 = snap(p.x, this.dragging.fine || e.shiftKey);
      this.dragging.y2 = snap(p.y, this.dragging.fine || e.shiftKey);
      g.ghost = this.dragging;
    } else if (this.painting) {
      if (!this.lastPaint || Math.hypot(p.x - this.lastPaint.x, p.y - this.lastPaint.y) > 12) {
        g.paintAt(g.selectedPart, p.x, p.y);
        this.lastPaint = p;
      }
    } else {
      g.ghost = null;
    }
    // Cannon aim follows the mouse in the castle level.
    if (g.level.id === 'castle') g.cannonAim = p;
  }

  _up(e) {
    const g = this.game;
    if (this.dragging) {
      const d = this.dragging;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (len >= 30) {
        const cost = dragCost(d.partId, len);
        if (d.partId === 'rope') g.placeRope(d.x1, d.y1, d.x2, d.y2, cost);
        else g.placeBeam(d.x1, d.y1, d.x2, d.y2, d.partId === 'beamSteel' ? 'steel' : 'wood', cost);
      }
      this.dragging = null;
      g.ghost = null;
    }
    this.painting = false;
  }

  _key(e) {
    const g = this.game;
    if (e.key === ' ') { e.preventDefault(); g.toggleTest(); }
    else if (e.key === 'r' || e.key === 'R') g.resetLevel();
    else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); g.undo(); }
    else if (e.key === 'Escape') g.backToBuild();
    else if (/^[1-9]$/.test(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      const ids = ['beamWood', 'beamSteel', 'rope', 'wheel', 'ball', 'crate', 'bomb', 'water', 'fire'];
      if (ids[idx]) g.selectPart(ids[idx]);
    }
  }
}
