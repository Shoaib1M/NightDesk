'use strict';
// Start-up: build the chrome, show the last view, and run the tick loops.

buildChrome();
applyTheme();
fillSubjects();
resetEventForm();
showView(settings.view === 'lamp' ? 'clock' : settings.view);
tickClock();
restorePomo();
renderPomo();
renderTimer();
renderAlarms();
buddyTick();
renderQuote();

setInterval(() => { tickClock(); tickPomo(); tickTimer(); tickAlarms(); tickQuote(); }, 250);
setInterval(buddyTick, 700);
renderClockExam();
examReminders();
setInterval(() => {
  contestReminders();
  examReminders();
  renderClockExam();
  if (settings.view === 'contests') renderContests();
  if (settings.view === 'alarm') renderAlarms();
}, 30000);
// Online lists: calendar every 10 minutes and contests every 30, or every 30 and 90 on battery.
function every(fn, plugged, unplugged) {
  let last = Date.now();
  setInterval(() => { if (Date.now() - last >= (power.battery ? unplugged : plugged)) { last = Date.now(); fn(); } }, 60000);
}
every(syncCalendar, 10 * 60000, 30 * 60000);
every(loadContests, 30 * 60000, 90 * 60000);
if (api && api.app.power) {
  call(api.app.power()).then(setPower).catch(() => {});
  api.app.onPower(setPower);
}
on('settings', () => setPower(power.onBattery));


syncCalendar();
loadContests();
loadCfUser();

// After the laptop wakes up: ring anything that came due while it slept, and refresh online data.
if (api) api.db.onResume(() => { tickAlarms(); syncCalendar(); loadContests(); });
if (api) api.db.onView((v) => showView(v));
