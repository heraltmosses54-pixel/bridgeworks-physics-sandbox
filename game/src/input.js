// BRIDGEWORKS — input.js: placement, grid snap, erase, undo (mouse + keyboard).
import { GRID } from './config.js';
import { placeWreckingBall } from './wind.js';

export function attachInput(canvas, G) {
  let drag = null; // {x1,y1,x2,y2, kind}
  let erasing = false;

  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    const sx = (e.clientX - r.left) / r.width;
    const sy = (e.clientY - r.top) / r.height;
    // Inverse of the camera transform used in render.js.
    const cam = G.camera;
    const px = sx * 1280, py = sy * 720;
    const wx = (px - 640) / cam.zoom + cam.cx;
    const wy = (py - 360) / cam.zoom + cam.cy;
    return { x: wx, y: wy };
  }
  function snap(v, fine) { const g = fine ? 5 : GRID; return Math.round(v / g) * g; }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    if (G.frozen) return;
    const p = toWorld(e);
    if (e.button === 2) { erasing = true; G.eraseAt(p.x, p.y); return; }
    if (e.button !== 0) return;
    const part = G.selectedPart;
    if (!part) return;
    const fine = e.shiftKey;
    drag = { kind: part, x1: snap(p.x, fine), y1: snap(p.y, fine), x2: p.x, y2: p.y, fine };
    G.preview = drag;
    if (part === 'wheel' || part === 'ball' || part === 'crate' || part === 'bomb') {
      G.placeItem(part, snap(p.x, fine), snap(p.y, fine));
      drag = null; G.preview = null;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const p = toWorld(e);
    drag.x2 = snap(p.x, drag.fine); drag.y2 = snap(p.y, drag.fine);
    G.preview = drag;
    if (erasing) return;
  });

  canvas.addEventListener('mouseup', (e) => {
    if (erasing) { erasing = false; return; }
    if (!drag) return;
    const d = drag; drag = null; G.preview = null;
    if (d.kind === 'wood' || d.kind === 'steel' || d.kind === 'rope') {
      G.placeBeam(d.kind, d.x1, d.y1, d.x2, d.y2);
    } else if (d.kind === 'wreckball') {
      placeWreckingBall(G, d.x2, d.y2);
    } else if (d.kind === 'water') {
      for (let i = 0; i < 6; i++) G.placeWater(d.x1 + (d.x2 - d.x1) * (i / 5), d.y1 + (d.y2 - d.y1) * (i / 5));
    } else if (d.kind === 'fire') {
      G.placeFire(d.x2, d.y2);
    } else if (d.kind === 'powder') {
      const n = Math.max(2, Math.floor(Math.hypot(d.x2 - d.x1, d.y2 - d.y1) / 12));
      for (let i = 0; i <= n; i++) G.placePowder(d.x1 + (d.x2 - d.x1) * (i / n), d.y1 + (d.y2 - d.y1) * (i / n));
    }
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); G.undo(); }
    if (e.key === ' ' && !e.repeat) { e.preventDefault(); G.toggleTest(); }
    if (e.key === 'Escape') { G.selectedPart = null; G.refreshToolbar(); }
  });
}
