// The heads-up display and the menus: two streaks of light for health and stamina in the top right corner,
// a wheel for changing animal, and the character screen. The game calls in here from host/game.js.
// Words and light come from the Blood module (hud.blood); this file lays them out and listens to the hands.
const WildsUI = env => {
  const { gl, x, alloc, canvas, cam, sound, sparks } = env;
  const HEAD = 32, SLOT = 30, MAXE = 24, TAU = Math.PI * 2, TAN = .52;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const title = () => (window.wilds && window.wilds.title) || { phase: 'play', hud: 1 };
  const playing = () => title().phase === 'play';

  // ---- The streaks -------------------------------------------------------------------------------------
  const textAt = alloc(16384);
  const text = n => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n));
  const build = (vs, names, fs = 1) => {
    const p = gl.createProgram();
    for (const [t, id] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, text(x.wilds_hud_shader(id, textAt, 16384)).trimStart()); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('hud shader ' + id + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('hud link: ' + gl.getProgramInfoLog(p));
    const at = { p }; for (const n of names) at[n] = gl.getUniformLocation(p, n);
    return at;
  };
  const loc = build(0, ['uArc', 'uView', 'uFill', 'uHue']), prog = loc.p;
  const orb = build(2, ['uAt', 'uView', 'uHow', 'uHue', 'uSeg', 'uSegs']), dim = build(3, ['uDim'], 4);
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
  let hudAt = 0, busy = false, view = 'none', open = 0, flare = 0, wasWaiting = false;
  const trail = (g, v, dt) => {
    if (v >= g.v) { g.v = v; g.hold = .3; } else if (g.hold > 0) g.hold -= dt; else g.v = Math.max(v, g.v - dt * .6);
    return g.v;
  };
  const hud = (w, h, U) => {
    const strength = (busy ? 0 : 1) * clamp(title().hud, 0, 1);
    const now = performance.now() / 1000, dt = Math.min(.1, now - hudAt); hudAt = now;
    const hp = U[96], st = U[97], time = U[35];
    const g0 = trail(ghost[0], hp, dt), g1 = trail(ghost[1], st, dt);
    // The stamina streak flares for a moment when the special move is ready again.
    const waiting = U[117] > 0; if (!waiting && wasWaiting && ranks(3) > 0) { flare = 1; sound.play(8, .22, 2.1); } wasWaiting = waiting; flare = Math.max(0, flare - dt * 2.2);
    if (strength <= .004) return;
    if (open > .002) orbit(w, h, U, strength);
    if (U[112] > 0 && open < .5 && view !== 'wheel') mark(w, h, U, strength * (1 - open * 2));
    const k = w / (canvas.clientWidth || w), p = place(w / k), u = p.s * k;
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform4f(loc.uView, w, h, time, strength);
    const low = hp < .3 ? .5 + .5 * Math.sin(time * 9) : 0, hurt = U[100];
    const streaks = [
      { y: p.top * k, len: p.len * k, thick: 5.2 * u, bow: 17 * u, fill: hp, was: g0, seed: 1, n: 760, hue: [1 + .6 * hurt, .16 + .1 * low + .5 * hurt, .14 + .5 * hurt] },
      { y: p.top * k + 15 * u, len: p.len * k * .76, thick: 3.6 * u, bow: 12 * u, fill: st, was: g1, seed: 2, n: 520, hue: [1 + flare, .66 + .5 * flare, .12 + .9 * flare] },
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

  // ---- The ring and the abilities around the player's animal ------------------------------------------
  const HUES = [[.75, .9, 1], [1, .42, .12], [.55, .9, 1], [.25, .62, 1], [.45, 1, .4], [1, .82, .25], [.68, .42, 1], [1, .93, .62]];
  const line = (...p) => p, arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const curve = (f, n = 12) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const FIGURES = {
    // Three claw marks.
    attack: [-.5, 0, .5].map(o => curve(t => [o + .3 - .6 * t + .2 * Math.sin(Math.PI * t), -.85 + 1.7 * t])),
    // Gusts of wind that curl at their ends.
    dodge: [line([-.95, -.42], [.2, -.42]).concat(arc(.2, -.66, .24, Math.PI / 2, -Math.PI * .9, 9)), line([-.95, .02], [.55, .02]).concat(arc(.55, .28, .26, -Math.PI / 2, Math.PI * .9, 9)), line([-.6, .5], [.05, .5])],
    // A bolt.
    sprint: [line([.22, -.95], [-.5, .12], [.02, .12], [-.24, .95], [.52, -.2], [.04, -.2], [.22, -.95])],
    // A leap: up, over and down, and the ground it clears.
    jump: [curve(t => [-.85 + 1.7 * t, .55 - 1.35 * Math.sin(Math.PI * t)], 16), line([.85, .55], [.5, .42]), line([.85, .55], [.82, .18]), line([-.4, .8], [.4, .8])],
    // A hide: a shield.
    hide: [line([0, -.9], [.72, -.6], [.72, .05]).concat(curve(t => [.72 - .72 * t, .05 + .85 * Math.sin(Math.PI / 2 * t)], 8)).concat(curve(t => [-.72 * t, .9 - .85 * (1 - Math.cos(Math.PI / 2 * t))], 8)).concat([[-.72, -.6], [0, -.9]]), line([0, -.5], [0, .5])],
    // A burst outward from one point.
    nova: Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8; return line([.28 * Math.cos(a), .28 * Math.sin(a)], [(i % 2 ? .7 : .95) * Math.cos(a), (i % 2 ? .7 : .95) * Math.sin(a)]); }).concat([arc(0, 0, .14, 0, TAU, 8)]),
    // A shell around the animal.
    guard: [arc(0, .1, .85, Math.PI, TAU, 16), arc(0, .1, .55, Math.PI, TAU, 12), line([-.95, .1], [.95, .1])],
    // Focus: an eye that has found its mark.
    focus: [arc(0, 0, .8, 0, TAU, 22), arc(0, 0, .32, 0, TAU, 10), line([0, -1], [0, -.6]), line([0, 1], [0, .6]), line([-1, 0], [-.6, 0]), line([1, 0], [.6, 0])],
    // A trait: a cut stone, the one thing only this animal has.
    trait: [line([0, -.95], [.7, -.25], [0, .95], [-.7, -.25], [0, -.95]), line([-.7, -.25], [.7, -.25]), line([-.3, -.25], [0, .95], [.3, -.25]), line([-.3, -.25], [0, -.95], [.3, -.25])],
    // The mark by the streaks when an ability waits to be chosen.
    star: [line([0, -1], [.22, -.22], [1, 0], [.22, .22], [0, 1], [-.22, .22], [-1, 0], [-.22, -.22], [0, -1])],
    '': [arc(0, 0, .62, 0, TAU, 20), arc(0, 0, .2, 0, TAU, 8)],
  };
  const figures = {};
  const figure = name => {
    if (figures[name]) return figures[name];
    const strokes = FIGURES[name] || FIGURES[''], parts = [];
    let total = 0; for (const s of strokes) for (let i = 1; i < s.length; i++) total += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    const each = total / 40;
    for (const s of strokes) for (let i = 1; i < s.length; i++) {
      const [ax, ay] = s[i - 1], [bx, by] = s[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / each));
      for (let j = 0; j < n && parts.length < 48 * 4; j++) parts.push(ax + (bx - ax) * j / n, ay + (by - ay) * j / n, ax + (bx - ax) * (j + 1) / n, ay + (by - ay) * (j + 1) / n);
    }
    return figures[name] = { data: new Float32Array(parts), n: parts.length / 4 };
  };
  // Where the ring sits, in CSS pixels.
  const geom = () => {
    const w = innerWidth, h = innerHeight, tall = h > w, rx = tall ? w * .43 : Math.min(w * .34, h * .6), ry = rx * (tall ? .5 : .4);
    // The ring is centred on the middle of the animal's body, which the camera sees a little below its aim.
    const f = sheet(kindNow()), size = S()[HEAD + 21] || 1, drop = clamp((.85 - f.height * .5) * size / (cam.reach * TAN) * h / 2, -h * .1, h * .1);
    const base = clamp(rx * .13, 22, 54), cy = h * .45 + drop * .8;
    // The front of the ring passes below the animal's feet, and leaves room under it for the chosen ability's words.
    return { cx: w / 2, cy, rx, ry: tall ? ry : clamp(h - 142 - base * 1.15 - cy, ry * .7, rx * .5), base };
  };
  const spot = (i, n, g) => { const a = Math.PI / 2 - (i - spin) * TAU / n; return { x: g.cx + g.rx * Math.cos(a), y: g.cy + g.ry * Math.sin(a), near: .5 + .5 * Math.sin(a) }; };
  const orbit = (w, h, u, strength) => {
    const k = w / (canvas.clientWidth || w), g = geom(), f = sheet(kindNow()), n = SLOTS, time = u[35];
    const e = open * open * (3 - 2 * open), hue = HUES[f.element] || HUES[0];
    gl.useProgram(orb.p); gl.bindVertexArray(vao); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform4f(orb.uView, w, h, time, strength * e);
    // The ring fills with experience, clockwise from the top.
    gl.uniform4f(orb.uAt, g.cx * k, g.cy * k, g.rx * k, g.ry * k);
    gl.uniform4f(orb.uHow, 0, 1, 5, clamp(u[98], 0, 1)); gl.uniform3f(orb.uHue, 1, .86, .5);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 2600);
    const now = picked(), list = abilities(), offers = offered();
    for (let i = 0; i < n; i++) {
      const a = list[i], p = spot(i, n, g), fig = figure(a.figure), on = i === now, offer = offers.includes(i);
      // An ability offered at a level-up beats like a heart until one is chosen.
      const beat = offer ? .5 + .5 * Math.sin(time * 5) : 0, lit = a.rank > 0 ? .55 + .15 * a.rank : 0;
      gl.uniform4fv(orb.uSeg, fig.data); gl.uniform1f(orb.uSegs, fig.n);
      gl.uniform4f(orb.uAt, p.x * k, p.y * k, g.base * k * (.7 + .3 * p.near) * (on ? 1.2 : 1) * (1 + .08 * beat), .55 * Math.sin(time * .7 + i * 1.9));
      gl.uniform4f(orb.uHow, 1, (a.rank > 0 ? 1 : offer ? .86 + .1 * beat : .42) * e, 20 + i, (.4 + .6 * p.near) * (on ? 1.7 : 1) * (a.rank > 0 ? lit + .45 : 1) * (1 + .8 * beat));
      const c = offer && a.rank === 0 ? [1, .86, .5] : hue;
      gl.uniform3f(orb.uHue, c[0], c[1], c[2]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, a.rank > 0 ? 700 + 130 * a.rank : 480);
    }
  };
  // A small star beside the streaks while an ability waits to be chosen.
  const mark = (w, h, u, strength) => {
    const k = w / (canvas.clientWidth || w), p = place(w / k), fig = figure('star'), time = u[35], beat = .5 + .5 * Math.sin(time * 4);
    gl.useProgram(orb.p); gl.bindVertexArray(vao); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform4f(orb.uView, w, h, time, strength);
    gl.uniform4fv(orb.uSeg, fig.data); gl.uniform1f(orb.uSegs, fig.n);
    gl.uniform4f(orb.uAt, (p.right - p.len - 16 * p.s) * k, (p.top + 9 * p.s) * k, (8 + 2 * beat) * p.s * k, time * .8);
    gl.uniform4f(orb.uHow, 1, 1, 77, 1.6 + 1.4 * beat); gl.uniform3f(orb.uHue, 1, .86, .5);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 220);
  };

  const inHud = (cx, cy) => { const p = place(innerWidth); return cx > p.right - p.len - 16 && cy < p.top + 46 * p.s + 16; };

  // ---- What the game knows ---------------------------------------------------------------------------
  const U = () => env.uni(), S = () => env.state();
  const count = x.wilds_species();
  // The first two kinds are stand-ins from before the real animals; the wheel leaves them out.
  const pack = Array.from({ length: Math.max(0, count - 2) }, (_, i) => i + 2);
  const sheets = [];
  const sheet = k => {
    if (sheets[k]) return sheets[k];
    const facts = text(x.wilds_sheet(k, textAt, 16384)).split('\n');
    const f = {
      name: facts[0] || 'Unknown', way: facts[1] || '', length: +facts[2] || 1, height: +facts[3] || 1, pace: +facts[4] || 0, dash: +facts[5] || 0,
      element: +facts[6] || 0, elementName: facts[7] || '', beats: facts[8] || '', abilities: [],
    };
    // Its six abilities, as the rules tell them: blow, hide, breath, its special move, focus and its own trait.
    if (x.wilds_ability) for (let i = 0; i < SLOTS; i++) { const [name, what] = text(x.wilds_ability(k, i, textAt, 16384)).split('|'); f.abilities.push({ name: name || '', what: what || '' }); }
    return sheets[k] = f;
  };
  const SLOTS = 6, SHAPES = ['', 'sprint', 'nova', 'jump', 'guard'];
  const ranks = i => ((U()[113] | 0) >> (2 * i)) & 3;
  const offered = () => U()[112] > 0 ? [U()[114], U()[115], U()[116]].map(v => v | 0).filter(v => v < SLOTS) : [];
  const abilities = () => sheet(kindNow()).abilities.map((a, i) => ({ ...a, rank: ranks(i), figure: ['attack', 'hide', 'dodge', SHAPES[U()[119] | 0] || '', 'focus', 'trait'][i] }));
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
    const size = s[HEAD + 21] || 1;
    cam.yaw = s[HEAD + 8] + Math.PI - .55; cam.pitch = -.1; cam.reach = Math.max(f.length * .7, f.height) * size * 1.15 + .6; cam.free = false;
    busy = true;
    // The camera looks at a point a little above the ground; the picture is cut around the middle of the body.
    const N = 256, down = clamp((.85 - f.height * .5) * size / (cam.reach * TAN) * N / 2, -48, 48);
    try { canvas.width = canvas.height = N; env.draw(N, N); paper.getContext('2d').drawImage(canvas, 48, 48 + down, 160, 160, 0, 0, 160, 160); portraits[k] = paper.toDataURL('image/jpeg', .88); }
    catch (e) { console.error('portrait', e); portraits[k] = ''; }
    busy = false; s.set(keep); Object.assign(cam, c); canvas.width = cw; canvas.height = ch;
  };

  // ---- The page -----------------------------------------------------------------------------------------
  const root = document.createElement('div'); root.className = 'ui'; root.id = 'ui'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <div class="ui-veil"></div>
    <section class="ui-sheet" role="dialog" aria-label="Your animal">
      <div class="ui-title" data-ui="title">
        <h1 class="ui-name" data-ui="name"></h1>
        <p class="ui-sub">Level <span data-ui="level"></span></p>
        <p class="ui-note" data-ui="xpn"></p>
        <p class="ui-note" data-ui="kind"></p>
      </div>
      <p class="ui-call" data-ui="call" aria-live="polite"></p>
      <div class="ui-pick" data-ui="pick" aria-live="polite"><h2><span data-ui="ability"></span><span class="ui-rank" data-ui="rank" role="img"></span></h2><p data-ui="what"></p><span class="ui-key" data-ui="key"></span><button class="ui-learn" data-ui="learn" data-act="learn" hidden></button></div>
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
        <tr><td>Sprint</td><td>Shift</td><td>LT or press the left stick</td><td></td></tr>
        <tr><td>Leap</td><td>Space</td><td>A</td><td></td></tr>
        <tr><td>Special move</td><td>R</td><td>LB</td><td>Double tap on the right half</td></tr>
        <tr><td>Learn an ability</td><td>C, then Enter</td><td>Start, then A</td><td>Tap the streaks, then the ability</td></tr>
        <tr><td>Change animal</td><td>Hold Tab, point, let go</td><td>Hold Y, point with a stick, let go</td><td>Press and hold the two streaks, slide, let go</td></tr>
        <tr><td>Your animal</td><td>C</td><td>Start</td><td>Tap the two streaks</td></tr>
      </table>
    </div></section>
    <div class="ui-wheel" data-ui="wheel" role="dialog" aria-label="Change animal"></div>`;
  document.body.appendChild(root);
  const el = {}; root.querySelectorAll('[data-ui]').forEach(n => el[n.dataset.ui] = n);
  let device = 'keys', shownKind = -1, shownDevice = '', shownPick = -1, shownStamp = '', fresh = 0, sel = 0, spin = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const picked = () => ((Math.round(sel) % SLOTS) + SLOTS) % SLOTS;
  const render = () => {
    const u = U(), k = kindNow(), f = sheet(k), i = picked(), a = abilities()[i], offers = offered(), offer = offers.indexOf(i);
    const stamp = [k, device, i, a ? a.rank : 0, u[112] | 0, offer].join();
    if (stamp !== shownStamp) {
      if (i !== shownPick || k !== shownKind) { el.pick.classList.remove('is-new'); void el.pick.offsetWidth; el.pick.classList.add('is-new'); }
      shownKind = k; shownDevice = device; shownPick = i; shownStamp = stamp;
      el.name.textContent = f.name;
      el.kind.textContent = [f.elementName, f.way, f.beats ? 'strong against ' + f.beats : ''].filter(Boolean).join(' · ');
      el.ability.textContent = a ? a.name : ''; el.what.textContent = a ? a.what : '';
      el.rank.innerHTML = a ? [1, 2, 3].map(r => `<i class="${r <= a.rank ? 'is-on' : ''}"></i>`).join('') : '';
      el.rank.setAttribute('aria-label', a ? `Rank ${a.rank} of 3` : '');
      el.key.textContent = a && i === 3 ? ({ keys: 'R', pad: 'LB', touch: 'Double tap' }[device] || 'R') + (a.rank > 0 ? '' : ' · once learned') : '';
      el.pick.classList.toggle('is-locked', !!a && a.rank === 0);
      el.learn.hidden = offer < 0;
      el.learn.innerHTML = `${device === 'touch' ? '' : `<span class="ui-key">${device === 'pad' ? 'A' : 'Enter'}</span> `}${a && a.rank ? 'Strengthen' : 'Learn'}`;
      el.call.textContent = offers.length ? `Level up: choose one of the ${offers.length === 1 ? 'glowing ability' : offers.length + ' glowing abilities'}` + (u[112] > 1 ? ` · ${u[112] | 0} choices waiting` : '') : '';
      const key = t => `<span class="ui-key">${t}</span>`;
      el.foot.innerHTML = device === 'touch' ? '' : `<span>${device === 'pad' ? key('◀') + key('▶') : key('A') + key('D')} Abilities</span><button data-act="controls">${key(device === 'pad' ? 'X' : 'H')} Controls</button><button data-act="close">${key(device === 'pad' ? 'B' : 'C')} Back</button>`;
    }
    el.level.textContent = u[99] | 0;
    el.xpn.textContent = `${Math.round(u[104])} of ${Math.round(u[105])} to level ${(u[99] | 0) + 1}`;
    const g = geom(), tall = innerHeight > innerWidth;
    el.pick.style.transform = `translate(-50%,0) translate(${Math.round(g.cx)}px,${Math.round(g.cy + g.ry + g.base * 1.15)}px)`;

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
    const n = pack.length, now = kindNow();
    let paths = '', faces = '';
    for (let j = 0; j < n; j++) {
      const i = pack[j], a = -Math.PI / 2 + j * TAU / n, ok = unlocked(i), forming = false;
      const cx = 50 + 30.5 * Math.cos(a), cy = 50 + 30.5 * Math.sin(a), size = clamp(n <= 4 ? 25 : 150 / n, 13, 25);
      paths += `<path data-k="${i}" class="${ok ? '' : 'is-locked'}${i === now ? ' is-now' : ''}" d="${wedge(j, n)}" fill-rule="evenodd"/>`;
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
    note.textContent = !ok ? 'Beat one to play as it' : shown === kindNow() ? 'You, now' : 'Let go to change';
  };
  const aim = () => {
    const [vx, vy] = wheel.vec, d = Math.hypot(vx, vy);
    if (d < 30) { if (wheel.pick !== -1 && wheel.by !== 'step') point(-1); return; }
    wheel.moved = true; wheel.by = '';
    const n = pack.length, k = pack[((Math.round((Math.atan2(vy, vx) + Math.PI / 2) / (TAU / n)) % n) + n) % n];
    if (k !== wheel.pick) { point(k); sound.play(1, .25, 1.7); }
  };
  const step = d => { wheel.moved = true; wheel.by = 'step'; wheel.vec = [0, 0]; const n = pack.length, from = Math.max(0, pack.indexOf(wheel.pick < 0 ? kindNow() : wheel.pick)); point(pack[((from + d) % n + n) % n]); sound.play(1, .25, 1.7); };

  // ---- Opening and closing ------------------------------------------------------------------------------
  let saved = null, controls = false, quiet = 0;
  const show = v => {
    if (view === v || !playing()) return;
    if (view === 'none') saved = { yaw: cam.yaw, pitch: cam.pitch, reach: cam.reach };
    view = v; controls = false; el.controls.classList.remove('on');
    const help = document.getElementById('help'); if (help) help.style.opacity = 0;
    root.classList.add('on'); root.classList.toggle('is-wheel', v === 'wheel'); root.classList.toggle('is-sheet', v === 'sheet'); root.setAttribute('aria-hidden', 'false');
    if (v === 'sheet') { try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {} shownKind = -1; shownStamp = ''; sel = Math.round(spin); const first = offered()[0]; if (first !== undefined) turnTo(first); render(); sound.play(7, .25, 1.5); }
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
    if (!wheel.moved && performance.now() - wheel.at < 250) { const n = pack.length, at = Math.max(0, pack.indexOf(kindNow())); for (let i = 1; i <= n; i++) { const k = pack[(at + i) % n]; if (unlocked(k)) { become(k); break; } } }
    else if (wheel.pick >= 0) become(wheel.pick);
    hide(); if (saved) { cam.yaw = saved.yaw; cam.pitch = saved.pitch; }
  };
  const choose = d => { sel = Math.round(sel) + d; sound.play(1, .25, 1.7); };
  // Brings ability `i` to the front the short way round.
  const turnTo = i => { const at = Math.round(sel), by = ((i - at) % SLOTS + SLOTS + SLOTS / 2) % SLOTS - SLOTS / 2; sel = at + by; };
  // Takes the ability at the front, if it is one of those offered.
  const learn = () => {
    const n = offered().indexOf(picked()); if (n < 0 || !x.wilds_pick) return;
    if (!x.wilds_pick(env.stateAt, env.NS, n)) return;
    const s = S(), hue = HUES[sheet(kindNow()).element] || HUES[0];
    sparks.push({ wx: s[HEAD + 2], wy: s[HEAD + 3] + .6, wz: s[HEAD + 4], age: 0, hue, n: 420, speed: 5, life: 1.1, rise: .8, seed: Math.random() * 99 }); if (sparks.length > 16) sparks.shift();
    sound.play(6, .7, 1.15); shownStamp = '';
  };
  const toggleControls = () => { controls = !controls; el.controls.classList.toggle('on', controls); };

  // ---- Hands --------------------------------------------------------------------------------------------
  const stop = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  // The special move: asked for by a key, a shoulder button or a double tap, and held long enough for the rules to see it.
  const hint = document.createElement('p'); hint.className = 'ui-hint'; hint.setAttribute('aria-live', 'polite'); document.body.appendChild(hint);
  let hints = 0, hintFor = 0, told = false;
  let special = 0, keyR = false, lastTap = 0; const fingers = new Map();
  addEventListener('keydown', e => {
    if (e.code === 'KeyP') return;
    device = 'keys';
    if (!playing()) return;
    if (e.code === 'Tab') { stop(e); if (e.repeat) return; if (view === 'sheet') hide(); else if (view === 'none') { show('wheel'); wheel.hold = 'key'; } return; }
    if (view === 'none') { if (e.code === 'KeyC' && !e.repeat) { stop(e); show('sheet'); } else if (e.code === 'KeyR' && !e.repeat) { special = .08; keyR = true; } return; }
    stop(e);
    if (e.repeat) return;
    if (view === 'wheel') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') step(-1); else if (e.code === 'KeyD' || e.code === 'ArrowRight') step(1);
      else if (e.code === 'Escape') { wheel.pick = -1; wheel.moved = true; release(); }
      return;
    }
    if (controls) { toggleControls(); return; }
    if (e.code === 'Escape' || e.code === 'KeyC') hide(); else if (e.code === 'KeyH') toggleControls();
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') choose(-1); else if (e.code === 'KeyD' || e.code === 'ArrowRight') choose(1);
    else if (e.code === 'Enter' || e.code === 'Space') learn();
  }, true);
  addEventListener('keyup', e => { if (e.code === 'KeyR') keyR = false; if (e.code === 'Tab' && view === 'wheel' && wheel.hold === 'key') release(); }, true);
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
  addEventListener('touchstart', e => {
    device = 'touch';
    for (const t of e.changedTouches) { if (!press && down(t.identifier, t.clientX, t.clientY, e)) break; fingers.set(t.identifier, { x: t.clientX, y: t.clientY, at: performance.now() }); }
  }, { capture: true, passive: false });
  // A double tap on the right half is the special move. It is only watched, so the first tap still strikes.
  addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      const f = fingers.get(t.identifier); fingers.delete(t.identifier);
      if (!f || view !== 'none' || f.x < innerWidth / 2 || performance.now() - f.at > 220 || Math.hypot(t.clientX - f.x, t.clientY - f.y) > 12) continue;
      if (performance.now() - lastTap < 320) { special = .08; lastTap = 0; } else lastTap = performance.now();
    }
  }, true);
  addEventListener('touchmove', e => { if (!press) return; for (const t of e.changedTouches) if (t.identifier === press.id) { move(t.clientX, t.clientY); stop(e); } }, { capture: true, passive: false });
  const touchUp = e => { if (!press) return; for (const t of e.changedTouches) if (t.identifier === press.id) { stop(e); up(); break; } };
  addEventListener('touchend', touchUp, { capture: true, passive: false }); addEventListener('touchcancel', touchUp, { capture: true, passive: false });
  addEventListener('mousedown', e => { if (e.button === 0 && !press) down('mouse', e.clientX, e.clientY, e); }, true);
  addEventListener('mouseup', e => { if (press && press.id === 'mouse') { stop(e); up(); } }, true);
  // Inside the character screen: buttons, and dragging the picture to walk around the animal.
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-ui=close]'); if (!b) { if (controls) toggleControls(); return; }
    if (b.dataset.act === 'controls') toggleControls(); else if (b.dataset.act === 'learn') learn(); else hide();
  });
  let drag = null;
  const veil = root.querySelector('.ui-veil');
  veil.addEventListener('pointerdown', e => { if (view !== 'sheet') return; drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, far: 0 }; veil.setPointerCapture(e.pointerId); });
  veil.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const n = SLOTS, dx = e.clientX - drag.x; drag.x = e.clientX; drag.far += Math.abs(dx);
    if (drag.far > 6) { spin -= dx / geom().rx * n / TAU; sel = spin; }
  });
  const drop = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.far <= 6) {
      // A tap: the nearest figure comes to the front.
      const n = SLOTS, g = geom(); let best = -1, d = g.base * 1.6;
      for (let i = 0; i < n; i++) { const p = spot(i, n, g), q = Math.hypot(p.x - drag.x0, p.y - drag.y0); if (q < d) { d = q; best = i; } }
      if (best >= 0) { if (best === picked()) learn(); else { turnTo(best); sound.play(1, .25, 1.7); } }
    } else sel = Math.round(spin);
    drag = null;
  };
  veil.addEventListener('pointerup', drop); veil.addEventListener('pointercancel', drop);
  for (const t of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'wheel', 'contextmenu']) root.addEventListener(t, e => { if (t === 'contextmenu') e.preventDefault(); e.stopPropagation(); }, { passive: t !== 'contextmenu' });

  let padWas = 0, padDir = 0;
  const pad = dt => {
    for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!g || !g.connected) continue;
      const b = i => g.buttons[i] && g.buttons[i].pressed ? 1 : 0, dead = v => Math.abs(v) < .25 ? 0 : v;
      const now = b(9) | b(3) << 1 | b(1) << 2 | b(14) << 3 | b(15) << 4 | b(2) << 5 | b(8) << 6 | b(0) << 7 | b(4) << 8, hit = now & ~padWas; padWas = now;
      if (now || g.buttons.some(q => q.pressed)) device = 'pad';
      if (!playing()) return;
      if (view === 'none') { if (hit & 1 || hit & 64) show('sheet'); else if (hit & 2) { show('wheel'); wheel.hold = 'pad'; } else if (hit & 256) special = .08; }
      else if (view === 'sheet') {
        if (controls) { if (hit) toggleControls(); }
        else if (hit & 1 || hit & 4 || hit & 64) hide(); else if (hit & 32) toggleControls(); else if (hit & 8) choose(-1); else if (hit & 16) choose(1); else if (hit & 128) learn();
        const push = dead(g.axes[0] || 0) || dead(g.axes[2] || 0), dir = Math.abs(push) > .6 ? Math.sign(push) : 0;
        if (dir && dir !== padDir) choose(dir); padDir = dir;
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
    if (want !== null) {
      if (want === kindNow() && u[107] === 0) want = null;
      else if (u[107] === 0 && !x.wilds_swap(env.stateAt, env.NS, want)) want = null;
    }
    const target = view === 'sheet' ? 1 : 0;
    open += (target - open) * Math.min(1, dt * (target ? 7 : 10)); if (Math.abs(target - open) < .002) open = target;
    if (view === 'sheet') {
      if (!drag) spin += (sel - spin) * Math.min(1, dt * 9);
      fresh += dt; if (fresh > .1 || picked() !== shownPick) { fresh = 0; render(); }
      const f = sheet(kindNow()), tall = innerHeight > innerWidth, k = Math.min(1, dt * 5);
      cam.yaw = turn(cam.yaw, s[HEAD + 8] + Math.PI - .42 + .14 * Math.sin(clock * .35), k);
      cam.pitch += (-.16 - cam.pitch) * k;
      cam.reach += (Math.max(f.length * .8, f.height * 1.5) * (s[HEAD + 21] || 1) * (tall ? 3.3 : 2.2) + 1.5 - cam.reach) * k;
    } else if (view === 'wheel') { if (saved) { cam.yaw = saved.yaw; cam.pitch = saved.pitch; } }
    else if (saved) {
      // Back to where the player was looking.
      const k = Math.min(1, dt * 9);
      if (open > .02) { cam.yaw = turn(cam.yaw, saved.yaw, k); cam.pitch += (saved.pitch - cam.pitch) * k; cam.reach += (saved.reach - cam.reach) * k; }
      else saved = null;
    }
    if (quiet > 0) quiet -= dt;
    if (view !== 'none' || open > .5) return [0, 0, 16];
    // One portrait at a time, for animals in the pack that do not have one yet. It comes last, because drawing it
    // leaves the frame's numbers describing the portrait until the game draws the real picture again.
    if (open < .01 && want === null && clock - madeAt > .2 && u[107] === 0 && u[103] === 0 && s[14] < 0) { madeAt = clock; for (const k of pack) if (unlocked(k) && portraits[k] === undefined) { if (env.kinds && !env.kinds[k]) { if (env.grow) env.grow(k); } else portrait(k); break; } }
    // Buttons still held from the menu do nothing until they are let go.
    const fire = special > 0 || keyR; if (special > 0) special -= dt;
    // Asked for before it is learned: say so, a few times at most, so a new player knows the button exists.
    if (fire && quiet <= 0 && !told && ranks(3) === 0 && u[103] === 0 && hints < 3) { hints++; clearTimeout(hintFor); hintFor = setTimeout(() => hint.classList.remove('on'), 3200); hint.textContent = 'Special move: learn it at your first level-up'; hint.classList.add('on'); }
    told = fire;
    return quiet > 0 ? [mx, mz, 0] : [mx, mz, buttons | (fire ? 32 : 0)];
  };
  // Darkens the world behind the character screen. The game then draws the player's animal again on top.
  const stage = (w, h) => {
    if (!busy && open < .002) return false;
    const g = geom(), e = busy ? 1 : open * open * (3 - 2 * open);
    gl.useProgram(dim.p); gl.bindVertexArray(vao); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(dim.uDim, e, w / h, busy ? 0 : g.cx / innerWidth * 2 - 1, busy ? 0 : 1 - g.cy / innerHeight * 2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    return true;
  };
  // A change of animal: the old one bursts into motes, and the new one gathers with a second, brighter burst.
  const event = (k, ex, ey, ez) => {
    if (k !== 12 && k !== 13 && k !== 14) return false;
    const burst = (n, speed, life, hue) => { sparks.push({ wx: ex, wy: ey + .5, wz: ez, age: 0, hue, n, speed, life, rise: .7, seed: Math.random() * 99 }); if (sparks.length > 16) sparks.shift(); };
    if (k !== 12) {
      // The special move, in the colour of the animal's element: a bolt cracks, a burst booms, a pounce rushes, a guard hums.
      const hue = HUES[U()[111] | 0] || HUES[0], shape = U()[119] | 0;
      if (k === 14) { burst(520, 2.6, 1.3, hue); burst(160, 1.2, 1.6, [1, 1, 1]); sound.play(6, .45, .6); return true; }
      burst(shape === 2 ? 620 : 380, shape === 2 ? 11 : 8, shape === 2 ? .9 : .6, hue); burst(120, 14, .35, [1, 1, 1]);
      sound.play(2, .9, .6);
      if (shape === 1) sound.play(14, .5, 1.5); else if (shape === 2) sound.play(11, .6, .6); else sound.play(8, .6, .7);
      return true;
    }
    burst(420, 6, .7, [.55, .85, 1]); sound.play(7, .7, .7);
    clearTimeout(formAt); formAt = setTimeout(() => { burst(260, 3.5, .9, [.9, .97, 1]); sound.play(8, .5, 1.5); }, 250);
    return true;
  };

  return { hud, frame, stage, event, show, hide, become, portrait, get view() { return view; }, get open() { return open; }, wheel, point, release, portraits, set device(d) { device = d; } };
};
