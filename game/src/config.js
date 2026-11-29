// BRIDGEWORKS — shared constants. One clear job: every number the game
// tunes lives here so a balance change is one edit, not a hunt.
export const CFG = {
  W: 1280,
  H: 720,
  GROUND_Y: 620,
  GRID: 20,
  GRID_FINE: 5,
  // Matter runs in pixels; displayed kg = matter mass x KG_PER_MASS.
  KG_PER_MASS: 10,
  // Physics solver quality (higher = stiffer joints, slower).
  POSITION_ITERATIONS: 8,
  VELOCITY_ITERATIONS: 6,
  CONSTRAINT_ITERATIONS: 10,
  // Joint stiffness: 1.0 (rigid) makes Matter's solver DIVERGE on closed
  // truss loops — the structure tears itself apart. 0.7 holds a bridge
  // but not a tall tower (24+ loops). 0.5 converges everywhere, holds a
  // full Warren bridge AND a 6-level X-braced tower under the 300 kg
  // weight, and still sags visibly under load (World of Goo jiggle).
  JOINT_STIFFNESS: 0.5,
  // The solver leaves a ~0.3-0.5 residual on a big truss, so yields sit
  // above that noise floor; a real overload (cart, bomb) reads far higher.
  STRAIN_YIELD_WOOD: 0.35,
  STRAIN_YIELD_STEEL: 0.3,
  // Strain at which a joint snaps instantly.
  STRAIN_SNAP_WOOD: 1.0,
  STRAIN_SNAP_STEEL: 0.7,
  // Health drain per second at strain 1.0 above yield.
  HEALTH_DRAIN: 500,
  // Beam geometry.
  BEAM_MIN_LEN: 40,
  BEAM_MAX_LEN: 260,
  BEAM_WOOD_H: 16,
  BEAM_STEEL_H: 12,
  // Money.
  START_BUDGET_GAP: 1000,
  START_BUDGET_TOWER: 1200,
  // Colours.
  COL: {
    skyTop: '#7ec3ee',
    skyBottom: '#dceffb',
    sun: '#ffd94d',
    hillFar: '#9dbf8a',
    hillNear: '#7aa968',
    ground: '#8a6a4b',
    groundTop: '#5f9e4d',
    cliff: '#9c8a76',
    cliffDark: '#7d6c5b',
    wood: '#c98f4a',
    woodDark: '#a06a2c',
    woodLight: '#e0aa63',
    steel: '#7f96ad',
    steelDark: '#5a7089',
    steelLight: '#a9bdd1',
    rope: '#d8b56a',
    wheel: '#3c3c46',
    wheelHub: '#ffb703',
    crate: '#b07a3e',
    bomb: '#2b2b33',
    panel: '#22303e',
    panelEdge: '#3d5266',
    amber: '#ffb703',
    red: '#ef476f',
    green: '#06d6a0',
    ink: '#1d2733',
    paper: '#fdf6e3',
  },
  // Part costs (per unit, beams per 100 px).
  COST: {
    beamWood: 30,
    beamSteel: 80,
    rope: 12,
    wheel: 50,
    ball: 20,
    crate: 15,
    bomb: 60,
    water: 2,
    fire: 2,
    powder: 4,
    anchor: 0,
  },
};
