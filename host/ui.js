// The heads-up display and the menus: two streaks of light for health and stamina in the top right corner,
// a wheel for changing animal, and the character screen. The game calls in here from host/game.js.
// Words and light come from the Blood module (hud.blood); this file lays them out and listens to the hands.
const WildsUI = env => {
  const { gl, x, alloc, canvas, cam, sound, sparks } = env;
  const HEAD = 32, SLOT = 30, MAXE = 24, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const title = () => (window.wilds && window.wilds.title) || { phase: 'play', hud: 1 };
  const playing = () => title().phase === 'play';

  // ---- The streaks -------------------------------------------------------------------------------------
  const textAt = alloc(16384);
  const text = n => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n));
  const prog = gl.createProgram();
  for (const [t, id] of [[gl.VERTEX_SHADER, 0], [gl.FRAGMENT_SHADER, 1]]) {
    const s = gl.createShader(t); gl.shaderSource(s, text(x.wilds_hud_shader(id, textAt, 16384))); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('hud shader ' + id + ': ' + gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('hud link: ' + gl.getProgramInfoLog(prog));
  const loc = {}; for (const n of ['uArc', 'uView', 'uFill', 'uHue']) loc[n] = gl.getUniformLocation(prog, n);
  const vao = gl.createVertexArray();

  // Safe areas of phones with notches, read from the page's style.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);width:0;height:0';
  document.body.appendChild(probe);
  let safe = [0, 0];
  const measure = () => { const r = probe.getBoundingClientRect(); safe = [Math.max(0, innerWidth - r.right), Math.max(0, r.top)]; };
  measure(); addEventListener('resize', measure);

  // Where the streaks sit, in CSS pixels: the same numbers place the drawing and the spot a finger can press.
  const place = cw => {
    const len = clamp(cw * .2, 150, 300), s = len / 240, m = clamp(cw * .024, 14, 32);
    return { len, s, right: cw - m - safe[0], top: m + safe[1] + 8 * s };
  };
  const ghost = [{ v: 1, hold: 0 }, { v: 1, hold: 0 }];
  let hudAt = 0, busy = false, view = 'none', open = 0;
  const trail = (g, v, dt) => {
    if (v >= g.v) { g.v = v; g.hold = .3; } else if (g.hold > 0) g.hold -= dt; else g.v = Math.max(v, g.v - dt * .6);
    return g.v;
  };
  const hud = (w, h, U) => {
    const strength = (busy ? 0 : 1) * clamp(title().hud, 0, 1) * (1 - open);
    const now = performance.now() / 1000, dt = Math.min(.1, now - hudAt); hudAt = now;
    const hp = U[96], st = U[97], time = U[35];
    const g0 = trail(ghost[0], hp, dt), g1 = trail(ghost[1], st, dt);
    if (strength <= .004) return;
    const k = w / (canvas.clientWidth || w), p = place(w / k), u = p.s * k;
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform4f(loc.uView, w, h, time, strength);
    const low = hp < .3 ? .5 + .5 * Math.sin(time * 9) : 0, hurt = U[100];
    const streaks = [
      { y: p.top * k, len: p.len * k, thick: 5.2 * u, bow: 17 * u, fill: hp, was: g0, seed: 1, n: 760, hue: [1 + .6 * hurt, .16 + .1 * low + .5 * hurt, .14 + .5 * hurt] },
      { y: p.top * k + 15 * u, len: p.len * k * .76, thick: 3.6 * u, bow: 12 * u, fill: st, was: g1, seed: 2, n: 520, hue: [1, .66, .12] },
    ];
    for (let pass = 0; pass < 2; pass++) {
      // First a soft darkness behind them, so they read against a bright sky; then their light.
      if (pass) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
      for (const b of streaks) {
        gl.uniform4f(loc.uArc, p.right * k, b.y, b.len, b.thick);
        gl.uniform4f(loc.uFill, pass ? b.fill : 1, pass ? b.was : 1, b.seed, pass);
        gl.uniform4f(loc.uHue, b.hue[0], b.hue[1], b.hue[2], b.bow);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pass ? b.n : 260);
      }
    }
    gl.blendFunc(gl.ONE, gl.ONE);
  };
  const inHud = (cx, cy) => { const p = place(innerWidth); return cx > p.right - p.len - 16 && cy < p.top + 46 * p.s + 16; };

  // ---- What the game knows ---------------------------------------------------------------------------
  const U = () => env.uni(), S = () => env.state();
  const count = x.wilds_species();
  const sheets = [];
  const sheet = k => {
    if (sheets[k]) return sheets[k];
    const lines = text(x.wilds_sheet(k, textAt, 16384)).split('\n').filter(Boolean);
    const facts = lines.filter(l => l[0] !== '+');
    return sheets[k] = {
      name: facts[0] || 'Unknown', way: facts[1] || '', length: +facts[2] || 1, height: +facts[3] || 1, pace: +facts[4] || 0, dash: +facts[5] || 0,
      abilities: lines.filter(l => l[0] === '+').map(l => { const [name, what, button] = l.slice(1).split('|'); return { name, what, button }; }),
    };
  };
  const unlocked = k => ((U()[106] | 0) >> k) & 1;
  const kindNow = () => U()[108] | 0;
  let want = null;
  const become = k => { if (unlocked(k) && k !== kindNow()) want = k; };

  // Portraits: each animal drawn once, small, where the player stands.
  const portraits = [], paper = document.createElement('canvas'); paper.width = paper.height = 160;
  const portrait = k => {
    if (portraits[k] || !env.draw || (env.kinds && !env.kinds[k])) return;
    const s = S(), keep = s.slice(), c = { ...cam }, cw = canvas.width, ch = canvas.height, f = sheet(k);
    for (let i = 1; i < MAXE; i++) s[HEAD + i * SLOT] = 0;
    s[HEAD + 1] = k; s[14] = -1; s[HEAD + 15] = 0; s[HEAD] = 1;
    cam.yaw = s[HEAD + 8] + Math.PI - .5; cam.pitch = -.04; cam.reach = Math.max(f.length, f.height) * 1.75 + .5; cam.free = false;
    busy = true;
    try { canvas.width = canvas.height = 160; env.draw(160, 160); paper.getContext('2d').drawImage(canvas, 0, 0); portraits[k] = paper.toDataURL('image/jpeg', .86); }
    catch (e) { console.error('portrait', e); portraits[k] = ''; }
    busy = false; s.set(keep); Object.assign(cam, c); canvas.width = cw; canvas.height = ch;
  };

  // ---- The page -----------------------------------------------------------------------------------------
  const ICON = {
    attack: '<path d="M6 22 20 6M10 24 24 10M4 16 14 4"/>',
    dodge: '<path d="M3 10h13a4 4 0 1 0-4-4M3 15h19a4 4 0 1 1-4 4M3 20h9"/>',
    sprint: '<path d="m5 7 7 7-7 7M13 7l7 7-7 7"/>',
    jump: '<path d="M4 23C6 9 16 6 23 12M23 12l-6-.5M23 12l-1.2-5.8"/>',
  };
  const KEYS = {
    keys: { attack: 'Left click', dodge: 'Right click', sprint: 'Shift', jump: 'Space' },
    pad: { attack: 'X', dodge: 'B', sprint: 'LT', jump: 'A' },
    touch: { attack: 'Tap', dodge: '', sprint: '', jump: '' },
  };
  const root = document.createElement('div'); root.className = 'ui'; root.id = 'ui'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <div class="ui-veil"></div>
    <section class="ui-sheet" role="dialog" aria-label="Your animal">
      <p class="ui-eyebrow">Your animal</p>
      <h1 class="ui-name" data-ui="name"></h1>
      <p class="ui-sub"><span>Level <b data-ui="level"></b></span><span data-ui="way"></span></p>
      <div class="ui-xp" role="progressbar" aria-label="Progress to the next level"><i data-ui="xp"></i></div>
      <p class="ui-note" data-ui="xpn"></p>
      <div class="ui-vitals">
        <div class="ui-vital" style="--c:var(--red)"><span>Health</span><em data-ui="hpn"></em><u><i data-ui="hp"></i></u></div>
        <div class="ui-vital" style="--c:var(--gold)"><span>Stamina</span><em data-ui="stn"></em><u><i data-ui="st"></i></u></div>
      </div>
      <ul class="ui-abilities" data-ui="abilities"></ul>
      <dl class="ui-facts" data-ui="facts"></dl>
    </section>
    <footer class="ui-foot" data-ui="foot"></footer>
    <button class="ui-close" data-ui="close" aria-label="Back to the game"><svg viewBox="0 0 18 18"><path d="M3 3l12 12M15 3 3 15"/></svg></button>
    <section class="ui-controls" data-ui="controls" role="dialog" aria-label="Controls"><div>
      <h2>Controls</h2>
      <table>
        <tr><th></th><th>Keyboard and mouse</th><th>Controller</th><th>Touch</th></tr>
        <tr><td>Move</td><td>W A S D</td><td>Left stick</td><td>Drag on the left half</td></tr>
        <tr><td>Look</td><td>Mouse, or arrow keys</td><td>Right stick</td><td>Drag on the right half</td></tr>
        <tr><td>Strike</td><td>Left click, J or F</td><td>X or RT</td><td>Tap on the right half</td></tr>
        <tr><td>Dodge</td><td>Right click, Q or E</td><td>B or RB</td><td></td></tr>
        <tr><td>Sprint</td><td>Shift</td><td>LT, LB or press the left stick</td><td></td></tr>
        <tr><td>Leap</td><td>Space</td><td>A</td><td></td></tr>
        <tr><td>Change animal</td><td>Hold Tab, point, let go</td><td>Hold Y, point with a stick, let go</td><td>Press and hold the two streaks, slide, let go</td></tr>
        <tr><td>Your animal</td><td>C</td><td>Start</td><td>Tap the two streaks</td></tr>
      </table>
    </div></section>
    <div class="ui-wheel" data-ui="wheel" role="dialog" aria-label="Change animal"></div>`;
  document.body.appendChild(root);
  const el = {}; root.querySelectorAll('[data-ui]').forEach(n => el[n.dataset.ui] = n);
  let device = 'keys', shownKind = -1, shownDevice = '', fresh = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const render = () => {
    const u = U(), k = kindNow(), f = sheet(k);
    if (k !== shownKind || device !== shownDevice) {
      shownKind = k; shownDevice = device;
      el.name.textContent = f.name; el.way.textContent = f.way;
      el.abilities.innerHTML = f.abilities.map(a => `<li><svg viewBox="0 0 28 28" aria-hidden="true">${ICON[a.button] || ''}</svg><b>${esc(a.name)}</b><span class="ui-key">${esc((KEYS[device] || KEYS.keys)[a.button] || '')}</span><p>${esc(a.what)}</p></li>`).join('');
      el.foot.innerHTML = device === 'touch' ? '' : `<button data-act="controls">${device === 'pad' ? '<span class="ui-key">X</span>' : '<span class="ui-key">H</span>'} Controls</button><button data-act="close">${device === 'pad' ? '<span class="ui-key">B</span>' : '<span class="ui-key">C</span>'} Back</button>`;
    }
    const s = S(), fact = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    el.level.textContent = u[99] | 0;
    el.xp.style.width = (clamp(u[98], 0, 1) * 100).toFixed(1) + '%';
    el.xpn.textContent = `${Math.round(u[104])} of ${Math.round(u[105])} to level ${(u[99] | 0) + 1}`;
    el.hpn.textContent = `${Math.max(0, Math.ceil(u[109]))} / ${Math.round(u[110])}`; el.hp.style.width = (clamp(u[96], 0, 1) * 100).toFixed(1) + '%';
    el.stn.textContent = `${Math.round(clamp(u[97], 0, 1) * 100)} / 100`; el.st.style.width = (clamp(u[97], 0, 1) * 100).toFixed(1) + '%';
    el.facts.innerHTML = fact('Pace', f.pace.toFixed(1) + ' m/s') + fact('Flat out', f.dash.toFixed(1) + ' m/s') + fact('Length', f.length.toFixed(1) + ' m') + fact('Wins', s[5] | 0) + fact('Falls', s[6] | 0);
  };

  // ---- The wheel ----------------------------------------------------------------------------------------
  const wheel = { vec: [0, 0], pick: -1, by: '', at: 0, moved: false, hold: null };
  const wedge = (i, n) => {
    const a0 = -Math.PI / 2 + (i - .5) * TAU / n, a1 = a0 + TAU / n, gap = n > 1 ? .022 : 0, r0 = 62, r1 = 180;
    const pt = (r, a) => (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2), g0 = gap * 180 / r0, g1 = gap * 180 / r1, big = TAU / n > Math.PI ? 1 : 0;
    if (n === 1) return `M0 ${-r1}A${r1} ${r1} 0 1 1 -.01 ${-r1}ZM0 ${-r0}A${r0} ${r0} 0 1 0 .01 ${-r0}Z`;
    return `M${pt(r1, a0 + g1)}A${r1} ${r1} 0 ${big} 1 ${pt(r1, a1 - g1)}L${pt(r0, a1 - g0)}A${r0} ${r0} 0 ${big} 0 ${pt(r0, a0 + g0)}Z`;
  };
  const buildWheel = () => {
    const n = count, now = kindNow();
    let paths = '', faces = '';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * TAU / n, ok = unlocked(i), forming = ok && env.kinds && !env.kinds[i];
      const cx = 50 + 30.5 * Math.cos(a), cy = 50 + 30.5 * Math.sin(a), size = clamp(n <= 4 ? 25 : 150 / n, 13, 25);
      paths += `<path data-k="${i}" class="${ok ? '' : 'is-locked'}${i === now ? ' is-now' : ''}" d="${wedge(i, n)}" fill-rule="evenodd"/>`;
      faces += `<i data-k="${i}" class="${ok ? '' : 'is-locked'}${forming ? ' is-forming' : ''}" style="left:${cx.toFixed(2)}%;top:${cy.toFixed(2)}%;width:${size}%;${ok && portraits[i] ? `background-image:url(${portraits[i]})` : ''}">${ok ? (portraits[i] ? '' : esc(sheet(i).name[0])) : '?'}</i>`;
    }
    el.wheel.innerHTML = `<p class="ui-eyebrow">Your pack</p><div class="ui-ring"><svg viewBox="-200 -200 400 400" aria-hidden="true">${paths}</svg>${faces}<div class="ui-hub"><b data-w="name"></b><span data-w="note"></span></div></div><p class="ui-note" data-w="hint"></p>`;
    el.wheel.querySelector('[data-w=hint]').textContent = device === 'pad' ? 'Point with a stick, let go of Y to change' : device === 'touch' ? 'Slide to an animal and let go' : 'Point with the mouse or A and D, let go of Tab to change';
    point(-1);
  };
  const point = k => {
    wheel.pick = k;
    el.wheel.querySelectorAll('[data-k]').forEach(n => n.classList.toggle('is-on', +n.dataset.k === k));
    const name = el.wheel.querySelector('[data-w=name]'), note = el.wheel.querySelector('[data-w=note]'); if (!name) return;
    const shown = k < 0 ? kindNow() : k, ok = unlocked(shown);
    name.textContent = ok ? sheet(shown).name : 'Unknown';
    note.textContent = !ok ? 'Beat one to play as it' : env.kinds && !env.kinds[shown] ? 'Still forming' : shown === kindNow() ? 'You, now' : 'Let go to change';
  };
  const aim = () => {
    const [vx, vy] = wheel.vec, d = Math.hypot(vx, vy);
    if (d < 30) { if (wheel.pick !== -1 && wheel.by !== 'step') point(-1); return; }
    wheel.moved = true; wheel.by = '';
    const k = ((Math.round((Math.atan2(vy, vx) + Math.PI / 2) / (TAU / count)) % count) + count) % count;
    if (k !== wheel.pick) { point(k); sound.play(1, .25, 1.7); }
  };
  const step = d => { wheel.moved = true; wheel.by = 'step'; wheel.vec = [0, 0]; const from = wheel.pick < 0 ? kindNow() : wheel.pick; point(((from + d) % count + count) % count); sound.play(1, .25, 1.7); };

  // ---- Opening and closing ------------------------------------------------------------------------------
  let saved = null, orbit = 0, controls = false, quiet = 0;
  const show = v => {
    if (view === v || !playing()) return;
    if (view === 'none') saved = { yaw: cam.yaw, pitch: cam.pitch, reach: cam.reach };
    view = v; orbit = 0; controls = false; el.controls.classList.remove('on');
    root.classList.add('on'); root.classList.toggle('is-wheel', v === 'wheel'); root.classList.toggle('is-sheet', v === 'sheet'); root.setAttribute('aria-hidden', 'false');
    if (v === 'sheet') { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} shownKind = -1; render(); sound.play(7, .25, 1.5); }
    if (v === 'wheel') { wheel.vec = [0, 0]; wheel.moved = false; wheel.at = performance.now(); buildWheel(); sound.play(7, .2, 1.9); }
  };
  const hide = () => {
    if (view === 'none') return;
    view = 'none'; root.classList.remove('on', 'is-wheel', 'is-sheet'); root.setAttribute('aria-hidden', 'true'); el.controls.classList.remove('on'); controls = false;
    quiet = .15; canvas.focus();
  };
  const release = () => {
    if (view !== 'wheel') return;
    // A quick tap without pointing moves on to the next animal in the pack.
    if (!wheel.moved && performance.now() - wheel.at < 220) { for (let i = 1; i <= count; i++) { const k = (kindNow() + i) % count; if (unlocked(k)) { become(k); break; } } }
    else if (wheel.pick >= 0) become(wheel.pick);
    hide(); if (saved) { cam.yaw = saved.yaw; cam.pitch = saved.pitch; }
  };
  const toggleControls = () => { controls = !controls; el.controls.classList.toggle('on', controls); };

  // ---- Hands --------------------------------------------------------------------------------------------
  const stop = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  addEventListener('keydown', e => {
    if (e.code === 'F3' || e.code === 'Backquote') return;
    device = 'keys';
    if (!playing()) return;
    if (e.code === 'Tab') { stop(e); if (e.repeat) return; if (view === 'sheet') hide(); else if (view === 'none') { show('wheel'); wheel.hold = 'key'; } return; }
    if (view === 'none') { if (e.code === 'KeyC' && !e.repeat) { stop(e); show('sheet'); } return; }
    stop(e);
    if (e.repeat) return;
    if (view === 'wheel') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') step(-1); else if (e.code === 'KeyD' || e.code === 'ArrowRight') step(1);
      else if (e.code === 'Escape') { wheel.pick = -1; wheel.moved = true; release(); }
      return;
    }
    if (controls) { toggleControls(); return; }
    if (e.code === 'Escape' || e.code === 'KeyC') hide(); else if (e.code === 'KeyH') toggleControls();
  }, true);
  addEventListener('keyup', e => { if (e.code === 'Tab' && view === 'wheel' && wheel.hold === 'key') release(); }, true);
  addEventListener('blur', () => { if (view === 'wheel') { wheel.pick = -1; wheel.moved = true; release(); } });
  addEventListener('mousemove', e => {
    if (view !== 'wheel') return;
    if (document.pointerLockElement === canvas) { wheel.vec[0] = clamp(wheel.vec[0] + e.movementX * .6, -130, 130); wheel.vec[1] = clamp(wheel.vec[1] + e.movementY * .6, -130, 130); }
    else wheel.vec = [e.clientX - innerWidth / 2, e.clientY - innerHeight / 2];
    aim();
  }, true);
  // Pressing the streaks: a tap opens the character screen, a hold opens the wheel under the finger's lead.
  let press = null;
  const down = (id, cx, cy, e) => {
    if (view !== 'none' || !playing() || !inHud(cx, cy) || document.pointerLockElement === canvas) return false;
    stop(e); sound.wake();
    press = { id, timer: setTimeout(() => { if (press) { press.held = true; show('wheel'); wheel.hold = 'press'; } }, 260), held: false };
    return true;
  };
  const move = (cx, cy) => { if (press && press.held && view === 'wheel') { wheel.vec = [cx - innerWidth / 2, cy - innerHeight / 2]; aim(); } };
  const up = () => { if (!press) return; clearTimeout(press.timer); const held = press.held; press = null; if (held) release(); else show('sheet'); };
  addEventListener('touchstart', e => { device = 'touch'; for (const t of e.changedTouches) if (!press && down(t.identifier, t.clientX, t.clientY, e)) break; }, { capture: true, passive: false });
  addEventListener('touchmove', e => { if (!press) return; for (const t of e.changedTouches) if (t.identifier === press.id) { move(t.clientX, t.clientY); stop(e); } }, { capture: true, passive: false });
  const touchUp = e => { if (!press) return; for (const t of e.changedTouches) if (t.identifier === press.id) { stop(e); up(); break; } };
  addEventListener('touchend', touchUp, { capture: true, passive: false }); addEventListener('touchcancel', touchUp, { capture: true, passive: false });
  addEventListener('mousedown', e => { if (e.button === 0 && !press) down('mouse', e.clientX, e.clientY, e); }, true);
  addEventListener('mouseup', e => { if (press && press.id === 'mouse') { stop(e); up(); } }, true);
  // Inside the character screen: buttons, and dragging the picture to walk around the animal.
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-ui=close]'); if (!b) { if (controls) toggleControls(); return; }
    if (b.dataset.act === 'controls') toggleControls(); else hide();
  });
  let drag = null;
  const veil = root.querySelector('.ui-veil');
  veil.addEventListener('pointerdown', e => { if (view !== 'sheet') return; drag = { id: e.pointerId, x: e.clientX }; veil.setPointerCapture(e.pointerId); });
  veil.addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId) { orbit -= (e.clientX - drag.x) * .008; drag.x = e.clientX; } });
  const drop = e => { if (drag && drag.id === e.pointerId) drag = null; };
  veil.addEventListener('pointerup', drop); veil.addEventListener('pointercancel', drop);
  for (const t of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'wheel', 'contextmenu']) root.addEventListener(t, e => { if (t === 'contextmenu') e.preventDefault(); e.stopPropagation(); }, { passive: t !== 'contextmenu' });

  let padWas = 0;
  const pad = dt => {
    for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!g || !g.connected) continue;
      const b = i => g.buttons[i] && g.buttons[i].pressed ? 1 : 0, dead = v => Math.abs(v) < .25 ? 0 : v;
      const now = b(9) | b(3) << 1 | b(1) << 2 | b(14) << 3 | b(15) << 4 | b(2) << 5 | b(8) << 6, hit = now & ~padWas; padWas = now;
      if (now || g.buttons.some(q => q.pressed)) device = 'pad';
      if (!playing()) return;
      if (view === 'none') { if (hit & 1 || hit & 64) show('sheet'); else if (hit & 2) { show('wheel'); wheel.hold = 'pad'; } }
      else if (view === 'sheet') {
        if (controls) { if (hit) toggleControls(); }
        else if (hit & 1 || hit & 4 || hit & 64) hide(); else if (hit & 32) toggleControls();
        orbit += dead(g.axes[2] || 0) * dt * 2.2;
      } else if (wheel.hold === 'pad') {
        const ax = [dead(g.axes[2] || 0), dead(g.axes[3] || 0)], bx = [dead(g.axes[0] || 0), dead(g.axes[1] || 0)], v = Math.hypot(...ax) >= Math.hypot(...bx) ? ax : bx;
        if (hit & 8) step(-1); else if (hit & 16) step(1);
        else if (Math.hypot(...v) > .5) { wheel.vec = [v[0] * 120, v[1] * 120]; aim(); }
        if (!(now & 2)) release();
      }
      return;
    }
    padWas = 0;
  };

  // ---- Every frame --------------------------------------------------------------------------------------
  const turn = (from, to, k) => from + (((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
  let clock = 0, formAt = 0, madeAt = 0;
  const frame = (dt, mx, mz, buttons) => {
    pad(dt);
    if (!playing()) { if (view !== 'none') hide(); return [mx, mz, buttons]; }
    const u = U(), s = S();
    clock += dt;
    // One portrait at a time, for animals in the pack that do not have one yet.
    if (view === 'none' && open < .01 && clock - madeAt > .5 && u[107] === 0 && u[103] === 0) { madeAt = clock; for (let k = 0; k < count; k++) if (unlocked(k) && portraits[k] === undefined && (!env.kinds || env.kinds[k])) { portrait(k); break; } }
    if (want !== null) {
      if (want === kindNow() && u[107] === 0) want = null;
      else if (u[107] === 0 && !x.wilds_swap(env.stateAt, env.NS, want)) want = null;
      else if (view === 'sheet') { root.classList.remove('ui-swapping'); void root.offsetWidth; root.classList.add('ui-swapping'); }
    }
    const target = view === 'sheet' ? 1 : 0;
    open += (target - open) * Math.min(1, dt * (target ? 7 : 10)); if (Math.abs(target - open) < .002) open = target;
    if (view === 'sheet') {
      fresh += dt; if (fresh > .2 || kindNow() !== shownKind || device !== shownDevice) { fresh = 0; render(); }
      const f = sheet(kindNow()), tall = innerHeight > innerWidth, k = Math.min(1, dt * 5);
      cam.yaw = turn(cam.yaw, s[HEAD + 8] + Math.PI - .5 + orbit + .1 * Math.sin(clock * .35), k);
      cam.pitch += (-.07 - cam.pitch) * k;
      cam.reach += (Math.max(f.length, f.height) * (tall ? 3.6 : 2.5) + 1 - cam.reach) * k;
    } else if (view === 'wheel') { if (saved) { cam.yaw = saved.yaw; cam.pitch = saved.pitch; } }
    else if (saved) {
      // Back to where the player was looking.
      const k = Math.min(1, dt * 9);
      if (open > .02) { cam.yaw = turn(cam.yaw, saved.yaw, k); cam.pitch += (saved.pitch - cam.pitch) * k; cam.reach += (saved.reach - cam.reach) * k; }
      else saved = null;
    }
    if (quiet > 0) quiet -= dt;
    if (view !== 'none' || open > .5) return [0, 0, 16];
    // Buttons still held from the menu do nothing until they are let go.
    return quiet > 0 ? [mx, mz, 0] : [mx, mz, buttons];
  };
  const slide = (w, h) => {
    if (busy || open < .002) return null;
    const e = open * open * (3 - 2 * open);
    return h > w ? [0, Math.round(h * .2 * e)] : [-Math.round(w * .17 * e), 0];
  };
  // A change of animal: the old one bursts into motes, and the new one gathers with a second, brighter burst.
  const event = (k, ex, ey, ez) => {
    if (k !== 12) return false;
    const burst = (n, speed, life, hue) => { sparks.push({ wx: ex, wy: ey + .5, wz: ez, age: 0, hue, n, speed, life, rise: .7, seed: Math.random() * 99 }); if (sparks.length > 16) sparks.shift(); };
    burst(420, 6, .7, [.55, .85, 1]); sound.play(7, .7, .7);
    clearTimeout(formAt); formAt = setTimeout(() => { burst(260, 3.5, .9, [.9, .97, 1]); sound.play(8, .5, 1.5); }, 250);
    return true;
  };

  return { hud, frame, slide, event, show, hide, become, portrait, get view() { return view; }, get open() { return open; }, wheel, point, release, portraits, set device(d) { device = d; } };
};
