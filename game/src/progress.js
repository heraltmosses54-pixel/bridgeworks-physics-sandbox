// BRIDGEWORKS — progress.js: stars + best costs saved on the device (localStorage).
const KEY = 'bridgeworks-progress-v3';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
function write(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage unavailable */ }
}

export function getProgress() { return read(); }

export function recordResult(levelId, starIds, spent) {
  const data = read();
  const cur = data[levelId] || { stars: [], best: null };
  const stars = Array.from(new Set([...(cur.stars || []), ...starIds]));
  const best = cur.best == null ? spent : Math.min(cur.best, spent);
  data[levelId] = { stars, best };
  write(data);
  return data[levelId];
}

export function starsOf(levelId) { return (read()[levelId] || {}).stars || []; }
export function bestOf(levelId) { return (read()[levelId] || {}).best ?? null; }
export function totalStars() {
  return Object.values(read()).reduce((n, v) => n + (v.stars || []).length, 0);
}
