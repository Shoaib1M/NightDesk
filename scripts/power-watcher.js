// Compares the CPU use of the old (PowerShell loop) and new (C# loop) window watchers.
//   node scripts/power-watcher.js [seconds, default 60]
const { spawn, execFileSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const secs = +process.argv[2] || 60;
const src = fs.readFileSync(path.join(__dirname, '..', 'focus-tools.js'), 'utf8');
const NEW = eval('(parentPid) => ' + src.match(/const WATCH = \(parentPid\) => (`[\s\S]*?`);/)[1]);
let OLD = null;
try {
  const old = execSync('git show v1.1.0:focus-tools.js', { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  OLD = eval(old.match(/const WATCH = (`[\s\S]*?`);/)[1]);
} catch { /* no git history here */ }

const cpuOf = (pid) => +execFileSync('powershell.exe', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).CPU`], { encoding: 'utf8' }).trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function measure(label, script) {
  const file = path.join(require('os').tmpdir(), `watcher-${label}.ps1`);
  fs.writeFileSync(file, '\ufeff' + script);
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true });

  let lines = 0;
  p.stdout.on('data', (d) => { lines += String(d).split('\n').length - 1; });
  await wait(10000); // let it start (PowerShell + compiling the C#)
  const c0 = cpuOf(p.pid);
  await wait(secs * 1000);
  const c1 = cpuOf(p.pid);
  p.kill();
  console.log(`${label.padEnd(4)} ${((c1 - c0) / secs * 100).toFixed(3)}% of one core (${(c1 - c0).toFixed(2)} CPU-s in ${secs} s), ${lines} window changes reported`);
}

(async () => {
  if (OLD) await measure('old', OLD);
  await measure('new', NEW(process.pid));
})();
