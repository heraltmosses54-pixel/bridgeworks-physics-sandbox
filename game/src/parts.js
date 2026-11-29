// BRIDGEWORKS — parts.js: the part catalogue: prices, materials, behaviour flags.
import { PRICES, beamCost } from './config.js';

export const PARTS = [
  { id: 'wood',   name: 'Wood Beam',   price: '$30/100px', cost: PRICES.wood,   kind: 'beam',  material: 'wood',  desc: 'Light, burns. The workhorse.' },
  { id: 'steel',  name: 'Steel Beam',  price: '$80/100px', cost: PRICES.steel,  kind: 'beam',  material: 'steel', desc: 'Heavy, strong, fireproof.' },
  { id: 'rope',   name: 'Rope',        price: '$12/100px', cost: PRICES.rope,   kind: 'beam',  material: 'rope',  desc: 'Flexible — sags, never snaps stiff.' },
  { id: 'wheel',  name: 'Wheel',       price: '$50',       cost: PRICES.wheel,  kind: 'item',  material: 'wood',  desc: 'Rolls. Put it under something.' },
  { id: 'ball',   name: 'Ball',        price: '$20',       cost: PRICES.ball,   kind: 'item',  material: 'steel', desc: 'Heavy ball. Drops, rolls, flies.' },
  { id: 'crate',  name: 'Crate',       price: '$15',       cost: PRICES.crate,  kind: 'item',  material: 'wood',  desc: 'Light box. Stacks, burns.' },
  { id: 'bomb',   name: 'Bomb',        price: '$60',       cost: PRICES.bomb,   kind: 'item',  material: 'bomb',  desc: 'Explodes on hard impact.' },
  { id: 'water',  name: 'Water',       price: '$2/drop',   cost: PRICES.water,  kind: 'fluid', material: 'water', desc: 'Puts fire out. Makes steam.' },
  { id: 'fire',   name: 'Fire',        price: '$2/puff',   cost: PRICES.fire,   kind: 'fluid', material: 'fire',  desc: 'Sets wood alight.' },
  { id: 'powder', name: 'Gunpowder',   price: '$4/inch',   cost: PRICES.powder, kind: 'fluid', material: 'powder', desc: 'Burns fast, chains, booms.' },
];

export function partById(id) { return PARTS.find((p) => p.id === id); }
export function costFor(id, lenPx = 0) {
  const p = partById(id);
  if (!p) return 0;
  return p.kind === 'beam' ? beamCost(id, lenPx) : p.cost;
}

// Material properties used by physics.js.
export const MATERIALS = {
  wood:  { density: 0.0008, friction: 0.6, burn: true,  strength: 1.0, color: '#b07a3e' },
  steel: { density: 0.004,  friction: 0.4, burn: false, strength: 2.2, color: '#8b98a8' },
  rope:  { density: 0.0004, friction: 0.5, burn: true,  strength: 0.8, color: '#c9a86a' },
  stone: { density: 0.0028, friction: 0.7, burn: false, strength: 1.6, color: '#9a938a' },
  brick: { density: 0.0022, friction: 0.7, burn: false, strength: 1.2, color: '#a8543a' },
};
