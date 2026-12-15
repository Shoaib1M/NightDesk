'use strict';
// Flip clock, focus (pomodoro) timer, countdown timer, stopwatch and alarms.

// ---------- flip clock
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const flipH = $('#flip-h'), flipM = $('#flip-m');
for (const f of [flipH, flipM]) {
  f.innerHTML = ['half top', 'half bottom', 'half top flap', 'half bottom flap']
    .map((cls) => `<div class="${cls}"><span></span><i class="shade"></i></div>`).join('');
  f._s = $$('span', f);
}

// Fonts place digits below the middle of their line box. Measure the real digit shapes and lift
// them by the difference, so the flip divider cuts every number exactly in half on any font.
function centerFlipDigits() {
  const ref = flipH._s[0];
  if (!ref || !ref.offsetHeight) return;
  const cs = getComputedStyle(ref), size = parseFloat(cs.fontSize);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const g = ctx.measureText('0123456789');
  if (!g.fontBoundingBoxAscent) return;
  const fa = g.fontBoundingBoxAscent, fd = g.fontBoundingBoxDescent;
  const baseline = (size - (fa + fd)) / 2 + fa;                 // baseline inside a line-height: 1 box
  const digitMid = baseline - (g.actualBoundingBoxAscent - g.actualBoundingBoxDescent) / 2;
  const lift = Math.max(0, (digitMid - size / 2) * 2);         // padding-bottom shifts content by half
  for (const f of [flipH, flipM]) f.style.setProperty('--flip-lift', lift + 'px');
}
addEventListener('resize', () => requestAnimationFrame(centerFlipDigits));
on('view', (v) => { if (v === 'clock') requestAnimationFrame(centerFlipDigits); });
document.fonts && document.fonts.ready.then(centerFlipDigits);

// The soft clack of a card landing.
function flipClick(at) {
  const ac = audio(), t = ac.currentTime + at;
  const buf = ac.createBuffer(1, ac.sampleRate * 0.04, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.12));
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8; g.gain.value = 0.25;
  src.connect(f).connect(g).connect(ac.destination); src.start(t);
}

function setFlip(el, v) {
  if (el.dataset.v === v) return;
  const [top, bottom, flapTop, flapBottom] = el._s;
  const old = el.dataset.v;
  el.dataset.v = v;
  if (old == null || !$('#v-clock').classList.contains('on')) { el._s.forEach((s) => { s.textContent = v; }); return; }
  clearTimeout(el._t);
  bottom.textContent = old; flapTop.textContent = old; top.textContent = v; flapBottom.textContent = v;
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  if (settings.flipSound) { flipClick(0); flipClick(0.3); }
  el._t = setTimeout(() => { bottom.textContent = v; flapTop.textContent = v; el.classList.remove('go'); }, 850);
}

function tickClock() {
  const d = new Date();
  setFlip(flipH, pad(settings.h24 ? d.getHours() : d.getHours() % 12 || 12));
  setFlip(flipM, pad(d.getMinutes()));
  $('#c-date').textContent = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  $('#c-day').textContent = DAYS[d.getDay()];
  $('#c-ampm').textContent = settings.h24 ? '' : d.getHours() >= 12 ? 'PM' : 'AM';
  $('#c-sec').textContent = settings.seconds ? pad(d.getSeconds()) : '';
}

// ---------- focus timer
const pomo = { mode: 'focus', running: false, endAt: 0, dur: settings.focusMin * 60000, left: settings.focusMin * 60000, round: 1 };
const longBreakNext = () => settings.longEvery > 0 && pomo.round % settings.longEvery === 0;
const breakMs = () => (longBreakNext() ? settings.longMin : settings.breakMin) * 60000;

function pomoLogFocus() {
  if (pomo.mode !== 'focus') return;
  // Time spent on distractions during this block (distraction guard) is not counted as study.
  let away = 0;
  if (typeof guard !== 'undefined') { guardFlush(); away = guard.blockMs; guard.blockMs = 0; }
  logStudy(Math.floor((pomo.dur - Math.max(0, pomo.left) - away) / 60000), $('#p-subj').value);
}
function pomoSet(mode) {
  pomo.mode = mode;
  pomo.dur = mode === 'focus' ? settings.focusMin * 60000 : breakMs();
  pomo.left = pomo.dur;
  pomo.running = false;
}
function pomoToggle() {
  if (pomo.running) { pomo.left = pomo.endAt - Date.now(); pomo.running = false; }
  else {
    pomo.endAt = Date.now() + pomo.left; pomo.running = true;
    if (pomo.mode === 'focus' && pomo.left === pomo.dur) emit('pomo', 'start');
  }
  renderPomo();
  savePomo(true);
}
function pomoAdvance(finished) {
  const wasFocus = pomo.mode === 'focus';
  if (wasFocus) { if (finished) pomo.left = 0; pomoLogFocus(); }
  if (wasFocus) pomoSet('break'); else { pomo.round++; pomoSet('focus'); }
  if (finished) {
    chime();
    const task = $('#p-task').value.trim();
    if (wasFocus) notify('Focus block done', `${task ? task + '. ' : ''}Take a ${fmtDur(pomo.dur / 60000)} break.`);
    else notify('Break is over', `Round ${pomo.round} starts now.`);
    emit('pomo', wasFocus ? 'focus-done' : 'break-done');
    if (settings.autoStart) { pomo.endAt = Date.now() + pomo.left; pomo.running = true; }
  }
  renderPomo();
  savePomo(true);
}
function pomoReset() { pomoLogFocus(); pomoSet(pomo.mode); renderPomo(); savePomo(true); }

// The block in progress is saved every few seconds, so after a shutdown, crash or restart it comes
// back paused where it was, with the minutes still counted.
let pomoSavedAt = 0;
function savePomo(force) {
  const now = Date.now();
  if (!force && now - pomoSavedAt < 5000) return;
  pomoSavedAt = now;
  const left = Math.max(0, pomo.running ? pomo.endAt - now : pomo.left);
  store.set('pomoState', { mode: pomo.mode, dur: pomo.dur, left, round: pomo.round, task: $('#p-task').value });
}
function restorePomo() {
  const s = store.get('pomoState', {});
  if (!['focus', 'break'].includes(s.mode) || !(s.dur > 0) || !(s.left >= 0) || s.left > s.dur) return;
  Object.assign(pomo, { mode: s.mode, dur: s.dur, left: s.left, round: Math.max(1, s.round | 0), running: false });
  if (typeof s.task === 'string') $('#p-task').value = s.task.slice(0, 80);
}
addEventListener('beforeunload', () => savePomo(true));
$('#p-task').addEventListener('change', () => savePomo(true));

function tickPomo() {
  if (!pomo.running) return;
  pomo.left = pomo.endAt - Date.now();
  if (pomo.left <= 0) pomoAdvance(true); else { renderPomo(); savePomo(); }
}

function renderPomo() {
  const focus = pomo.mode === 'focus';
  $('#pomo').dataset.mode = pomo.mode;
  $('#p-focus').textContent = fmtMs(focus ? pomo.left : settings.focusMin * 60000);
  $('#p-break').textContent = fmtMs(focus ? breakMs() : pomo.left);
  $('#p-break-title').textContent = (focus ? longBreakNext() : pomo.dur === settings.longMin * 60000 && settings.longMin !== settings.breakMin) ? 'LONG BREAK' : 'BREAK';
  const frac = 1 - Math.max(0, pomo.left) / pomo.dur;
  $$('#pomo .prog').forEach((c) => { c.style.strokeDashoffset = 565.49 * (1 - frac); });
  $('#p-go').textContent = pomo.running ? 'Pause' : pomo.left < pomo.dur ? 'Resume' : 'Start';
  const st = studyStats();
  const away = typeof distractedToday === 'function' ? distractedToday() : [];
  const awayMs = away.reduce((a, [, ms]) => a + ms, 0);
  $('#p-info').textContent = `Round ${pomo.round} · ${fmtDur(st.today)} studied today · ${st.streak} day streak` + (awayMs >= 60000 ? ` · ${fmtDur(Math.round(awayMs / 60000))} distracted (${away[0][0]})` : '');
  document.title = pomo.running ? `${fmtMs(pomo.left)} ${focus ? 'Focus' : 'Break'} · StudyHabitat` : 'StudyHabitat';
}

function fillSubjects() {
  const sel = $('#p-subj'), cur = sel.value || store.get('subj', '');
  sel.replaceChildren(h('option', { value: '' }, 'No subject'), ...study.subjects.map((s) => h('option', { value: s.id }, s.name)));
  sel.value = study.subjects.some((s) => s.id === cur) ? cur : '';
}
$('#p-subj').addEventListener('change', () => store.set('subj', $('#p-subj').value));
$('#p-go').addEventListener('click', pomoToggle);
$('#p-skip').addEventListener('click', () => pomoAdvance(false));
$('#p-reset').addEventListener('click', pomoReset);
on('subjects', fillSubjects);
on('settings', () => { if (!pomo.running && pomo.left === pomo.dur) pomoSet(pomo.mode); renderPomo(); });
on('view', (v) => { if (v === 'focus') renderPomo(); });

// ---------- countdown timer
// Set with iPhone-style hours / minutes / seconds wheels (up to 23 h 59 min 59 s) or a preset.
// While it is set but not started the wheels show; once started, the big countdown does.
const tm = { total: store.get('timerLen', 25 * 60000), left: 0, running: false, endAt: 0, done: false };
tm.left = tm.total;
const TIMER_MAX = (23 * 3600 + 59 * 60 + 59) * 1000;
const TIMER_PRESETS = [[1, '1 min'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [25, '25 min'], [45, '45 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h']];
let timerWheels = null;
const timerIdle = () => !tm.started; // set, not yet started (or reset)
function renderTimer() {
  const idle = timerIdle();
  $('#t-pick').hidden = !idle;
  $('#t-run').hidden = idle;
  $('#t-time').textContent = fmtMs(tm.left);
  $('#t-bar').style.width = (tm.total ? (1 - Math.max(0, tm.left) / tm.total) * 100 : 0) + '%';
  $('#t-go').textContent = tm.running ? 'Pause' : tm.started && !tm.done ? 'Resume' : 'Start';
  $('#t-go').disabled = idle && !tm.total;
  $('#t-reset').textContent = idle ? 'Clear' : 'Reset';
  $$('#t-chips .chip-btn').forEach((b) => b.classList.toggle('on', idle && +b.dataset.ms === tm.total));
  if (idle) {
    const end = new Date(Date.now() + tm.total);
    $('#t-ends').textContent = tm.total ? `Ends at ${fmtTime(end)}${ymd(end) !== ymd(new Date()) ? ' tomorrow' : ''}` : 'Spin the wheels to set a time';
  }
}
// Moves the wheels to a length (without them reporting back).
function timerWheelsTo(ms) {
  if (!timerWheels) return;
  const s = Math.round(ms / 1000);
  timerWheels.h.set(Math.floor(s / 3600), true); timerWheels.m.set(Math.floor((s % 3600) / 60), true); timerWheels.s.set(s % 60, true);
}
// Zero is only allowed from the wheels or the Clear button; anything else non-positive is ignored.
function timerSet(ms, fromWheels, clear) {
  if (!(+ms > 0) && !fromWheels && !clear) return;
  ms = Math.max(0, Math.min(TIMER_MAX, Math.round((+ms || 0) / 1000) * 1000));
  tm.total = tm.left = ms; tm.running = false; tm.done = false; tm.started = false;
  store.set('timerLen', ms);
  $('#t-time').classList.remove('done');
  if (!fromWheels) timerWheelsTo(ms);
  renderTimer();
}
function buildTimerWheels() {
  const nums = (n) => Array.from({ length: n }, (_, i) => String(i));
  const changed = () => timerSet((timerWheels.h.get() * 3600 + timerWheels.m.get() * 60 + timerWheels.s.get()) * 1000, true);
  timerWheels = {
    h: wheel({ items: nums(24), label: 'Hours', onChange: changed }),
    m: wheel({ items: nums(60), label: 'Minutes', onChange: changed }),
    s: wheel({ items: nums(60), label: 'Seconds', onChange: changed }),
  };
  const unit = (t) => h('div', { class: 't-unit' }, t);
  $('#t-wheel').replaceChildren(timerWheels.h.el, unit('hours'), timerWheels.m.el, unit('min'), timerWheels.s.el, unit('sec'));
  timerWheelsTo(tm.total);
}
function timerToggle() {
  if (!tm.total) return;
  if (tm.running) { tm.left = tm.endAt - Date.now(); tm.running = false; }
  else { if (tm.left <= 0) tm.left = tm.total; tm.done = false; tm.started = true; tm.endAt = Date.now() + tm.left; tm.running = true; $('#t-time').classList.remove('done'); }
  renderTimer();
}
function tickTimer() {
  if (!tm.running) return;
  tm.left = tm.endAt - Date.now();
  if (tm.left <= 0) {
    tm.left = 0; tm.running = false; tm.done = true;
    $('#t-time').classList.add('done');
    chime(); setTimeout(chime, 1200);
    notify('Timer finished', `${fmtDur(tm.total / 60000)} is up.`);
  }
  renderTimer();
}
$('#t-chips').append(...TIMER_PRESETS.map(([m, label]) => h('button', { class: 'chip-btn', 'data-ms': m * 60000, onclick: () => timerSet(m * 60000) }, label)));
$('#t-go').addEventListener('click', timerToggle);
// Reset goes back to the set length (and the wheels); on the wheels, Clear sets them to zero.
$('#t-reset').addEventListener('click', () => timerSet(timerIdle() ? 0 : tm.total, false, true));
buildTimerWheels();
renderTimer();
setInterval(() => { if (timerIdle() && $('#v-timer').classList.contains('on')) renderTimer(); }, 20000); // keep "Ends at" current
on('view', (v) => { if (v === 'timer') { if (timerWheels) Object.values(timerWheels).forEach((w) => w.finish()); renderTimer(); } });

// ---------- stopwatch
const sw = { running: false, startAt: 0, acc: 0, laps: [] };
const swNow = () => sw.acc + (sw.running ? Date.now() - sw.startAt : 0);
const fmtSw = (ms) => `${pad(Math.floor(ms / 60000))}:${pad(Math.floor(ms / 1000) % 60)}.${pad(Math.floor(ms / 10) % 100)}`;
function renderSw() {
  $('#s-time').textContent = fmtSw(swNow());
  $('#s-go').textContent = sw.running ? 'Stop' : sw.acc ? 'Resume' : 'Start';
  if (sw.running && $('#v-stopwatch').classList.contains('on')) requestAnimationFrame(renderSw);
}
function swToggle() {
  if (sw.running) { sw.acc = swNow(); sw.running = false; } else { sw.startAt = Date.now(); sw.running = true; }
  renderSw();
}
function renderLaps() {
  $('#s-laps').replaceChildren(...sw.laps.map((t, i) => h('li', {}, h('span', {}, `Lap ${i + 1}`), h('span', {}, `+${fmtSw(t - (sw.laps[i - 1] || 0))}`), h('span', {}, fmtSw(t)))).reverse());
}
$('#s-go').addEventListener('click', swToggle);
$('#s-lap').addEventListener('click', () => { if (swNow() > 0) { sw.laps.push(swNow()); renderLaps(); } });
$('#s-reset').addEventListener('click', () => { sw.running = false; sw.acc = 0; sw.laps = []; renderLaps(); renderSw(); });
on('view', (v) => { if (v === 'stopwatch') renderSw(); });

on('space', (v) => {
  if (v === 'focus') pomoToggle();
  if (v === 'timer') timerToggle();
  if (v === 'stopwatch') swToggle();
});

// ---------- alarms
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const alarms = store.get('alarms', []); // { id, time 'HH:MM', label, days [0-6], on, last }
const ring = { alarm: null, timer: null, snoozes: store.get('snoozes', []).filter((s) => s && s.at > 0) };
const saveSnoozes = () => store.set('snoozes', ring.snoozes);
let formDays = [];

function alarmNext(a, from = new Date()) {
  const [hh, mm] = a.time.split(':').map(Number);
  for (let i = 0; i < 8; i++) {
    const d = addDays(from, i);
    d.setHours(hh, mm, 0, 0);
    if (d > from && (!a.days.length || a.days.includes(d.getDay()))) return d;
  }
  return null;
}
function repeatText(a) {
  if (!a.days.length) return 'Once';
  if (a.days.length === 7) return 'Every day';
  const set = [...a.days].sort().join('');
  if (set === '12345') return 'Weekdays';
  if (set === '06') return 'Weekends';
  return DAY_ORDER.filter((d) => a.days.includes(d)).map((d) => DAYS[d].slice(0, 3)).join(' ');
}

function renderAlarms() {
  store.set('alarms', alarms);
  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time));
  $('#al-list').replaceChildren(...sorted.map((a) => {
    const [hh, mm] = a.time.split(':').map(Number);
    const toggle = h('input', { type: 'checkbox', class: 'sw', 'aria-label': 'Alarm on' });
    toggle.checked = a.on;
    toggle.addEventListener('change', () => { a.on = toggle.checked; a.last = ''; renderAlarms(); });
    return h('div', { class: 'al-row' + (a.on ? '' : ' off') },
      h('div', { class: 'tm' }, settings.h24 ? a.time : `${hh % 12 || 12}:${pad(mm)}`, !settings.h24 && h('small', {}, hh >= 12 ? 'PM' : 'AM')),
      h('div', { class: 'meta' }, [a.label || 'Alarm', repeatText(a)].join(' · ')),
      toggle,
      h('button', { class: 'btn sm danger', 'aria-label': 'Delete alarm', onclick: () => { alarms.splice(alarms.indexOf(a), 1); renderAlarms(); } }, '✕'));
  }));
  if (!alarms.length) $('#al-list').append(h('p', { class: 'empty' }, 'No alarms yet.'));
  const upcoming = [...alarms.filter((a) => a.on).map((a) => alarmNext(a)), ...ring.snoozes.map((s) => new Date(s.at))].filter(Boolean).sort((a, b) => a - b)[0];
  $('#al-next').textContent = upcoming ? `Next rings ${fmtRel(upcoming - Date.now())}` : '';
}

function ringSound() { [0, 0.18, 0.36].forEach((t) => beep(1040, t, 0.14, 0.3, 'square')); }
function ringAlarm(a) {
  if (ring.alarm) return;
  ring.alarm = a;
  ring.started = Date.now();
  ringSound();
  ring.timer = setInterval(() => {
    ringSound();
    if (Date.now() - ring.started > 10 * 60000) { ringStop(); if (api) api.alarm.hide(); } // give up after 10 minutes
  }, 1000);
  notify('Alarm rang', a.label || 'Alarm');
  if (api) api.alarm.show({ label: a.label || 'Alarm', h24: settings.h24, snoozeMin: settings.snoozeMin, palette: settings.palette });
}
function ringStop() { clearInterval(ring.timer); ring.timer = null; ring.alarm = null; }
if (api) api.alarm.onResult((action) => {
  const a = ring.alarm;
  ringStop();
  if (action === 'snooze' && a) {
    ring.snoozes.push({ at: Date.now() + settings.snoozeMin * 60000, label: a.label });
    saveSnoozes();
    toast(`Snoozed for ${settings.snoozeMin} minutes`);
  }
  renderAlarms();
});

// Alarms are checked minute by minute from the last minute already checked, so an alarm that came
// due while the laptop slept (or the app was closed) still rings when it wakes, up to an hour late.
const ALARM_CATCHUP = 60 * 60000;
let alarmScan = store.get('alarmScan', 0);
function setAlarmScan(t) { if (t !== alarmScan) { alarmScan = t; store.set('alarmScan', t); } }

function tickAlarms() {
  if (ring.alarm) return; // one at a time; anything due is picked up once this one is dealt with
  const cur = new Date(); cur.setSeconds(0, 0);
  const now = cur.getTime();
  if (!(alarmScan > 0) || alarmScan > now) setAlarmScan(now - 60000); // first run, or the clock went back
  // Always include the current minute: an alarm set or switched on during it must still ring
  // (each alarm's `last` stamp stops it ringing twice for the same minute).
  for (let t = Math.min(Math.max(alarmScan + 60000, now - ALARM_CATCHUP), now); t <= now; t += 60000) {
    const d = new Date(t), hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`, key = `${ymd(d)} ${hm}`;
    for (const a of alarms) {
      if (!a.on || a.time !== hm || a.last === key || (a.days.length && !a.days.includes(d.getDay()))) continue;
      a.last = key;
      if (!a.days.length) a.on = false;
      renderAlarms();
      ringAlarm(t < now ? { ...a, label: `${a.label || 'Alarm'} · missed at ${fmtTime(d)}` } : a);
      setAlarmScan(t - 60000); // look at this minute again: another alarm may share it
      return;
    }
  }
  setAlarmScan(now);
  const due = ring.snoozes.findIndex((s) => s.at <= Date.now());
  if (due >= 0) { const s = ring.snoozes.splice(due, 1)[0]; saveSnoozes(); ringAlarm(s); }
}

$('#al-days').append(...DAY_ORDER.map((d) => h('button', { type: 'button', title: DAYS[d], 'aria-label': DAYS[d], onclick: (e) => {
  formDays = formDays.includes(d) ? formDays.filter((x) => x !== d) : [...formDays, d];
  e.currentTarget.classList.toggle('on', formDays.includes(d));
  alarmRingsIn();
} }, DAY_LETTERS[d])));
$('#al-form').addEventListener('submit', (e) => {
  e.preventDefault();
  alarms.push({ id: 'a' + Date.now(), time: $('#al-time').value, label: $('#al-label').value.trim(), days: formDays, on: true, last: '' });
  formDays = [];
  $$('#al-days button').forEach((b) => b.classList.remove('on'));
  $('#al-label').value = '';
  renderAlarms();
  alarmRingsIn();
});

// The time picker: spinning wheels like an iPhone (hour, minute and AM/PM, or 24-hour).
let alarmWheels = null;
function buildAlarmWheel() {
  const [hh, mm] = $('#al-time').value.split(':').map(Number);
  const h24 = !!settings.h24;
  const update = () => {
    let H = alarmWheels.h.get();
    if (!h24) H = (H % 12) + (alarmWheels.ap.get() ? 12 : 0);
    $('#al-time').value = `${pad(H)}:${pad(alarmWheels.m.get())}`;
    alarmRingsIn();
  };
  alarmWheels = {
    h24,
    h: wheel({ items: h24 ? Array.from({ length: 24 }, (_, i) => pad(i)) : ['12', ...Array.from({ length: 11 }, (_, i) => String(i + 1))], label: 'Hour', onChange: update }),
    m: wheel({ items: Array.from({ length: 60 }, (_, i) => pad(i)), label: 'Minute', onChange: update }),
    ap: h24 ? null : wheel({ items: ['AM', 'PM'], loop: false, label: 'AM or PM', onChange: update }),
  };
  $('#al-wheel').replaceChildren(alarmWheels.h.el, h('div', { class: 'wheel-colon' }, ':'), alarmWheels.m.el, ...(alarmWheels.ap ? [alarmWheels.ap.el] : []));
  alarmWheels.h.set(h24 ? hh : hh % 12, true);
  alarmWheels.m.set(mm, true);
  if (alarmWheels.ap) alarmWheels.ap.set(hh >= 12 ? 1 : 0, true);
  alarmRingsIn();
}
// "Rings in 7 h 12 min", like the phone says when you set an alarm.
function alarmRingsIn() {
  const at = alarmNext({ time: $('#al-time').value, days: formDays });
  if (!at) { $('#al-in').textContent = ''; return; }
  const min = Math.max(1, Math.ceil((at - Date.now()) / 60000)), d = Math.floor(min / 1440), hrs = Math.floor((min % 1440) / 60), m = min % 60;
  $('#al-in').textContent = 'Rings in ' + [d && `${d} d`, hrs && `${hrs} h`, m && `${m} min`].filter(Boolean).join(' ');
}
setInterval(() => { if ($('#v-alarm').classList.contains('on')) alarmRingsIn(); }, 20000);
$('#al-test').addEventListener('click', () => ringAlarm({ label: 'Test alarm' }));
$('#al-time').value = '07:00';
buildAlarmWheel();
on('view', (v) => { if (v === 'alarm') { renderAlarms(); alarmRingsIn(); } });
on('settings', () => { tickClock(); renderAlarms(); if (!alarmWheels || alarmWheels.h24 !== !!settings.h24) buildAlarmWheel(); });
