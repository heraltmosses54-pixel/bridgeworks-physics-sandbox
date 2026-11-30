// BRIDGEWORKS — levels.js: goals, budgets, scoring, themes, win rules.
import { THEMES } from './config.js';

export const LEVELS = [
  {
    id: 'gap', name: 'Cross the Gap', tab: '1 · Cross the Gap', theme: 'gorge',
    budget: 1000,
    goal: 'Span the 520 px gorge at Rust Creek and get the 500 kg ore cart across.',
    job: 'Job 1/12 — span the gorge before the ore cart rolls in.',
    hint: 'Build with wood — drag beams between the cliffs. Triangles hold, flat spans snap. Press ▶ TEST, then watch the stress colours: green is safe, red is about to snap.',
    gorge: { left: 380, right: 900 },
    win: 'cart',
    stars: [
      { id: 'finish', label: 'Finish the crossing' },
      { id: 'cheap', label: 'Finish for ≤ 90% of budget ($900)' },
      { id: 'cheaper', label: 'Finish for ≤ 75% of budget ($750)' },
    ],
  },
  {
    id: 'flag', name: 'Touch the Flag', tab: '2 · Touch the Flag', theme: 'tower',
    budget: 1200,
    goal: 'Build the Signal Spire to the flag 560 px up, then hold the 300 kg lamp-weight on top for 5 s.',
    job: 'Job 2/12 — raise the Spire, hold the lamp-weight till it burns steady.',
    hint: 'Wide base, cross-bracing, steel at the bottom. The weight drops when you press TEST.',
    win: 'hold',
    stars: [
      { id: 'finish', label: 'Hold the weight 5 s' },
      { id: 'cheap', label: 'Hold it for ≤ 90% of budget ($1,080)' },
      { id: 'cheaper', label: 'Hold it for ≤ 75% of budget ($900)' },
    ],
  },
  {
    id: 'castle', name: 'Knock It Down', tab: '3 · Knock It Down', theme: 'castle',
    budget: 0, // no build budget — demolish; goal card must never show "$0 / $0"
    goal: 'Demolish the Old Gristmill with 3 cannonballs. Destroy 70% to win. Red TNT barrels chain-react.',
    job: 'Job 3/12 — pull the Old Gristmill down, mind the powder store.',
    hint: 'Aim low at the base, or at the TNT. 3 balls — make them count.',
    win: 'destroy',
    stars: [
      { id: 'finish', label: 'Destroy 70% of the castle' },
      { id: 'spare', label: 'Win with a cannonball to spare' },
      { id: 'wipeout', label: 'Destroy 90%+ of the castle' },
    ],
  },
  {
    id: 'catapult', name: 'Launch It', tab: '4 · Launch It', theme: 'catapult',
    budget: 800,
    goal: 'Build a catapult arm from beams + rope + a ball on the Proving Field, then release it to fling the ball at the distant target.',
    job: 'Job 4/12 — prove the thrower: farthest ring wins.',
    hint: 'Long arm, ball in the cup, release at the right moment. Rings at 3 distances — farthest ring wins.',
    win: 'launch',
    stars: [
      { id: 'finish', label: 'Hit any ring' },
      { id: 'cheap', label: 'Hit the middle ring' },
      { id: 'cheaper', label: 'Hit the far ring' },
    ],
  },
  {
    id: 'free', name: 'Free Play', tab: '5 · Free Play', theme: 'freeplay',
    budget: null, // no budget at all
    goal: 'No budget, no goal — just play in the Yard. Fire burns wood, water makes steam, gunpowder chains.',
    job: 'No jobs today — the Yard is yours.',
    hint: 'Try the checklist: wood pile + fire · water on fire = steam · powder trail + spark = chain boom · bomb under a crate tower.',
    win: 'none',
    stars: [],
    checklist: [
      'Wood pile + fire — watch it burn',
      'Water on fire = steam',
      'Powder trail + spark = chain boom',
      'Bomb under a crate tower',
    ],
  },
  {
    id: 'truck', name: 'The Heavy Haul', tab: '6 · Heavy Haul', theme: 'gorge',
    budget: 1600,
    goal: 'Span the wider 680 px gorge at Rust Creek and get the 1,200 kg truck across.',
    job: 'Job 5/12 — the heavy haul: a wider gorge, a heavier truck.',
    hint: 'Steel earns its price here — triangulate deep and brace the middle.',
    gorge: { left: 340, right: 1020 },
    win: 'haul',
    stars: [
      { id: 'finish', label: 'Finish the haul' },
      { id: 'cheap', label: 'Finish for ≤ 90% of budget ($1,440)' },
      { id: 'cheaper', label: 'Finish for ≤ 75% of budget ($1,200)' },
    ],
  },
  {
    id: 'gale', name: 'Gale Gap', tab: '7 · Gale Gap', theme: 'gorge',
    budget: 1400,
    goal: 'Same 520 px gorge, new enemy: a steady 70% crosswind shoves every wood beam sideways while you test. Brace it and get the 500 kg ore cart across.',
    job: 'Job 6/12 — the wind howls through Rust Creek; brace the span or lose it.',
    hint: 'Wind only blows while you TEST — it shoves wood sideways, never steel. Deep triangles + steel bracing beat the gale.',
    gorge: { left: 380, right: 900 },
    wind: 0.7,
    win: 'cart',
    stars: [
      { id: 'finish', label: 'Finish the crossing' },
      { id: 'cheap', label: 'Finish for ≤ 90% of budget ($1,260)' },
      { id: 'cheaper', label: 'Finish for ≤ 75% of budget ($1,050)' },
    ],
  },
];

export function levelById(id) { return LEVELS.find((l) => l.id === id); }
export function themeOf(level) { return THEMES[level.theme]; }

// Star award: given a level id and a result object, return earned star ids.
export function starsFor(levelId, result) {
  if (levelId === 'gap' || levelId === 'flag' || levelId === 'truck' || levelId === 'gale') {
    const out = ['finish'];
    const budget = levelById(levelId).budget;
    if (result.spent <= budget * 0.9) out.push('cheap');
    if (result.spent <= budget * 0.75) out.push('cheaper');
    return out;
  }
  if (levelId === 'castle') {
    const out = ['finish'];
    if (result.ballsLeft > 0) out.push('spare');
    if (result.destroyed >= 0.9) out.push('wipeout');
    return out;
  }
  if (levelId === 'catapult') {
    const out = [];
    if (result.ring >= 1) out.push('finish');
    if (result.ring >= 2) out.push('cheap');
    if (result.ring >= 3) out.push('cheaper');
    return out;
  }
  return [];
}
