// BRIDGEWORKS — challenge levels. One job: each level's terrain, anchors,
// goal, budget and win/lose test. The game loop asks level.check(game).
import { CFG } from './config.js';

// Static terrain helper: [x, y, w, h, label]
export const LEVELS = [
  {
    id: 'gap',
    name: 'Cross the Gap',
    short: 'GAP',
    budget: CFG.START_BUDGET_GAP,
    goal: 'Bridge the 520 px gorge and get the 500 kg cart across. Beams glow as they strain — red means it is about to snap.',
    bonus: 'BONUS ★★★: finish for $750 or less (75% of budget).',
    // Sunset gorge: warm amber sky over the cliffs.
    theme: {
      skyTop: '#e8863c', skyBottom: '#fbd9a8', skyHorizon: '#fbeec8',
      sun: '#ffdf6b', hillFar: '#b59a6a', hillNear: '#8f7d4f',
      ground: '#7d5a3c', groundTop: '#a8b545',
      cliff: '#8a6f52', cliffDark: '#6b543d',
    },
    hint: 'Triangles are strong. Anchor beams to the cliff bolts.',
    // Terrain rects are CENTRED [cx, cy, w, h, label].
    terrain: [
      // Left cliff: spans x -200..380, top edge y=620.
      [90, 670, 580, 100, 'ground'],
      // Right cliff: spans x 900..1480, top edge y=620.
      [1190, 670, 580, 100, 'ground'],
    ],
    anchors: [
      { x: 380, y: 620 }, { x: 900, y: 620 },
      { x: 300, y: 620 }, { x: 240, y: 620 },
      { x: 980, y: 620 }, { x: 1040, y: 620 },
      { x: 380, y: 560 }, { x: 900, y: 560 },
    ],
    cart: { x: 140, y: 600 },
    testSeconds: 25,
    check(game) {
      const cart = game.cart;
      if (!cart) return null;
      const cx = cart.body.position.x;
      const cy = cart.body.position.y;
      if (cx > 1000 && cy < 640) {
        return { won: true, text: 'CART CROSSED! The bridge held 500 kg.' };
      }
      if (cy > 700) return { won: false, text: 'The cart fell into the gorge.' };
      return null;
    },
  },
  {
    id: 'tower',
    name: 'Touch the Flag',
    short: 'TOWER',
    budget: CFG.START_BUDGET_TOWER,
    goal: 'Build a tower up to the flag (560 px up), then hold the 300 kg weight on top for 5 seconds without collapse.',
    bonus: 'BONUS ★★★: hold the weight AND finish for $900 or less.',
    // Night build: deep blue sky, stars, pale moon.
    theme: {
      skyTop: '#141d33', skyBottom: '#3d5a80', skyHorizon: '#7d99b5',
      sun: '#e8eef7', hillFar: '#2c4636', hillNear: '#22382a',
      ground: '#4a3f35', groundTop: '#3d6b35',
      cliff: '#5a4f42', cliffDark: '#453c31', stars: true,
    },
    hint: 'Wide base, X-braces, steel at the bottom.',
    terrain: [[640, 670, 1680, 100, 'ground']],
    anchors: [
      { x: 560, y: 620 }, { x: 640, y: 620 }, { x: 720, y: 620 },
    ],
    flag: { x: 640, y: 60 },
    weight: { kg: 300, dropAt: 0 },
    testSeconds: 30,
    check(game) {
      if (!game.weightDropped) {
        // Phase 1: has any beam reached the flag?
        const top = game.highestBeamTopY();
        if (top !== null && top < 110) {
          game.dropWeight();
          return { phase: 'weight', text: 'Flag reached! Weight incoming — hold it 5 s.' };
        }
        return null;
      }
      if (game.weightHold >= 5) {
        return { won: true, text: 'HELD 5 SECONDS! The tower stands.' };
      }
      const w = game.weightBody;
      if (w && w.position.y > 640) {
        return { won: false, text: 'The weight crashed through the tower.' };
      }
      return null;
    },
  },
  {
    id: 'castle',
    name: 'Knock It Down',
    short: 'CASTLE',
    budget: 0,
    goal: 'Demolish the castle with 3 cannonballs. Destroy 70% of it to win. Stone is heavy, wood is light — and the red TNT barrels chain-react. Click the sky to aim, click again to fire.',
    bonus: 'BONUS ★★: win with a ball to spare · ★★★: destroy 90%+.',
    // Desert dusk: burnt-orange sky, sandy ground.
    theme: {
      skyTop: '#d96f3c', skyBottom: '#f7d9a8', skyHorizon: '#fbeec8',
      sun: '#ffb703', hillFar: '#c98f5a', hillNear: '#a9763f',
      ground: '#a87c4a', groundTop: '#c2a55a',
      cliff: '#9c7a52', cliffDark: '#7d6240',
    },
    hint: 'Aim at the base — a castle falls from its feet.',
    terrain: [[640, 670, 1680, 100, 'ground']],
    anchors: [],
    cannon: { x: 130, y: 580 },
    shots: 3,
    testSeconds: 40,
    check(game) {
      if (game.shotsLeft > 0 || game.settleTimer < 2) return null;
      const pct = game.destroyedPct();
      if (pct >= 70) return { won: true, text: `CASTLE DOWN! ${pct}% destroyed.` };
      return { won: false, text: `Only ${pct}% destroyed — the castle stands.` };
    },
  },
  {
    id: 'free',
    name: 'Free Play',
    short: 'FREE',
    budget: Infinity,
    goal: 'No budget, no goal — just play. Fire burns wood, water kills fire and makes steam, gunpowder chains explode. Break things.',
    bonus: 'TRY THIS — tick them all off:',
    // Green meadow: bright grass, fresh sky.
    theme: {
      skyTop: '#5fb8ee', skyBottom: '#d8f3d0', skyHorizon: '#f6e8c8',
      sun: '#ffd94d', hillFar: '#8cc47e', hillNear: '#6aa968',
      ground: '#8a6a4b', groundTop: '#58a34b',
      cliff: '#9c8a76', cliffDark: '#7d6c5b',
    },
    tryList: [
      { key: 'burn', text: 'Wood pile + fire — watch it burn' },
      { key: 'steam', text: 'Water on fire = steam' },
      { key: 'chain', text: 'Powder trail + spark = chain boom' },
      { key: 'bomb', text: 'Bomb under a crate tower' },
    ],
    hint: 'Try: wood pile + fire + a powder trail.',
    terrain: [[640, 670, 1680, 100, 'ground']],
    anchors: [{ x: 200, y: 620 }, { x: 1080, y: 620 }],
    testSeconds: Infinity,
    check() { return null; },
  },
];

export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
