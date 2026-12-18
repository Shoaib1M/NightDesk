// Battery check: CPU and idle wake-ups of every StudyHabitat process in common situations.
//   node scripts/power.js        (runs this in the app and prints a table)
// Not part of npm test: it takes a few minutes and the numbers depend on the machine.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const m = async (cmd) => (await api.cf.metrics(cmd)).data;
  const secs = +(window.__powerSecs || 20);
  const sample = async (label, setup) => {
    await setup(); await wait(3000); await m(); await wait(secs * 1000);
    const got = await m();
    const sum = (k) => Math.round(got.reduce((a, x) => a + x[k], 0) * 10) / 10;
    return { label, cpu: sum('cpu'), wakeups: sum('wakeups'), by: got.filter((x) => x.cpu > 0.05 || x.wakeups > 2).map((x) => `${x.type}: ${x.cpu.toFixed(2)}% ${x.wakeups}/s`) };
  };
  const out = [];
  window.__fakeWindowsOnly = false;
  settings.buddy = true; pet.desktop = false; buddyTick();
  out.push(await sample('clock tab, visible', async () => { await m('show'); showView('clock'); }));
  out.push(await sample('screen tab, visible', async () => { showView('screen'); }));
  out.push(await sample('focus running, visible', async () => { showView('focus'); if (!pomo.running) pomoToggle(); }));
  if (pomo.running) pomoToggle();
  out.push(await sample('clock, pet switched off', async () => { settings.buddy = false; buddyTick(); showView('clock'); }));
  settings.buddy = true; buddyTick();
  out.push(await sample('hidden in the tray', async () => { await m('hide'); }));
  out.push(await sample('hidden, desktop pet on', async () => { pet.desktop = true; pet.roam = false; buddyTick(); }));
  pet.desktop = false; buddyTick();
  return JSON.stringify(out, null, 1);
})();
