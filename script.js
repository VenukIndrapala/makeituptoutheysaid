(() => {
  'use strict';

  const START_ON = false;              // true = page opens with the light on and the bear about to peek
  const root = document.documentElement;
  const svg = document.getElementById('scene');
  const $ = (id) => document.getElementById(id);
  const cord = $('cord'), cordLine = $('cordLine'), cordHit = $('cordHit');
  const ball = $('cordBall'), hitBall = $('cordHitBall');
  const bear = $('bear'), bearShift = $('bearShift'), armShift = $('armShift');
  const doorEdge = $('doorEdge'), doorBody = $('doorBody'), doorShade = $('doorShade');
  const rays = $('rays'), hint = $('hint');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const card = $('card'), pwForm = $('pwForm'), pw = $('pw'), pwMsg = $('pwMsg'), nextScene = $('nextScene');
  const UNLOCK_URL = 'https://script.google.com/macros/s/AKfycbwoR_jPXgX85zxfUcxW-Hods-urIJgwwTU4sQ1On7srq8g_zVMqDZVLzQ2qSdIUpcNQ/exec';   // same .../exec link used in visitlog.js
  let checking = false;
  let unlocked = false;

  const ANCHOR = { x: 130, y: 141 };  // where the cord leaves the bulb cap
  const REST = { x: 130, y: 204 };    // resting position of the cord's ball
  const BEAR_HIDDEN = 100, ARM_HIDDEN = 80;

  /* ---------- helpers ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t * t;
  const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let seq = 0; // bumping this cancels any running bear sequence
  const wait = (ms, id) => new Promise((r) => setTimeout(() => r(id === undefined || id === seq), ms));
  const tween = (ms, ease, update, id) => new Promise((resolve) => {
    const t0 = performance.now();
    (function step(now) {
      if (id !== undefined && id !== seq) return resolve(false);
      const p = Math.min(1, (now - t0) / ms);
      update(ease(p));
      p < 1 ? requestAnimationFrame(step) : resolve(true);
    })(t0);
  });

  /* ---------- state ---------- */
  const state = { on: true };
  const crit = { bearX: BEAR_HIDDEN, armX: ARM_HIDDEN, armY: 0, door: 0 };
  let busy = false;      // true while the paw or a tap is acting on the cord
  let drag = null;       // active pointer drag
  let pullY = null;      // forced pull distance (tap / paw)

  const renderCritters = () => {
  bearShift.setAttribute('transform', `translate(${crit.bearX} 0)`);
  armShift.setAttribute('transform', `translate(${crit.armX} ${crit.armY})`);
  const t = crit.door;                       // 0 = closed, 1 = open
  doorEdge.setAttribute('width', 6 * t);
  doorBody.setAttribute('x', 183 + 6 * t);
  doorBody.setAttribute('width', 150 - 6 * t);
  doorShade.setAttribute('x', 183 + 6 * t);
  doorShade.setAttribute('width', 12 * t);
};

  /* ---------- cord physics ---------- */
  let bx = REST.x, by = REST.y, vx = 0, vy = 0;
  let wa = 0, wp = 0;           // wiggle amplitude / phase
  let dragTarget = { x: REST.x, y: REST.y };

  function frame(now) {
    const dt = Math.min(0.033, (now - frame.last) / 1000 || 0.016);
    frame.last = now;

    let tx = REST.x, ty = REST.y, stiff = false;
    if (drag) { tx = dragTarget.x; ty = dragTarget.y; stiff = true; }
    else if (pullY !== null) { ty = REST.y + pullY; stiff = true; }
    const k = stiff ? 420 : 170, c = stiff ? 30 : 7;

    vx += ((tx - bx) * k - vx * c) * dt;
    vy += ((ty - by) * k - vy * c) * dt;
    bx += vx * dt; by += vy * dt;
    wa *= Math.exp(-2.1 * dt);
    wp += dt * 13;

    const N = 18, pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      pts.push([
        lerp(ANCHOR.x, bx, s) + wa * s * Math.sin(s * 6.6 - wp),
        lerp(ANCHOR.y, by, s),
      ]);
    }
    let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
    for (let i = 1; i < N; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
    }
    const end = pts[N];
    d += ` L${end[0].toFixed(2)} ${end[1].toFixed(2)}`;
    cordLine.setAttribute('d', d);
    cordHit.setAttribute('d', d);
    for (const b of [ball, hitBall]) { b.setAttribute('cx', end[0]); b.setAttribute('cy', end[1]); }
    requestAnimationFrame(frame);
  }
  frame.last = performance.now();

  /* ---------- password card ---------- */
  function showCard(open) {
    card.classList.toggle('is-open', open);
    card.inert = !open;
    if (!open) { pw.value = ''; pwMsg.textContent = ''; pw.blur(); }
  }
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (checking || !pw.value) return;
    checking = true;
    pwMsg.textContent = 'Checking…';
    try {
      const res = await fetch(UNLOCK_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'unlock', password: pw.value })
      });
      const r = await res.json();
      if (r.ok) {
        unlocked = true;
        seq++;                          // stop the bear
        showCard(false);                // also clears the typed password
        nextScene.classList.add('is-on');
        nextScene.setAttribute('aria-hidden', 'false');
        // the scene arrives from the server only now; show it once the screen has faded to black
setTimeout(() => {
  const frame = document.createElement('iframe');
  frame.className = 'scene-frame';
  frame.title = 'Surprise';
  frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  frame.srcdoc = r.scene || '';
  nextScene.appendChild(frame);
}, 900);
      } else {
        pwMsg.textContent = r.locked ? 'Too many tries. Try again later.' : 'Wrong password';
        pwForm.classList.remove('is-shaking'); void pwForm.offsetWidth; pwForm.classList.add('is-shaking');
        pw.select();
      }
    } catch (err) {
      pwMsg.textContent = "Can't reach the server. Try again.";
    } finally {
      checking = false;
    }
  });

  /* ---------- light on / off ---------- */
  function buildRays() {
    for (let a = -180; a <= 0; a += 22.5) {
      const r = (a * Math.PI) / 180, ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('x1', 130 + Math.cos(r) * 43); ln.setAttribute('y1', 60 + Math.sin(r) * 43);
      ln.setAttribute('x2', 130 + Math.cos(r) * 56); ln.setAttribute('y2', 60 + Math.sin(r) * 56);
      rays.appendChild(ln);
    }
  }
  const flash = () => rays.animate(
    [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)', offset: .35 }, { opacity: 0, transform: 'scale(1.25)' }],
    { duration: 650, easing: 'ease-out' });

  function retract() {
  const b0 = crit.bearX, a0 = crit.armX, y0 = crit.armY, d0 = crit.door;
  pullY = null;
  bear.dataset.mood = 'curious';
  tween(650, easeInOut, (p) => {
    crit.bearX = lerp(b0, BEAR_HIDDEN, p); crit.armX = lerp(a0, ARM_HIDDEN, p); crit.armY = lerp(y0, 0, p);
    renderCritters();
  }).then(() => { busy = false; });
  // the door shuts once the paw has pulled back
  wait(350).then(() => tween(450, easeIn, (p) => { crit.door = lerp(d0, 0, p); renderCritters(); }));
}

  function setLight(next) {
    if (state.on === next) return;
    state.on = next;
    root.dataset.on = String(next);
    cord.setAttribute('aria-checked', String(next));
    themeMeta.setAttribute('content', next ? '#ecd6a5' : '#26343e');
    hint.classList.add('is-hidden');
    wa = 11; wp = 0;                 // cord squiggle
    const id = ++seq;                // cancel any running bear sequence
    showCard(next);                  // card is only there while the light is on
    if (next) { flash(); runBear(id); } else { retract(); }
  }

  /* ---------- the bear ---------- */
  // animate one value in `crit` (bearX, armX, armY, door) to a target
  const tweenTo = (prop, to, ms, ease, id, onUpdate) => {
    const from = crit[prop];
    return tween(ms, ease, (p) => {
      crit[prop] = lerp(from, to, p);
      if (onUpdate) onUpdate();
      renderCritters();
    }, id);
  };

  async function runBear(id) {
  if (!(await wait(1500, id))) return;
  if (!(await tweenTo('door', 0.4, 400, easeOut, id))) return;       // door cracks open
  if (!(await wait(350, id))) return;
  if (!(await tweenTo('door', 1, 500, easeInOut, id))) return;       // door swings open
  if (!(await wait(250, id))) return;
  bear.dataset.mood = 'curious';
  if (!(await tweenTo('bearX', 62, 700, easeOut, id))) return;         // ear peeks out
  if (!(await wait(450, id))) return;
  if (!(await tweenTo('bearX', 22, 500, easeOut, id))) return;         // head and eye show
  if (!(await wait(700, id))) return;
  bear.dataset.mood = 'grumpy';
  if (!(await tweenTo('bearX', 0, 450, easeOut, id))) return;          // leans out, mouth shows
    if (!(await wait(1800, id))) return;
    bear.dataset.mood = 'curious';
    if (!(await tweenTo('bearX', BEAR_HIDDEN, 800, easeIn, id))) return; // ducks back
    if (!(await wait(600, id))) return;

    busy = true;                                                         // paw reaches for the cord
    if (!(await tweenTo('armX', 0, 750, easeOut, id))) return;
    if (!(await wait(250, id))) return;
    if (!(await tweenTo('armY', 38, 450, easeInOut, id, () => { pullY = crit.armY; }))) return;
    setLight(false);                                                     // light off, paw retracts
  }

  /* ---------- pointer / keyboard ---------- */
  const toSvg = (e) => {
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };
  function updateDrag(e) {
    const p = toSvg(e);
    const dx = clamp(p.x - REST.x, -28, 28), dy = clamp(p.y - REST.y, -8, 64);
    dragTarget = { x: REST.x + dx, y: REST.y + dy };
    drag.maxPull = Math.max(drag.maxPull, dy);
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
  }
  async function tapPull() {
    if (busy || unlocked) return;
    busy = true; pullY = 32;
    await wait(150);
    setLight(!state.on);
    pullY = null; busy = false;
  }

  cord.addEventListener('pointerdown', (e) => {
    if (busy || unlocked) return;
    e.preventDefault();
    cord.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, maxPull: 0 };
    document.body.classList.add('is-dragging');
    updateDrag(e);
  });
  cord.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) updateDrag(e); });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { moved, maxPull } = drag;
    drag = null;
    document.body.classList.remove('is-dragging');
    if (!moved) tapPull();
    else if (maxPull >= 22) setLight(!state.on);
  };
  cord.addEventListener('pointerup', release);
  cord.addEventListener('pointercancel', release);
  cord.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapPull(); }
  });

  /* ---------- start ---------- */
  buildRays();
  renderCritters();
  requestAnimationFrame(frame);
  if (START_ON) {
    wa = 11;
    setTimeout(() => showCard(true), 400);
    runBear(seq);
  } else {
    state.on = false;
    root.dataset.on = 'false';
    cord.setAttribute('aria-checked', 'false');
    themeMeta.setAttribute('content', '#26343e');
  }
})();
