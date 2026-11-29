// BRIDGEWORKS screenshot helper (not part of the entry): renders one
// staged shot (?shot=...&seed=...) to a 1280x720 PNG with headless Chrome,
// then converts it to a JPEG under screenshots/.
// Usage: node screenshot.mjs cover 1   (shot name, seed)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const CHROME = '/home/hatch/workspace/hyperframes-test/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell';
const [shot, seed = '1', extra = ''] = process.argv.slice(2);
if (!shot) {
  console.error('usage: node screenshot.mjs <cover|goal|wreck|freeplay> [seed] [extra-query]');
  process.exit(1);
}
const url = `http://localhost:8080/?shot=${shot}&seed=${seed}${extra ? '&' + extra : ''}`;
const png = `/tmp/bw-${shot}.png`;
mkdirSync('/home/hatch/workspace/physics-sandbox/tmp', { recursive: true });
execFileSync(CHROME, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--window-size=1280,720', '--force-device-scale-factor=1',
  `--screenshot=${png}`, '--virtual-time-budget=9000', url,
], { stdio: 'inherit', env: { ...process.env, TMPDIR: '/home/hatch/workspace/physics-sandbox/tmp' } });
console.log('wrote', png, existsSync(png));
