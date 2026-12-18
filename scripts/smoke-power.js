// Battery use: nothing animates at 60 fps on its own, things slow down on battery, and the window
// watcher (the biggest drain before 1.1.1) still reports the window in front.
(async () => {
  const fails = [];
  let count = 0;
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const check = (name, ok, info) => { count++; if (!ok) fails.push(`${name} -> ${JSON.stringify(info)}`); };
  const metrics = async (cmd) => (await api.cf.metrics(cmd)).data;
  const running = () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity);

  settings.buddy = true; pet.desktop = false; pet.roam = false; stopWalk(); buddyTick();
  showView('clock');
  await metrics('show'); await metrics('ac');
  await wait(400);

  // ----- the pet bobs a few times a second, not with a never-ending CSS animation
  for (const st of ['idle', 'work', 'sleep', 'sad']) {
    $('#buddy').className = st;
    await wait(50);
    check(`no endless animation while ${st}`, running().length === 0, running().map((a) => a.animationName));
  }
  buddyTick();
  const seen = new Set();
  for (let i = 0; i < 14; i++) { seen.add($('#buddy-cv').style.transform); await wait(200); }
  check('the pet still bobs up and down', seen.has('translateY(3px)') && seen.has(''), [...seen]);

  // ----- walking moves in steps, never a long CSS glide
  pet.roam = true;
  pet.pos.x = 20; placeBuddy(true);
  walkTo(innerWidth - 200);
  check('a walk has no CSS transition', $('#buddy').style.transition === 'none', $('#buddy').style.transition);
  const x0 = pet.pos.x;
  await wait(700);
  check('and moves along a step at a time', pet.pos.x > x0 + 20 && buddy.walking, { x0, x: pet.pos.x });
  stopWalk();
  await wait(300);
  const xs = pet.pos.x;
  await wait(400);
  check('stopping a walk stops it', pet.pos.x === xs && !buddy.walking, { xs, x: pet.pos.x });
  pet.roam = false;

  // ----- plugged in or on battery
  check('plugged in to start with (tests pretend)', power.battery === false, power);
  await metrics('battery');
  await wait(300);
  check('unplugging is noticed', power.battery === true && document.body.classList.contains('battery'), power);
  pet.roam = true; buddy.chaseUntil = 0; pet.napUntil = 0;
  const t0 = Date.now(); buddy.nextAct = 0; roam(t0, 'idle');
  check('on battery the pet wanders less often', buddy.walking || buddy.nextAct - t0 >= 18000 || pet.napUntil > t0, buddy.nextAct - t0);
  stopWalk(); pet.roam = false;
  settings.batterySaver = false; emit('settings');
  check('the battery saver can be switched off', power.battery === false && !document.body.classList.contains('battery'), power);
  settings.batterySaver = true; emit('settings');
  check('and on again', power.battery === true, power);
  await metrics('ac');
  await wait(300);
  check('plugging back in is noticed', power.battery === false, power);

  await openSettings();
  check('Settings has the battery saver switch', /Battery saver when unplugged/.test($('#sheet').textContent), null);
  $('#modal').hidden = true;

  // ----- sound: the audio device is let go of when nothing plays
  audio();
  check('sound starts the audio engine', _ac.state === 'running', _ac.state);
  await wait(9000);
  check('it rests again after 8 s of quiet (the laptop can sleep)', _ac.state === 'suspended', _ac.state);

  // ----- the window watcher (focus blocks): fast to start, reports the window in front
  // Screen time keeps it running; restart it so it reports the window in front afresh.
  await api.focus.guard(false);
  await wait(500);
  let got = null;
  api.focus.onWindow((w) => { if (!got && !w.fake) got = w; });
  const on = await api.focus.guard(true);
  for (let i = 0; i < 40 && !got; i++) await wait(250);
  check('the window watcher starts', on && on.data === true, on);
  check('and reports which program is in front', got && typeof got.proc === 'string' && got.proc.length > 0, got);
  await metrics();
  await wait(3000);

  // ----- overall: idle in the window and hidden in the tray
  await wait(1500); await metrics(); await wait(8000);
  const vis = (await metrics()).reduce((a, m) => a + m.cpu, 0);
  check('idle with the window open: under 1% CPU', vis < 1, vis);
  await metrics('hide');
  await wait(1500); await metrics(); await wait(8000);
  const hid = (await metrics()).reduce((a, m) => a + m.cpu, 0);
  check('hidden in the tray: under 0.6% CPU', hid < 0.6, hid);
  await metrics('show');

  return JSON.stringify({ checks: count, failed: fails, cpu: { visible: +vis.toFixed(2), hidden: +hid.toFixed(2) } }, null, 1);
})();
