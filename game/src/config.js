// BRIDGEWORKS — config.js: constants, canvas size, prices, themes.
export const W = 1280;
export const H = 720;
export const GROUND_Y = 640;
export const GRID = 20;
export const TICK = 1000 / 60;

export const PRICES = {
  wood: 30, steel: 80, rope: 12, wheel: 50, ball: 20, crate: 15,
  bomb: 60, water: 2, fire: 2, powder: 4,
};

// Price is per 100 px of beam/rope, per item otherwise.
export function beamCost(kind, lenPx) {
  return Math.max(1, Math.round((PRICES[kind] * lenPx) / 100));
}

export const THEMES = {
  gorge:    { sky: ['#ff9a3d', '#7a2e4d', '#1c2340'], sun: '#ffd27a', sunX: 1040, sunY: 150, hills: ['#5a2f4d', '#3a2140'], ground: '#4a2c1e', grass: '#7a8c3f', label: 'Sunset gorge' },
  tower:    { sky: ['#0b1030', '#16224d', '#0a0e22'], sun: '#f4ead0', sunX: 1080, sunY: 110, hills: ['#1c2a4a', '#121c36'], ground: '#2c2f45', grass: '#3f5a3a', label: 'Night tower', night: true },
  castle:   { sky: ['#f7b733', '#e07b39', '#5c2e2e'], sun: '#fff3c4', sunX: 200, sunY: 130, hills: ['#8a4b2d', '#5f3325'], ground: '#5a3d28', grass: '#8a7a3a', label: 'Golden hour' },
  catapult: { sky: ['#c96f3f', '#7a4a6b', '#2c2140'], sun: '#ffe9a8', sunX: 1050, sunY: 170, hills: ['#6b3a4d', '#472a3d'], ground: '#4d3a28', grass: '#6a7a3f', label: 'Dusk field' },
  freeplay: { sky: ['#7ec850', '#3f9e4d', '#1e5c2e'], sun: '#fff7ae', sunX: 180, sunY: 120, hills: ['#3a7a3a', '#2a5c30'], ground: '#4d3a22', grass: '#5da24a', label: 'Green field' },
};

export const STRESS = { green: 0.45, amber: 0.75, red: 1.0 };
