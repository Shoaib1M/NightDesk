'use strict';
// The desktop pet window: draws whatever state the main StudyHabitat window sends, and can be dragged.
// The drag itself is done by the main process (it follows the real cursor), so it works on any
// monitor and scaling; this page only says when a drag starts and ends.
const cv = document.getElementById('cv'), say = document.getElementById('say');
let st = null, blink = false, drag = null, walk = { on: false, flip: false }, up = false, zz = 0, drawn = '';

function paint() {
  if (!st) return;
  cv.style.width = PET_W * st.scale + 'px';
  cv.style.height = PET_H * st.scale + 'px';
  document.body.className = [st.cls, walk.on ? 'walking' : '', walk.flip ? 'flip' : '', up ? 'up' : '', st.cls === 'sleep' && zz ? 'z' + zz : ''].join(' ');
  // Redraw the sprite only when it changed (each redraw goes to the GPU).
  const key = JSON.stringify([st.look, st.closed || blink, st.sad]);
  if (key !== drawn) { drawn = key; drawPet(cv.getContext('2d'), st.look, { closed: st.closed || blink, sad: st.sad }); }
  say.hidden = !st.bubble;
  say.textContent = st.bubble || '';
  think.hidden = !st.think;
  if (think.textContent !== (st.think || '')) think.textContent = st.think || '';
}
// The thought bubble says what the pet needs; clicking it opens the Pet tab.
const think = document.getElementById('think');
think.addEventListener('click', () => window.api.pet.click());
window.api.pet.onState((s) => { st = s; paint(); });
window.api.pet.onWalk((w) => { walk = { on: !!w.on, flip: w.on ? !!w.flip : walk.flip }; paint(); });
// Bob and blink: a few frames a second (slower on battery), nothing at all while asleep in the dark.
const BOB_MS = { idle: 1200, sad: 2000, work: 420, sleep: 2000 };
(function bob() {
  const cls = (st && st.cls) || 'idle';
  if (cls !== 'cheer') { up = !up; zz = (zz + 1) % 4; blink = !blink && Math.random() < 0.08; paint(); }
  const ms = walk.on ? 200 : (BOB_MS[cls] || 1200) * (st && st.slow ? 1.6 : 1);
  setTimeout(bob, ms);
})();


function endDrag(click) {
  const d = drag; drag = null;
  if (!d) return;
  window.api.pet.dragEnd();
  if (click && !d.moved) window.api.pet.click();
}
cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  drag = { x: e.screenX, y: e.screenY, moved: false };
  try { cv.setPointerCapture(e.pointerId); } catch {}
  window.api.pet.dragStart();
});
cv.addEventListener('pointermove', (e) => {
  if (drag && Math.abs(e.screenX - drag.x) + Math.abs(e.screenY - drag.y) > 5) drag.moved = true;
});
cv.addEventListener('pointerup', () => endDrag(true));
cv.addEventListener('pointercancel', () => endDrag(false));
cv.addEventListener('lostpointercapture', () => endDrag(false));
addEventListener('blur', () => endDrag(false));

// Clicks go through the empty part of this window to whatever is behind it. The main process keeps
// the window click-through and still forwards mouse moves here; while the cursor is over a drawn
// pixel of the pet (or a drag is under way) the window takes clicks.
let hit = false;
function onPet(x, y) {
  const r = cv.getBoundingClientRect();
  if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return false;
  let px = Math.floor(((x - r.left) / r.width) * cv.width);
  const py = Math.floor(((y - r.top) / r.height) * cv.height);
  if (walk.flip) px = cv.width - 1 - px; // the sprite is mirrored on screen while walking left
  const g = cv.getContext('2d');
  // A one-pixel margin round the pet, so the edge of its outline is easy to grab.
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const ax = px + dx, ay = py + dy;
    if (ax >= 0 && ay >= 0 && ax < cv.width && ay < cv.height && g.getImageData(ax, ay, 1, 1).data[3] > 40) return true;
  }
  return false;
}
function setHit(on) { if (on !== hit) { hit = on; window.api.pet.hit(on); } }
function onThink(x, y) {
  if (think.hidden) return false;
  const r = think.getBoundingClientRect();
  return x >= r.left - 2 && x < r.right + 2 && y >= r.top - 2 && y < r.bottom + 2;
}
addEventListener('mousemove', (e) => setHit(!!drag || onPet(e.clientX, e.clientY) || onThink(e.clientX, e.clientY)));
// The same check, driven by the main process every 50 ms, so a still cursor is noticed too.
window.api.pet.onCursor((p) => setHit(!!drag || onPet(p.x, p.y) || onThink(p.x, p.y)));
window.__thinkAt = onThink; // tests
document.addEventListener('mouseleave', () => { if (!drag) setHit(false); });
window.__petHitAt = onPet; // tests
