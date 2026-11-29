// BRIDGEWORKS — toolbar.js: the left parts toolbar (DOM).
import { PARTS } from './parts.js';
import { buildEnvSection } from './wind.js';

export function buildToolbar(G, onSelect) {
  const el = document.getElementById('toolbar');
  el.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'tb-title';
  title.textContent = 'PARTS';
  el.appendChild(title);
  for (const p of PARTS) {
    const b = document.createElement('button');
    b.className = 'part-btn';
    b.dataset.part = p.id;
    b.innerHTML = `<span class="part-name">${p.name}</span><span class="part-price">${p.price}</span><span class="part-desc">${p.desc}</span>`;
    b.addEventListener('click', () => { onSelect(p.id); });
    el.appendChild(b);
  }
  const tip = document.createElement('div');
  tip.className = 'tb-tip';
  tip.textContent = 'Drag on the canvas to place beams. Right-click / eraser deletes. Ctrl+Z undoes. Hold Shift for fine placement.';
  el.appendChild(tip);
  // Environment tools (wind / gravity / wrecking ball) — Free Play only,
  // shown and hidden by wind.js updateEnvUI on level load.
  el.appendChild(buildEnvSection(G, onSelect));
  refreshToolbar(G);
}

export function refreshToolbar(G) {
  document.querySelectorAll('.part-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.part === G.selectedPart);
  });
}
