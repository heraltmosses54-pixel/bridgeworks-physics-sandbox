// BRIDGEWORKS — the part catalogue. One job: what the player can build,
// what it costs, and how each part is placed. Physics lives in physics.js.
import { CFG } from './config.js';

export const PARTS = [
  { id: 'beamWood', name: 'Wood Beam', icon: '▬', cost: CFG.COST.beamWood, unit: '/100px', drag: true, desc: 'Cheap, flexible, burns. Drag end to end.' },
  { id: 'beamSteel', name: 'Steel Beam', icon: '▬', cost: CFG.COST.beamSteel, unit: '/100px', drag: true, desc: 'Strong and stiff, never burns. Drag end to end.' },
  { id: 'rope', name: 'Rope', icon: '〜', cost: CFG.COST.rope, unit: '/100px', drag: true, desc: 'Holds only when pulled. Drag end to end.' },
  { id: 'wheel', name: 'Wheel', icon: '◉', cost: CFG.COST.wheel, unit: '', drag: false, desc: 'Rolls. Click to drop one.' },
  { id: 'ball', name: 'Ball', icon: '●', cost: CFG.COST.ball, unit: '', drag: false, desc: 'Bounces. Click to drop one.' },
  { id: 'crate', name: 'Crate', icon: '▣', cost: CFG.COST.crate, unit: '', drag: false, desc: 'Heavy box. Click to drop one.' },
  { id: 'bomb', name: 'Bomb', icon: '💣', cost: CFG.COST.bomb, unit: '', drag: false, desc: '3 second fuse, then boom. Click to drop one.' },
  { id: 'water', name: 'Water', icon: '💧', cost: CFG.COST.water, unit: '/drop', drag: true, desc: 'Paint water. Puts fire out, makes steam.' },
  { id: 'fire', name: 'Fire', icon: '🔥', cost: CFG.COST.fire, unit: '/puff', drag: true, desc: 'Paint fire. Burns wood, lights powder.' },
  { id: 'powder', name: 'Gunpowder', icon: '✳', cost: CFG.COST.powder, unit: '/pinch', drag: true, desc: 'Paint a trail. Fire lights it — chain boom.' },
  { id: 'eraser', name: 'Eraser', icon: '⌫', cost: 0, unit: '', drag: false, desc: 'Click a part to remove it. Refunds half.' },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

// Cost of a dragged part of `len` px.
export function dragCost(partId, len) {
  const p = PART_BY_ID[partId];
  if (!p) return 0;
  if (partId === 'beamWood' || partId === 'beamSteel' || partId === 'rope') {
    return Math.ceil((len / 100) * p.cost);
  }
  return p.cost;
}

// Snap a point to the grid (fine grid while Shift is held).
export function snap(v, fine) {
  const g = fine ? CFG.GRID_FINE : CFG.GRID;
  return Math.round(v / g) * g;
}
