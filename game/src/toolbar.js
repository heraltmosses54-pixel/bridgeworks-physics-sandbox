// BRIDGEWORKS — DOM toolbar and HUD. One job: the buttons, the budget,
// the goal card and the result banner. The canvas draws the world;
// this file draws the words around it.
import { PARTS } from './parts.js';
import { LEVELS } from './levels.js';
import { loadProgress, starsText } from './progress.js';

export class Toolbar {
  constructor(game) {
    this.game = game;
    this._buildLevelTabs();
    this._buildPartButtons();
    this._wireButtons();
  }

  _buildLevelTabs() {
    const tabs = document.getElementById('level-tabs');
    tabs.innerHTML = '';
    const progress = loadProgress();
    for (const l of LEVELS) {
      const b = document.createElement('button');
      b.className = 'level-tab';
      b.dataset.level = l.id;
      const stars = progress[l.id]?.stars || 0;
      b.textContent = stars ? `${l.name} ${starsText(stars)}` : l.name;
      b.title = progress[l.id]?.bestCost !== undefined
        ? `Best cost $${progress[l.id].bestCost}` : l.name;
      b.addEventListener('click', () => this.game.loadLevel(l.id));
      tabs.appendChild(b);
    }
  }

  _buildPartButtons() {
    const bar = document.getElementById('toolbar');
    bar.innerHTML = '';
    for (const p of PARTS) {
      const b = document.createElement('button');
      b.className = 'part-btn';
      b.dataset.part = p.id;
      b.innerHTML = `<span class="part-icon">${p.icon}</span>
        <span class="part-name">${p.name}</span>
        <span class="part-cost">${p.cost > 0 ? '$' + p.cost + p.unit : 'free'}</span>`;
      b.title = p.desc;
      b.addEventListener('click', () => this.game.selectPart(p.id));
      bar.appendChild(b);
    }
  }

  _wireButtons() {
    const g = this.game;
    document.getElementById('btn-test').addEventListener('click', () => g.toggleTest());
    document.getElementById('btn-speed').addEventListener('click', () => g.cycleSpeed());
    document.getElementById('btn-pause').addEventListener('click', () => g.togglePause());
    document.getElementById('btn-reset').addEventListener('click', () => g.resetLevel());
    document.getElementById('btn-undo').addEventListener('click', () => g.undo());
    document.getElementById('btn-sound').addEventListener('click', (e) => {
      g.sfx.enabled = !g.sfx.enabled;
      e.currentTarget.textContent = g.sfx.enabled ? '🔊 Sound' : '🔇 Muted';
    });
    document.getElementById('banner-btn').addEventListener('click', () => {
      document.getElementById('banner').classList.add('hidden');
      g.backToBuild();
    });
  }

  select(partId) {
    for (const b of document.querySelectorAll('.part-btn')) {
      b.classList.toggle('active', b.dataset.part === partId);
    }
    const p = PARTS.find((x) => x.id === partId);
    document.getElementById('hint').textContent = p ? p.desc : '';
  }

  setLevel(levelId) {
    for (const b of document.querySelectorAll('.level-tab')) {
      b.classList.toggle('active', b.dataset.level === levelId);
    }
  }

  update() {
    const g = this.game;
    const l = g.level;
    // Budget.
    const budgetEl = document.getElementById('budget');
    if (l.budget === Infinity) {
      budgetEl.textContent = 'Budget: ∞ free play';
    } else {
      budgetEl.textContent = `Budget: $${Math.max(0, Math.floor(g.budget))} / $${l.budget}`;
    }
    const bar = document.getElementById('budget-bar');
    if (l.budget === Infinity) bar.style.width = '100%';
    else bar.style.width = `${Math.max(0, (g.budget / l.budget) * 100)}%`;
    // Goal card.
    document.getElementById('goal-title').textContent = l.name;
    document.getElementById('goal-text').textContent = l.goal;
    document.getElementById('goal-progress').textContent = g.progressText();
    // Live MAX STRESS (Poly Bridge's signature readout): the worst beam
    // right now, as a share of its snap point, with where it is.
    const stressEl = document.getElementById('max-stress');
    const beams = g.physics.beams;
    if (beams.length) {
      let worst = beams[0];
      for (const b of beams) if (b.strain > worst.strain) worst = b;
      const snapAt = worst.material === 'steel' ? 0.7 : 1.0;
      const pct = Math.round((worst.strain / snapAt) * 100);
      const x = worst.body.position.x;
      const side = x < 520 ? 'left' : x > 780 ? 'right' : 'centre';
      stressEl.textContent = `MAX STRESS ${pct}% · worst: ${worst.material} beam, ${side}`;
      stressEl.style.color = pct < 45 ? '#06d6a0' : pct < 75 ? '#ffb703' : '#ef476f';
    } else {
      stressEl.textContent = 'MAX STRESS — no beams yet';
      stressEl.style.color = '#9db4c8';
    }
    // Secondary objective (bonus line) and Free Play discovery list.
    document.getElementById('goal-bonus').textContent = l.bonus || '';
    const tryEl = document.getElementById('goal-try');
    tryEl.innerHTML = '';
    if (l.tryList) {
      const found = g.discoveries || {};
      for (const t of l.tryList) {
        const li = document.createElement('li');
        li.textContent = `${found[t.key] ? '✓' : '○'} ${t.text}`;
        if (found[t.key]) li.className = 'done';
        tryEl.appendChild(li);
      }
    }
    // Failure feedback: name the part that broke, and what to try.
    document.getElementById('goal-alert').textContent = g.lastBreakText || '';
    // Test button label.
    const btn = document.getElementById('btn-test');
    btn.textContent = g.mode === 'test' ? '⏸ Stop test' : '▶ TEST';
    btn.classList.toggle('testing', g.mode === 'test');
    // Part affordability.
    for (const b of document.querySelectorAll('.part-btn')) {
      const p = PARTS.find((x) => x.id === b.dataset.part);
      b.classList.toggle('poor', p.cost > 0 && g.budget < p.cost && l.budget !== Infinity);
    }
  }

  // The result banner stays up until the player dismisses it (or
  // switches level) — a screenshot taken a moment late still shows
  // the win, with the result stats underneath it.
  showResult(won, text, stats) {
    const banner = document.getElementById('banner');
    banner.classList.remove('hidden', 'win', 'lose');
    banner.classList.add(won ? 'win' : 'lose');
    document.getElementById('banner-text').textContent = text;
    document.getElementById('banner-title').textContent = won ? '★ SUCCESS!' : '✖ FAILED';
    document.getElementById('banner-stats').textContent = stats || '';
  }

  hideResult() {
    document.getElementById('banner').classList.add('hidden');
  }
}
