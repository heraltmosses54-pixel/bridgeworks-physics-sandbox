// BRIDGEWORKS — saved progress. One job: three-star scores and best
// results per level, kept on the device in localStorage. Stars follow
// the genre's standard (Bad Piggies / web bridge clones): 1★ for the
// finish, 2★ and 3★ for doing it cheaply — or, on the castle, with
// balls to spare and near-total destruction. Nothing here touches the
// physics; it only reads the result the game already produced.
const KEY = 'bridgeworks-progress-v1';

export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}

function saveProgress(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    // Private mode / no storage: progress just doesn't persist.
  }
}

// Stars earned for one finished level. `res` is the result record the
// game hands over: { spent, budget, beams, time, destroyed, ballsLeft }.
export function starsFor(levelId, res) {
  if (levelId === 'castle') {
    let stars = 1;
    if ((res.ballsLeft ?? 0) >= 1) stars = 2;
    if ((res.destroyed ?? 0) >= 90) stars = 3;
    return stars;
  }
  if (levelId === 'free') return 0;
  const budget = res.budget || 1;
  const ratio = (res.spent ?? budget) / budget;
  if (ratio <= 0.75) return 3;
  if (ratio <= 0.9) return 2;
  return 1;
}

// Record a win. Returns { stars, best, isNewBest } — and, in shot mode,
// computes the stars without writing anything, so screenshots stay
// deterministic and never pollute a player's saves.
export function recordWin(levelId, res, { save = true } = {}) {
  const stars = starsFor(levelId, res);
  const p = loadProgress();
  const prev = p[levelId] || { stars: 0 };
  const best = { ...prev };
  let isNewBest = false;
  if (stars > (prev.stars || 0)) { best.stars = stars; isNewBest = true; }
  if (res.spent !== undefined && (prev.bestCost === undefined || res.spent < prev.bestCost)) {
    best.bestCost = res.spent; isNewBest = true;
  }
  if (res.time !== undefined && (prev.bestTime === undefined || res.time < prev.bestTime)) {
    best.bestTime = Math.round(res.time * 10) / 10; isNewBest = true;
  }
  if (res.destroyed !== undefined && (prev.bestDestroyed === undefined || res.destroyed > prev.bestDestroyed)) {
    best.bestDestroyed = res.destroyed; isNewBest = true;
  }
  if (save) {
    p[levelId] = best;
    saveProgress(p);
  } else if (!prev.stars && stars) {
    best.stars = stars;
  }
  return { stars, best, isNewBest };
}

export function starsText(n) {
  return '★'.repeat(n || 0) + '☆'.repeat(Math.max(0, 3 - (n || 0)));
}
