'use strict';
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, nativeTheme, powerSaveBlocker, powerMonitor, net, screen, desktopCapturer, protocol } = require('electron');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

// Images in Notes are files in <data>\notes-images, shown through ndimg://img/<sha1>.<ext>.
protocol.registerSchemesAsPrivileged([{ scheme: 'ndimg', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const NOTE_IMG_NAME = /^[a-f0-9]{40}\.(png|jpg|gif|webp)$/;
const noteImagesDir = () => path.join(app.getPath('userData'), 'notes-images');
const path = require('path');
const fs = require('fs');
const gcal = require('./gcal');
const spotify = require('./spotify');
const todoist = require('./todoist');
// Files dropped on a Notes board (PDFs, documents) are kept next to the images, named by content.
const NOTE_FILE_EXT = ['pdf', 'txt', 'md', 'csv', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'];
const NOTE_FILE_NAME = new RegExp(`^[a-f0-9]{40}\\.(${NOTE_FILE_EXT.join('|')})$`);
const db = require('./db');
const focusTools = require('./focus-tools');
const updates = require('./updates');

// Keep Windows' taskbar shortcut tied to StudyHabitat, rather than Electron's
// runtime identity. This must happen before any windows are created.
// Only the installed app uses the real ID. Runs from the project folder (npm start, tests) get their
// own, so Windows never groups them with, or pins them as, the real app: such a pin would point at the
// bare electron.exe and open Electron's blank default page instead of StudyHabitat.
// The app was called NightDesk until 1.0.11. The ID, the .nightdesk data folder, nightdesk.db and the
// "Nightdesk Backups" folder keep that name on purpose: changing any of them would cut existing users
// off from their data, their backups or automatic updates.
const APP_ID = app.isPackaged ? 'com.nightdesk.app' : 'com.nightdesk.dev';
app.setAppUserModelId(APP_ID);

// Dev-only: NIGHTDESK_SHOTS=<dir> captures each view to PNG and exits, using a throwaway profile.
const SHOTS = process.env.NIGHTDESK_SHOTS;

// All data lives in %USERPROFILE%\.nightdesk, outside AppData. Windows silently redirects AppData
// writes made by programs started from packaged apps (such as the Claude desktop app) into a hidden
// per-package copy, which made different launches see different data. This folder is never
// redirected, so every launch, from anywhere, uses the same files. NIGHTDESK_DATA overrides it (tests).
const OLD_DATA = path.join(app.getPath('appData'), 'Nightdesk');
const DATA = SHOTS ? path.join(SHOTS, 'profile') : (process.env.NIGHTDESK_DATA || path.join(require('os').homedir(), '.nightdesk'));
app.setPath('userData', DATA);
// Runs once, in the first (real) copy of the app only: never in a short-lived --quit launcher.
function moveOldData() {
  if (SHOTS || process.env.NIGHTDESK_DATA) return; // an explicit data folder (tests) never imports old copies
  const note = (m) => { try { fs.mkdirSync(DATA, { recursive: true }); fs.appendFileSync(path.join(DATA, 'nightdesk.log'), `[${new Date().toISOString()}] ${m}\n`); } catch {} };
  try {
    require('./migrate').migrate({
      newDir: DATA, oldDir: OLD_DATA, localAppData: process.env.LOCALAPPDATA || path.join(require('os').homedir(), 'AppData', 'Local'), log: note,
    });
  } catch (err) { note(`data move failed: ${err.stack}`); }
}
const ICON = path.join(__dirname, 'build', 'icon.png');

let win = null;
let tray = null;
let quitting = false;
let awakeId = null;
let prefs = {};

const prefsFile = () => path.join(app.getPath('userData'), 'prefs.json');
function loadPrefs() { try { prefs = JSON.parse(fs.readFileSync(prefsFile(), 'utf8')); } catch { prefs = {}; } }
// Written to a temporary file and swapped in, so a power cut mid-write can never corrupt it.
function savePrefs() {
  try { fs.writeFileSync(prefsFile() + '.tmp', JSON.stringify(prefs)); fs.renameSync(prefsFile() + '.tmp', prefsFile()); }
  catch (err) { logError('prefs', err); }
}

// ---------- error log: %APPDATA%\Nightdesk\nightdesk.log, capped at 1 MB (the previous one is kept as .old)
function logError(where, err) {
  const line = `[${new Date().toISOString()}] ${where}: ${(err && err.stack) || err}\n`;
  console.error(line.trim());
  try {
    const f = path.join(app.getPath('userData'), 'nightdesk.log');
    // Past logs are kept: a full one is renamed with its date instead of being overwritten.
    try { if (fs.statSync(f).size > 1e6) fs.renameSync(f, f.replace(/\.log$/,`-${new Date().toISOString().slice(0, 10)}-${Date.now()}.log`)); } catch {}
    fs.appendFileSync(f, line);
  } catch {}
}
function logInfo(msg) {
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'nightdesk.log'), `[${new Date().toISOString()}] ${msg}\n`); } catch {}
}
// A stray error must never take the app (and its timers and alarms) down.
process.on('uncaughtException', (err) => logError('uncaught', err));
process.on('unhandledRejection', (err) => logError('unhandled promise', err));

const closeToTray = () => prefs.closeToTray !== false; // on unless switched off in Settings
// On battery? (tests can pretend either way)
let fakePower = null;
const onBattery = () => (fakePower !== null ? fakePower : (() => { try { return powerMonitor.isOnBatteryPower(); } catch { return false; } })());


// The lamp keeps the display awake, but only while the window is actually on screen.
let wantAwake = false;
function applyAwake() {
  const on = wantAwake && !!win && !win.isDestroyed() && win.isVisible() && !win.isMinimized();
  if (on && awakeId === null) awakeId = powerSaveBlocker.start('prevent-display-sleep');
  if (!on && awakeId !== null) { powerSaveBlocker.stop(awakeId); awakeId = null; }
}

// Start with Windows. Re-registered on every launch so the entry always points at the exe that
// is actually installed, even after the app is moved or rebuilt.
function syncLoginItem() {
  if (!app.isPackaged || SHOTS) return;
  try { app.setLoginItemSettings({ openAtLogin: prefs.startAtLogin !== false }); } catch (err) { console.error(err); }
}

// Test and screenshot runs keep off the main screen when there is a second one (someone may be
// working there). NIGHTDESK_MAIN=1 allows the main screen too.
function testDisplays() {
  const all = screen.getAllDisplays(), main = screen.getPrimaryDisplay().id;
  const side = all.filter((d) => d.id !== main);
  return process.env.NIGHTDESK_MAIN || !side.length ? all : side;
}

function savedBounds() {
  const b = prefs.bounds;
  if (SHOTS) {
    const a = testDisplays()[0].workArea, w = Math.min(1280, a.width), hgt = Math.min(800, a.height);
    return { x: Math.round(a.x + (a.width - w) / 2), y: Math.round(a.y + (a.height - hgt) / 2), width: w, height: hgt };
  }
  if (!b) return {};
  const onScreen = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y < a.y + a.height - 80 && b.y + b.height > a.y;
  });
  return onScreen ? b : {};
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, ...savedBounds(),
    minWidth: 900, minHeight: 620,
    backgroundColor: '#000000',
    show: false,
    paintWhenInitiallyHidden: true,
    autoHideMenuBar: true,
    title: 'StudyHabitat',
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => { if (!SHOTS) win.show(); });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  if (!app.isPackaged) {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message, e.level === 'error' ? `(${String(e.sourceId).split('/').pop()}:${e.lineNumber})` : ''));
    win.webContents.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
    });
  }

  win.on('close', (e) => {
    if (!win.isFullScreen() && !win.isMaximized() && !win.isMinimized()) { prefs.bounds = win.getBounds(); savePrefs(); }
    // Closing the window keeps the app alive in the tray so timers, alarms and sounds carry on.
    if (closeToTray() && !quitting && !SHOTS) {
      e.preventDefault();
      if (win.isFullScreen()) win.setFullScreen(false);
      win.hide();
      if (!prefs.trayNoticeShown && tray) {
        prefs.trayNoticeShown = true; savePrefs();
        try { tray.displayBalloon({ title: 'StudyHabitat is still running', content: 'Timers, alarms and sounds carry on. Click the tray icon to open it, right-click to quit.', iconType: 'info' }); } catch {}
      }
    }
  });
  win.on('closed', () => { win = null; });
  win.on('session-end', () => { quitting = true; });
  win.on('show', applyAwake);
  win.on('hide', applyAwake);
  win.on('minimize', applyAwake);
  win.on('restore', applyAwake);
  // If the page ever crashes or hangs, bring it back instead of leaving a dead window.
  win.webContents.on('render-process-gone', (_e, d) => { logError('page crashed', d && d.reason); if (win && !win.isDestroyed()) win.reload(); });
  // A page frozen for 20 s straight is reloaded. Data is safe: every change is already in the database.
  let hung = null;
  win.on('unresponsive', () => { clearTimeout(hung); hung = setTimeout(() => { if (win && !win.isDestroyed()) { logError('page frozen for 20 s, reloading'); win.webContents.forcefullyCrashRenderer(); } }, 20000); });
  win.on('responsive', () => clearTimeout(hung));

  if (SHOTS) win.webContents.once('did-finish-load', () => shoot().catch((err) => { console.error(err); app.exit(1); }));
}

async function shoot() {
  fs.mkdirSync(SHOTS, { recursive: true });
  // Hidden windows stop repainting, so later screenshots would be stale. NIGHTDESK_SHOW=1 shows the
  // window (without focusing it) for screenshot runs; tests stay hidden by default.
  if (process.env.NIGHTDESK_SHOW) win.showInactive();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const steps = (process.env.NIGHTDESK_STEPS || 'clock,focus,timer,stopwatch,calendar,contests,lamp').split(',');
  await wait(2500);
  if (process.env.NIGHTDESK_EVAL) {
    console.log('EVAL', await win.webContents.executeJavaScript(fs.readFileSync(process.env.NIGHTDESK_EVAL, 'utf8')));
    // Tests only: die instantly, like ending the task in Task Manager, without any clean shutdown.
    if (process.env.NIGHTDESK_HARDKILL) process.kill(process.pid, 'SIGKILL');
    return app.exit(0);
  }
  for (const step of steps) {
    await win.webContents.executeJavaScript(`window.__shot(${JSON.stringify(step)})`);
    const dm = /(?:^|:)d(\d+)(?::|$)/.exec(step);
    await wait(dm ? +dm[1] : step.includes('ring') ? 3000 : 1000);
    const target = step.includes('ring') && overlays[0] ? overlays[0] : step.includes('deskpet') && petWin ? petWin : win;
    let img = await target.webContents.capturePage();
    if (step.includes('real')) { // the real on-screen pixels, including compositor glitches capturePage cannot see
      win.showInactive(); await wait(600);
      const cb = win.getContentBounds(), d = screen.getDisplayMatching(cb), sf = d.scaleFactor;
      const src = (await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * sf), height: Math.round(d.size.height * sf) } }))
        .find((s) => s.display_id === String(d.id));
      if (src) img = src.thumbnail.crop({ x: Math.round((cb.x - d.bounds.x) * sf), y: Math.round((cb.y - d.bounds.y) * sf), width: Math.round(cb.width * sf), height: Math.round(cb.height * sf) });
    }
    fs.writeFileSync(path.join(SHOTS, step.replace(/\W+/g, '_') + '.png'), img.toPNG());
    if (step.includes('ring')) { console.log('overlays open:', overlays.length); closeAlarm('stop'); await wait(300); }
  }
  app.exit(0);
}

// ---------- alarm overlay: a frozen, blurred copy of every screen with Snooze / Stop on top
let overlays = [];
let alarmData = {};

function closeAlarm(result) {
  const open = overlays;
  overlays = [];
  for (const w of open) { if (!w.isDestroyed()) w.destroy(); }
  if (result && win && !win.isDestroyed()) win.webContents.send('alarm:result', result);
}

async function showAlarm(data) {
  closeAlarm();
  alarmData = data || {};
  const shots = {};
  let first = '';
  try {
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1280, height: 800 } });
    for (const s of sources) {
      const jpg = s.thumbnail.isEmpty() ? '' : s.thumbnail.toJPEG(70).toString('base64');
      shots[s.display_id] = jpg;
      first = first || jpg;
    }
  } catch (err) { console.error('screen capture failed', err); }

  for (const d of screen.getAllDisplays()) {
    const w = new BrowserWindow({
      ...d.bounds, frame: false, resizable: false, movable: false, minimizable: false, skipTaskbar: true,
      show: false, backgroundColor: '#000000', title: 'Alarm',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    w.alarmImg = shots[String(d.id)] || first;
    w.setAlwaysOnTop(true, 'screen-saver');
    w.loadFile(path.join(__dirname, 'src', 'alarm.html'));
    w.once('ready-to-show', () => { if (SHOTS) return; w.show(); w.setBounds(d.bounds); w.focus(); });
    // Closing one overlay by hand (Alt+F4) counts as Stop.
    w.on('closed', () => { if (overlays.includes(w)) closeAlarm('stop'); });
    overlays.push(w);
  }
}

// ---------- desktop pet: a small transparent always-on-top window that mirrors the in-app pet
let petWin = null;
let lastPetState = null;
let petHit = false; // is the cursor on the pet (window takes clicks) or not (clicks pass through)
const PET_SIZE = { width: 260, height: 260 };

function petStartPosition() {
  const p = prefs.petPos;
  const fits = p && screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return p.x > a.x - 200 && p.x < a.x + a.width - 40 && p.y > a.y - 200 && p.y < a.y + a.height - 40;
  });
  if (fits && !SHOTS) return p;
  const a = (SHOTS ? testDisplays()[0] : screen.getPrimaryDisplay()).workArea;
  return { x: a.x + a.width - PET_SIZE.width - 20, y: a.y + a.height - PET_SIZE.height };
}

function setDesktopPet(on) {
  if (!on) { stopPetWalk(); stopPetDrag(); clearInterval(petHitTimer); petHitTimer = null; if (petWin && !petWin.isDestroyed()) petWin.destroy(); petWin = null; return false; }
  if (petWin && !petWin.isDestroyed()) return true;
  petWin = new BrowserWindow({
    ...PET_SIZE, ...petStartPosition(),
    transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, hasShadow: false, focusable: false, show: false, title: 'StudyHabitat pet',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  petWin.webContents.on('render-process-gone', (_e, d) => { logError('pet crashed', d && d.reason); if (petWin && !petWin.isDestroyed()) petWin.reload(); });
  petWin.setAlwaysOnTop(true, 'floating');
  // The window is a lot bigger than the pet (room for its speech bubble and hops). Clicks pass
  // straight through it to whatever is behind, except on the pet itself: the page reports when
  // the cursor is over a drawn pixel of the pet (pet:hit) and only then does the window take clicks.
  petWin.setIgnoreMouseEvents(true, { forward: true });
  petHit = false;
  petWin.loadFile(path.join(__dirname, 'src', 'pet-desktop.html'));
  petWin.webContents.once('did-finish-load', () => {
    if (!petWin || petWin.isDestroyed()) return;
    if (lastPetState) petWin.webContents.send('pet:state', lastPetState);
    if (!SHOTS) petWin.showInactive();
  });
  petWin.on('closed', () => { petWin = null; clearInterval(petHitTimer); petHitTimer = null; });
  // The page only hears about the mouse when it moves. A pet that appears, walks or bobs under a
  // still cursor would not know it is under it, and a click would fall through to whatever is
  // behind (in a video from a friend: the "Live on my desktop" switch, which turned the desktop pet
  // off and on with every click). So the cursor is checked here, every 50 ms, moving or not.
  clearInterval(petHitTimer);
  // Fast (50 ms) while the cursor is on or near the pet, slow while it is far away (fewer wake-ups).
  const hitLoop = () => {
    if (!petAlive()) { petHitTimer = null; return; }
    const p = screen.getCursorScreenPoint(), b = petWin.getBounds();
    const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
    const near = p.x >= b.x - 250 && p.x < b.x + b.width + 250 && p.y >= b.y - 250 && p.y < b.y + b.height + 250;
    if (inside) petWin.webContents.send('pet:cursor', { x: p.x - b.x, y: p.y - b.y });
    else if (petHit && !petDragTimer) { petHit = false; petWin.setIgnoreMouseEvents(true, { forward: true }); }
    petHitTimer = setTimeout(hitLoop, inside || petDragTimer || petWalkTimer ? 50 : near ? 100 : onBattery() ? 500 : 250);
  };
  petHitTimer = setTimeout(hitLoop, 50);

  petWin.once('show', () => movePet(...petWin.getPosition()));
  // Catch any rescale Windows applies on its own (for example after a display change).
  petWin.on('resize', () => {
    const g = petWin.getBounds();
    if (g.width !== PET_SIZE.width || g.height !== PET_SIZE.height) setImmediate(() => movePet(g.x, g.y));
  });
  return true;
}

// Dragging follows the real cursor position, read here in the main process. That keeps it working
// across monitors with different scaling, where positions reported by the page are unreliable.
let petDragTimer = null;
let petWalkTimer = null;
let petHitTimer = null;
let petWalks = 0; // walk requests, for tests
const petAlive = () => petWin && !petWin.isDestroyed();

// Monitors with different scaling make Windows resize the window as it crosses between them,
// so every move sets the full bounds and snaps the size back if it was changed.
function movePet(x, y) {
  if (!petAlive()) return;
  const want = { x: Math.round(x), y: Math.round(y), ...PET_SIZE };
  petWin.setBounds(want);
  const got = petWin.getBounds();
  if (got.width !== PET_SIZE.width || got.height !== PET_SIZE.height) petWin.setBounds(want);
}
function savePetPos() {
  if (!petAlive()) return;
  const [x, y] = petWin.getPosition();
  prefs.petPos = { x, y }; savePrefs();
}
function stopPetWalk() {
  if (!petWalkTimer) return;
  clearInterval(petWalkTimer); petWalkTimer = null;
  if (petAlive()) petWin.webContents.send('pet:walk', { on: false });
  savePetPos();
}
function stopPetDrag() {
  if (!petDragTimer) return;
  clearInterval(petDragTimer); petDragTimer = null;
  savePetPos();
}
function startPetDrag() {
  stopPetWalk(); stopPetDrag();
  const cursor = screen.getCursorScreenPoint(), [x, y] = petWin.getPosition();
  const off = { x: cursor.x - x, y: cursor.y - y }, started = Date.now();
  petDragTimer = setInterval(() => {
    if (!petAlive() || Date.now() - started > 120000) return stopPetDrag();
    const p = screen.getCursorScreenPoint();
    movePet(p.x - off.x, p.y - off.y);
  }, 16);
}
// Walk along whichever monitor the pet is on. `fraction` is how far across that monitor to go.
function startPetWalk(fraction) {
  if (!petAlive() || petDragTimer) return;
  stopPetWalk();
  const area = screen.getDisplayMatching(petWin.getBounds()).workArea;
  const target = Math.round(area.x + Math.max(0, Math.min(1, fraction)) * Math.max(0, area.width - 150));
  const dir = target > petWin.getBounds().x ? 1 : -1;
  petWin.webContents.send('pet:walk', { on: true, flip: dir < 0 });
  petWalkTimer = setInterval(() => {
    if (!petAlive()) { clearInterval(petWalkTimer); petWalkTimer = null; return; }
    const [cx, cy] = petWin.getPosition(), nx = cx + dir * 3;
    if ((dir > 0 && nx >= target) || (dir < 0 && nx <= target)) return stopPetWalk();
    movePet(nx, cy);
  }, 33);
}

function registerPetIpc() {
  const fromPet = (e) => petAlive() && (e.sender === petWin.webContents || !!SHOTS);
  const fromApp = (e) => win && e.sender === win.webContents;
  ipcMain.on('pet:state', (e, s) => {
    if (!fromApp(e)) return;
    lastPetState = s;
    if (petAlive()) petWin.webContents.send('pet:state', s);
  });
  ipcMain.on('pet:walk', (e, fraction) => { if (fromApp(e) && Number.isFinite(fraction)) { petWalks++; startPetWalk(fraction); } });
  ipcMain.on('pet:hit', (e, on) => {
    if (!fromPet(e) || !!on === petHit) return;
    petHit = !!on;
    petWin.setIgnoreMouseEvents(!petHit, { forward: true });
  });
  ipcMain.on('pet:dragStart', (e) => { if (fromPet(e)) startPetDrag(); });
  ipcMain.on('pet:dragEnd', (e) => { if (fromPet(e)) stopPetDrag(); });
  ipcMain.on('pet:click', (e) => {
    if (!fromPet(e)) return;
    showWindow();
    if (win) win.webContents.send('pet:open');
  });
  // Dev only (screenshot / test mode): read and place the pet window.
  if (SHOTS) {
    // CPU and wake-ups per process since the last call (battery tests), plus window state.
    handle("app:metrics", (cmd) => {
      if (cmd === 'battery' || cmd === 'ac') { fakePower = cmd === 'battery'; if (win) win.webContents.send('app:power', fakePower); }

      if (cmd === "hide" && win) win.hide();
      if (cmd === "show" && win) win.showInactive();
      if (cmd === "minimize" && win) win.minimize();
      return app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, name: m.name || "", cpu: m.cpu.percentCPUUsage, wakeups: m.cpu.idleWakeupsPerSecond }));
    });
    handle('pet:test', async (cmd, arg) => {
      if (!petAlive()) return null;
      const displays = testDisplays();
      if (cmd === 'place') { const a = displays[Math.min(arg, displays.length - 1)].workArea; movePet(a.x + 40, a.y + a.height - PET_SIZE.height); }
      // Move the window so the middle of the pet sits under the cursor, without the mouse moving
      // (only when the cursor is on a screen the tests may use).
      let skipped = false;
      if (cmd === 'under') {
        const p = screen.getCursorScreenPoint(), on = screen.getDisplayNearestPoint(p);
        if (!displays.some((d) => d.id === on.id)) skipped = true;
        else {
          const c = await petWin.webContents.executeJavaScript("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
          movePet(p.x - c.x, p.y - c.y);
        }
      }
      if (cmd === 'dragStart') startPetDrag();
      if (cmd === 'dragEnd') stopPetDrag();
      const b = petWin.getBounds(), d = screen.getDisplayMatching(b);
      return { skipped, hit: petHit, bounds: b, display: displays.findIndex((x) => x.id === d.id), displays: displays.length, area: d.workArea, dragging: !!petDragTimer, walking: !!petWalkTimer, walks: petWalks, saved: prefs.petPos || null, cursor: screen.getCursorScreenPoint() };
    });
  }
}

function showWindow() {
  if (!win) return createWindow();
  const bring = () => {
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.show();
    win.focus();
  };
  bring();
  // Windows can ignore a restore that arrives while the window is still animating: check and retry.
  let tries = 0;
  const check = () => {
    if (!win || win.isDestroyed()) return;
    if ((win.isMinimized() || !win.isVisible()) && tries < 6) { tries++; logInfo(`window restore retried (${tries})`); bring(); setTimeout(check, 200); }
  };
  setTimeout(check, 200);
}

function createTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip('StudyHabitat');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open StudyHabitat', click: showWindow },
      { type: 'separator' },
      { label: 'Quit', click: () => { quitting = true; app.quit(); } },
    ]));
    tray.on('click', showWindow);
  } catch (err) {
    console.error('tray unavailable', err);
  }
}

const handle = (channel, fn) => ipcMain.handle(channel, async (_e, ...args) => {
  try { return { ok: true, data: await fn(...args) }; }
  catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
});

async function cfApi(method, query) {
  const res = await net.fetch(`https://codeforces.com/api/${method}?${new URLSearchParams(query)}`);
  const json = await res.json().catch(() => null);
  if (!json) throw new Error(`Codeforces is not responding (${res.status}).`);
  if (json.status !== 'OK') throw new Error(json.comment || 'Codeforces returned an error.');
  return json.result;
}

// ---------- upcoming contests from each platform (public pages, no account needed)
// Each returns [{ id, name, start (ms), duration (ms), url }]. Codeforces ids stay numbers so
// contests added to the calendar or reminded about before keep matching.
const CONTEST_UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) StudyHabitat' };
async function getText(url, opts = {}) {
  const res = await net.fetch(url, { ...opts, headers: { ...CONTEST_UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`not responding (${res.status})`);
  return res.text();
}
const getJson = async (url, opts) => { try { return JSON.parse(await getText(url, opts)); } catch (e) { throw new Error(e instanceof SyntaxError ? 'sent something unexpected' : e.message); } };
const CONTEST_SOURCES = {
  cf: async () => (await cfApi('contest.list', { gym: 'false' }))
    .filter((c) => (c.phase === 'BEFORE' || c.phase === 'CODING') && c.startTimeSeconds)
    .map((c) => ({ id: c.id, name: c.name, start: c.startTimeSeconds * 1000, duration: c.durationSeconds * 1000, url: `https://codeforces.com/contests/${c.id}` })),
  lc: async () => {
    const j = await getJson('https://leetcode.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com/contest/' },
      body: JSON.stringify({ query: '{ upcomingContests { title titleSlug startTime duration } }' }) });
    return ((j.data && j.data.upcomingContests) || []).map((c) => ({ id: 'lc:' + c.titleSlug, name: c.title, start: c.startTime * 1000, duration: c.duration * 1000, url: `https://leetcode.com/contest/${c.titleSlug}/` }));
  },
  ac: async () => {
    const html = await getText('https://atcoder.jp/contests/?lang=en');
    const out = [];
    for (const id of ['contest-table-action', 'contest-table-upcoming']) { // running now, then upcoming
      const i = html.indexOf(`id="${id}"`);
      if (i < 0) continue;
      const table = html.slice(i, html.indexOf('</table>', i));
      for (const row of table.split('<tr>').slice(2)) {
        const t = /<time[^>]*>(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)([+-]\d\d)(\d\d)<\/time>/.exec(row);
        const a = /<a href="\/contests\/([\w-]+)">([^<]+)<\/a>/.exec(row);
        const d = /<td class="text-center">(\d+):(\d\d)<\/td>/.exec(row);
        if (!t || !a || !d) continue;
        const start = Date.parse(`${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}${t[7]}:${t[8]}`);
        const name = a[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
        out.push({ id: 'ac:' + a[1], name, start, duration: (+d[1] * 60 + +d[2]) * 60000, url: `https://atcoder.jp/contests/${a[1]}` });
      }
    }
    return out;
  },
  cc: async () => {
    const j = await getJson('https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all');
    if (j.status !== 'success') throw new Error('sent something unexpected');
    return [...(j.present_contests || []), ...(j.future_contests || [])].map((c) => ({
      id: 'cc:' + c.contest_code, name: c.contest_name, start: Date.parse(c.contest_start_date_iso), duration: Date.parse(c.contest_end_date_iso) - Date.parse(c.contest_start_date_iso), url: `https://www.codechef.com/${c.contest_code}`,
    }));
  },
  gfg: async () => {
    const j = await getJson('https://practiceapi.geeksforgeeks.org/api/vr/events/?page_number=1&sub_type=all&type=contest');
    // GeeksforGeeks times have no zone: they are India time.
    const ist = (s) => Date.parse(/[+-]\d\d:\d\d$|Z$/.test(s) ? s : s + '+05:30');
    return ((j.results && j.results.upcoming) || []).map((c) => ({ id: 'gfg:' + c.slug, name: c.name, start: ist(c.start_time), duration: ist(c.end_time) - ist(c.start_time), url: `https://practice.geeksforgeeks.org/contest/${c.slug}` }));
  },
};
// Every platform at once; one that fails does not stop the others.
async function allContests(only) {
  const keys = Object.keys(CONTEST_SOURCES).filter((k) => !only || only.includes(k));
  const now = Date.now(), list = [], errors = {};
  await Promise.all(keys.map(async (k) => {
    try {
      const got = (await CONTEST_SOURCES[k]()).filter((c) => c.name && Number.isFinite(c.start) && c.duration > 0 && c.start + c.duration > now);
      list.push(...got.map((c) => ({ ...c, platform: k })));
    } catch (err) { errors[k] = String((err && err.message) || err); }
  }));
  return { list: list.sort((a, b) => a.start - b.start), errors, fetched: keys };
}

db.setLogger((...a) => logError('database', a.map((x) => (x && x.stack) || x).join(' ')));

function applyMirror() {
  const folder = SHOTS ? path.join(SHOTS, 'profile', 'mirror') : process.env.NIGHTDESK_DATA ? path.join(DATA, 'mirror') : path.join(app.getPath('documents'), 'Nightdesk Backups');
  db.setMirror(prefs.mirrorBackups === false ? null : folder);
}

function registerDbIpc() {
  // Loaded once, synchronously, when the page starts; every later change is written straight away.
  ipcMain.on('db:load', (e, quick) => {
    try {
      const data = db.loadAll(!!quick);
      logInfo(`start-up: loaded ${Object.keys(data).length} items from ${db.file()}${quick ? ' (retry)' : ''}`);
      e.returnValue = { ok: true, data };
    }
    catch (err) { logError('database load', err); e.returnValue = { ok: false, error: String(err.message || err) }; }
  });
  ipcMain.on('db:set', (e, key, value) => {
    if (!win || e.sender !== win.webContents) return;
    try { db.set(key, value); } catch (err) { logError('database write ' + key, err); }
  });
  handle('db:backup', () => db.backupNow());
  handle('db:backups', () => db.backupCount());
  handle('db:check', () => db.lastCheck() || db.selfCheck(true));
  handle('db:list', () => db.backups());
  handle('db:restore', async (name) => {
    const r = db.restore(name);
    setTimeout(() => { if (win && !win.isDestroyed()) win.reload(); }, 150); // reload the page onto the restored data
    return r;
  });
  handle('db:mirror', (on) => {
    if (typeof on === 'boolean') { prefs.mirrorBackups = on; savePrefs(); applyMirror(); if (on) db.backupNow(); }
    return { on: prefs.mirrorBackups !== false, folder: db.mirrorFolder() };
  });
  handle('db:openMirror', () => db.mirrorFolder() && shell.openPath(db.mirrorFolder()));
  handle('db:folder', () => shell.openPath(db.folder()));
}

function registerIpc() {
  registerDbIpc();
  handle('app:info', () => ({
    packaged: app.isPackaged,
    version: app.getVersion(),
    openAtLogin: app.isPackaged ? prefs.startAtLogin !== false : false,
    closeToTray: closeToTray(),
  }));
  handle('app:setLogin', (on) => {
    if (!app.isPackaged) throw new Error('Startup launch only works in the built app.');
    prefs.startAtLogin = !!on; savePrefs();
    syncLoginItem();
    return prefs.startAtLogin;
  });
  handle('app:setCloseToTray', (on) => { prefs.closeToTray = !!on; savePrefs(); return prefs.closeToTray; });
  handle('app:fullscreen', (on) => {
    if (!win) return false;
    win.setFullScreen(typeof on === 'boolean' ? on : !win.isFullScreen());
    return win.isFullScreen();
  });
  handle('app:theme', (theme) => { nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark'; });
  handle('app:keepAwake', (on) => { wantAwake = !!on; applyAwake(); });
  handle('app:power', () => onBattery());
  handle('app:open', (url) => {
    const u = new URL(String(url));
    if (u.protocol !== 'https:') throw new Error('Only https links can be opened.');
    return shell.openExternal(u.toString());
  });

  handle('cf:contests', async () => (await CONTEST_SOURCES.cf()).filter((c) => c.start > Date.now()).sort((a, b) => a.start - b.start));
  handle('contests:all', async (only) => {
    // Tests: a fixed list instead of the internet (NIGHTDESK_CONTESTS=<json file>).
    if (SHOTS && process.env.NIGHTDESK_CONTESTS) {
      const fx = JSON.parse(fs.readFileSync(process.env.NIGHTDESK_CONTESTS, 'utf8'));
      const keys = Array.isArray(only) ? only : Object.keys(CONTEST_SOURCES);
      return { list: fx.list.filter((c) => keys.includes(c.platform)), errors: Object.fromEntries(Object.entries(fx.errors || {}).filter(([k]) => keys.includes(k))), fetched: keys };
    }

    return allContests(Array.isArray(only) ? only.map(String) : null);
  });
  handle('cf:user', async (handleName) => {
    if (!/^[\w.-]{1,40}$/.test(String(handleName))) throw new Error('That does not look like a Codeforces handle.');
    const [u] = await cfApi('user.info', { handles: handleName });
    return { handle: u.handle, rating: u.rating || 0, maxRating: u.maxRating || 0, rank: u.rank || 'unrated' };
  });

  // Public activity calendars for the Study tab. No keys; only the username/handle is sent.
  handle('gh:contrib', async (user) => {
    if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(String(user))) throw new Error('That does not look like a GitHub username.');
    const res = await net.fetch(`https://github.com/users/${encodeURIComponent(user)}/contributions`, { headers: { 'User-Agent': 'Mozilla/5.0 StudyHabitat' } });
    if (res.status === 404) throw new Error(`GitHub user "${user}" not found.`);
    if (!res.ok) throw new Error(`GitHub is not responding (${res.status}).`);
    const html = await res.text();
    const counts = {};
    for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
      const n = /^(\d+) contribution/.exec(m[2].trim());
      counts[m[1]] = n ? +n[1] : 0;
    }
    const days = {};
    for (const m of html.matchAll(/<td\b[^>]*>/g)) {
      const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(m[0]), id = /\bid="([^"]+)"/.exec(m[0]), lvl = /data-level="(\d)"/.exec(m[0]);
      if (!date) continue;
      const c = id && counts[id[1]] != null ? counts[id[1]] : lvl ? +lvl[1] : 0;
      if (c) days[date[1]] = c;
    }
    if (!html.includes('data-date=')) throw new Error('Could not read the GitHub calendar.');
    return days;
  });
  handle('cf:activity', async (handleName) => {
    if (!/^[\w.-]{1,40}$/.test(String(handleName))) throw new Error('That does not look like a Codeforces handle.');
    const subs = await cfApi('user.status', { handle: handleName, from: 1, count: 10000 });
    return subs.map((s) => [s.creationTimeSeconds, s.verdict === 'OK' ? 1 : 0]);
  });

  // Fresh quotes from free public sources (no key, nothing about the user is sent).
  handle('quotes:fetch', async () => {
    const clean = (list) => list
      .map(([q, a]) => [String(q || '').trim(), String(a || '').trim()])
      .filter(([q, a]) => q.length > 10 && q.length <= 180 && a && a !== 'zenquotes.io');
    try {
      const res = await net.fetch('https://zenquotes.io/api/quotes');
      const out = clean((await res.json()).map((x) => [x.q, x.a]));
      if (out.length) return out;
    } catch {}
    const res = await net.fetch('https://dummyjson.com/quotes/random/10');
    return clean((await res.json()).map((x) => [x.quote, x.author]));
  });

  // Saves a pasted or dropped image once (named by its content) and copies it to the Documents backup.
  handle('notes:saveImage', (bytes, type) => {
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[type];
    if (!ext) throw new Error('Unsupported image type.');
    const buf = Buffer.from(bytes);
    if (!buf.length || buf.length > 25 * 1024 * 1024) throw new Error('Image is empty or over 25 MB.');
    const name = crypto.createHash('sha1').update(buf).digest('hex') + '.' + ext;
    fs.mkdirSync(noteImagesDir(), { recursive: true });
    const out = path.join(noteImagesDir(), name);
    if (!fs.existsSync(out)) { fs.writeFileSync(out + '.tmp', buf); fs.renameSync(out + '.tmp', out); }
    const mirror = db.mirrorFolder();
    if (mirror) { try { const md = path.join(mirror, 'notes-images'); fs.mkdirSync(md, { recursive: true }); if (!fs.existsSync(path.join(md, name))) fs.copyFileSync(out, path.join(md, name)); } catch (err) { logError('image mirror', err); } }
    return 'ndimg://img/' + name;
  });
  // Board attachments: saved once (named by content), mirrored, and opened in the PC's own app.
  handle('notes:saveFile', (bytes, fileName) => {
    const ext = (/\.([a-z0-9]{1,5})$/i.exec(String(fileName)) || [])[1];
    if (!ext || !NOTE_FILE_EXT.includes(ext.toLowerCase())) throw new Error(`Only ${NOTE_FILE_EXT.join(', ')} files can be added.`);
    const buf = Buffer.from(bytes);
    if (!buf.length || buf.length > 50 * 1024 * 1024) throw new Error('File is empty or over 50 MB.');
    const name = crypto.createHash('sha1').update(buf).digest('hex') + '.' + ext.toLowerCase();
    fs.mkdirSync(noteImagesDir(), { recursive: true });
    const out = path.join(noteImagesDir(), name);
    if (!fs.existsSync(out)) { fs.writeFileSync(out + '.tmp', buf); fs.renameSync(out + '.tmp', out); }
    const mirror = db.mirrorFolder();
    if (mirror) { try { const md = path.join(mirror, 'notes-images'); fs.mkdirSync(md, { recursive: true }); if (!fs.existsSync(path.join(md, name))) fs.copyFileSync(out, path.join(md, name)); } catch (err) { logError('file mirror', err); } }
    return name;
  });
  handle('notes:openFile', async (name) => {
    if (!NOTE_FILE_NAME.test(String(name))) throw new Error('Unknown file.');
    let file = path.join(noteImagesDir(), name);
    const mirror = db.mirrorFolder();
    if (!fs.existsSync(file) && mirror) file = path.join(mirror, 'notes-images', name);
    if (!fs.existsSync(file)) throw new Error('That file is missing from this PC.');
    if (SHOTS) return file; // tests: do not open other apps
    const err = await shell.openPath(file);
    if (err) throw new Error(err);
    return file;
  });

  handle('todoist:status', () => todoist.status());
  handle('todoist:connect', (t) => todoist.connect(t));
  handle('todoist:disconnect', () => todoist.disconnect());
  handle('todoist:tasks', () => todoist.tasks());
  handle('todoist:close', (id) => todoist.close(id));

  handle('pet:desktop', (on) => setDesktopPet(!!on));
  registerPetIpc();

  handle('alarm:show', (data) => showAlarm(data));
  handle('alarm:hide', () => closeAlarm());
  handle('alarm:action', (action) => closeAlarm(action === 'snooze' ? 'snooze' : 'stop'));
  ipcMain.handle('alarm:data', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    return { ok: true, data: { ...alarmData, img: (w && w.alarmImg) || '' } };
  });

  handle('spotify:status', () => spotify.status());
  handle('spotify:connect', (clientId) => spotify.connect(clientId));
  handle('spotify:disconnect', () => spotify.disconnect());
  handle('spotify:now', () => spotify.now());
  handle('spotify:control', (action) => spotify.control(action));

  handle('gcal:status', () => gcal.status());
  handle('gcal:connect', (creds) => gcal.connect(creds));
  handle('gcal:disconnect', () => gcal.disconnect());
  handle('gcal:list', (from, to) => gcal.list(from, to));
  handle('gcal:create', (ev) => gcal.create(ev));
  handle('gcal:update', (calendarId, id, ev) => gcal.update(calendarId, id, ev));
  handle('gcal:remove', (calendarId, id) => gcal.remove(calendarId, id));
}

// A second launch hands its arguments to the running copy (second-instance) and exits. That is how
// the installer's --quit request reaches the running app.
const firstCopy = SHOTS || app.requestSingleInstanceLock();
if (!firstCopy || process.argv.includes('--quit')) {
  app.quit();
} else {
  moveOldData();
  app.on('second-instance', (_e, argv) => {
    if (argv.includes('--quit')) { quitting = true; app.quit(); return; }
    showWindow();
    // --view=<tab> opens that tab, for example: StudyHabitat.exe --view=study
    const v = argv.map((x) => /^--view=([a-z]+)$/.exec(x)).find(Boolean);
    if (v && win) win.webContents.send('app:view', v[1]);
  });
  app.on('will-quit', () => db.close());
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => app.quit());

  app.whenReady().then(() => {
    // Note images: served from the data folder, or from the Documents copy if the local file is gone.
    protocol.handle('ndimg', (req) => {
      const name = new URL(req.url).pathname.slice(1);
      if (!NOTE_IMG_NAME.test(name)) return new Response('', { status: 404 });
      let file = path.join(noteImagesDir(), name);
      const mirror = db.mirrorFolder();
      if (!fs.existsSync(file) && mirror && fs.existsSync(path.join(mirror, 'notes-images', name))) file = path.join(mirror, 'notes-images', name);
      return fs.existsSync(file) ? net.fetch(pathToFileURL(file).toString()) : new Response('', { status: 404 });
    });
    loadPrefs();
    applyMirror();
    // After the PC wakes up: ring alarms that came due while it slept, refresh calendars.
    powerMonitor.on('resume', () => { if (win && !win.isDestroyed()) win.webContents.send('app:resume'); });
    // Plugged in or unplugged: the page goes lighter on battery (when the battery saver is on).
    const sendPower = () => { if (win && !win.isDestroyed()) win.webContents.send('app:power', onBattery()); };
    powerMonitor.on('on-battery', sendPower);
    powerMonitor.on('on-ac', sendPower);
    syncLoginItem();
    registerIpc();
    const tools = focusTools({ app, getWin: () => (win && !win.isDestroyed() ? win : null), prefs, savePrefs, handle, logError, SHOTS, showWindow, preload: path.join(__dirname, 'preload.js'), srcDir: path.join(__dirname, 'src') });
    updates({ getWin: () => (win && !win.isDestroyed() ? win : null), prefs, savePrefs, handle, logInfo, logError, isTest: !!SHOTS,
      beforeInstall: () => { quitting = true; } });
    createWindow();
    // A copy of the database every day, even if the app runs for days without restarting.
    setTimeout(() => db.backupIfDue(), 60000); // first check a minute after start, then every 30 min
    setInterval(() => db.backupIfDue(), 30 * 60000);
    if (!SHOTS) createTray();
    tools.start();
  });
}
