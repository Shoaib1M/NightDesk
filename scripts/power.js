// Measures StudyHabitat's CPU use in common situations (window open on different tabs, focus
// running, pet off, hidden in the tray, desktop pet). The window watcher is a separate PowerShell
// process and is not in these numbers: measure it with scripts/power-watcher.js.
//   node scripts/power.js [seconds per situation, default 20]
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const shots = path.join(root, 'shots');
fs.rmSync(path.join(shots, 'profile'), { recursive: true, force: true });
const secs = +process.argv[2] || 20;
const evalFile = path.join(shots, 'measure-power.run.js');
fs.mkdirSync(shots, { recursive: true });
fs.writeFileSync(evalFile, `window.__powerSecs = ${secs};\n` + fs.readFileSync(path.join(__dirname, 'measure-power.js'), 'utf8'));

const child = spawn(require('electron'), ['.'], { cwd: root, env: { ...process.env, NIGHTDESK_SHOTS: shots, NIGHTDESK_SHOW: '1', NIGHTDESK_EVAL: evalFile } });
let out = '';
child.stdout.on('data', (d) => { out += d; });
child.stderr.on('data', () => {});
child.on('exit', () => {
  const i = out.indexOf('EVAL ');
  if (i < 0) { console.log(out); process.exit(1); }
  const rows = JSON.parse(out.slice(i + 5));
  for (const r of rows) console.log(`${r.label.padEnd(26)} ${String(r.cpu).padStart(6)}% CPU   ${r.by.join(' | ')}`);
});
