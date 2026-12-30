// Shows Hoozap flying. Everything that happens is calculated in Blood: flight.blood moves him, pose.blood his joints and
// camera.blood the view. This file reads the controls, hands them over, and draws what Blood says is in sight.

/** The module of the bird, in base64, put into the page by bundle.blood. */
declare const BIRD: string;

interface Window {
  /** For pictures and tests: flies on with fixed controls, then draws. See the end of host.ts. */
  flight: {
    ready: boolean;
    fly(seconds: number, wish?: Partial<Record<'turn' | 'climb' | 'flap' | 'dive', number>>): Record<string, number>;
    start(x: number, y: number, z: number, yaw: number): void;
    picture(w: number, h: number, around?: { yaw: number; up: number; far: number; wide?: number }): string;
  };
}

(async () => {
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, note = $('note');
  const fail = (message: string) => { note.textContent = message; note.style.opacity = '1'; };
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })!;
  if (!gl) return fail('This page needs WebGL 2, which this browser does not offer.');
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), hold = location.hash === '#hold';
  try {
    const open = async <M extends BloodModule>(code: string) => {
      const x = (await WebAssembly.instantiate(Uint8Array.from(atob(code), c => c.charCodeAt(0)), {})).instance.exports as unknown as M;
      x.__wasm_call_ctors?.(); return x;
    };
    const [x, owl] = await Promise.all([open<FlightModule>(WASM), open<BoldModule>(BIRD)]);
    const room = <A>(m: BloodModule, bytes: number) => { const p = m.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    // A call may move a module's memory, so arrays on it are made fresh each time.
    const floats = (m: BloodModule, at: number, n: number) => new Float32Array(m.memory.buffer, at, n);
    await new Promise(r => setTimeout(r, 30));

    // Programs. The land and the bird each bring their own shaders.
    const TEXT = 65536, textX = room<Uint8Array>(x, TEXT), textO = room<Uint8Array>(owl, TEXT);
    const program = (v: string, f: string) => {
      const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
      for (const [t, code] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
        const s = gl.createShader(t)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link');
      return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const read = (m: BloodModule, at: number, length: number) => new TextDecoder().decode(new Uint8Array(m.memory.buffer, at, length));
    const own = (v: number, f: number) => { const code = (id: number) => { const n = x.flight_shader(id, textX, TEXT); return read(x, textX, n); }; return program(code(v), code(f)); };
    const land = own(0, 1), stand = own(2, 3), water = own(4, 5), paint = own(6, 7), sky = own(6, 8), air = own(9, 10);
    const coat = (id: number) => { const n = owl.bold_shader(id, textO, TEXT); return read(owl, textO, n); }, bird = program(coat(0), coat(1));

    // The bird's mesh, as creatures/hoozap-bold/host.js reads it.
    const buffer = (kind: number, data: ArrayBufferView<ArrayBuffer>) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, data, gl.STATIC_DRAW); };
    const seed = Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get('seed')) || 0));
    const CAP = 1500000, WORDS = 8, meshAt = room<Uint32Array>(owl, CAP * 4), countAt = room<Uint32Array>(owl, 12), kinAt = room<Float32Array>(owl, 112);
    if (!owl.bold_build(seed, meshAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
    const [nv, ni, nh] = new Uint32Array(owl.memory.buffer, countAt, 3);
    owl.bold_traits(seed, -1, kinAt, 28); const kin = floats(owl, kinAt, 28).slice();
    const body = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(body);
    buffer(gl.ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt, nv * WORDS));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt + nv * WORDS * 4, ni + nh));
    const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); f(2, 3, gl.UNSIGNED_SHORT, true, 16); f(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); f(5, 2, gl.UNSIGNED_BYTE, true, 26); f(6, 2, gl.UNSIGNED_SHORT, true, 28);

    // The heights of the land.
    const NET = 512, landAt = room<Float32Array>(x, NET * NET * 4); x.flight_land(landAt, NET * NET);
    const texture = (unit: number, wrap: number, make: () => void) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); make();
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
    };
    texture(0, gl.REPEAT, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, NET, NET, 0, gl.RED, gl.FLOAT, floats(x, landAt, NET * NET)));

    // Things that are drawn many times: a shape, and one buffer that says where they stand.
    const SPOTS = 4096, spotAt = room<Float32Array>(x, SPOTS * 24);
    type Many = { vao: WebGLVertexArrayObject; at: WebGLBuffer; corners: number };
    const many = (corners: number, index: Uint16Array<ArrayBuffer> | null, shape: () => void, first: number, sizes: number[]): Many => {
      const vao = gl.createVertexArray(), at = gl.createBuffer(); gl.bindVertexArray(vao); shape();
      if (index) buffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bindBuffer(gl.ARRAY_BUFFER, at); const wide = sizes.reduce((a, b) => a + b, 0) * 4; let off = 0;
      for (const [i, n] of sizes.entries()) { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, wide, off); gl.vertexAttribDivisor(first + i, 1); off += n * 4; }
      return { vao, at, corners };
    };
    // A square of land at three levels of detail. A skirt hangs from its rim and hides the gaps between levels.
    const patch = (n: number) => {
      const p: number[] = [], t: number[] = [], w = n + 3;
      for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) p.push(clamp(i, 0, n) * 64 / n, clamp(j, 0, n) * 64 / n, i < 0 || j < 0 || i > n || j > n ? 1 : 0);
      for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; t.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
      return many(t.length, new Uint16Array(t), () => { buffer(gl.ARRAY_BUFFER, new Float32Array(p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); }, 1, [2]);
    };
    const patches = [32, 16, 8].map(patch);
    const things = [0, 1].map(kind => {
      const n = x.flight_shape(kind, spotAt, SPOTS * 6), data = floats(x, spotAt, n * 7).slice();
      return many(n, null, () => { buffer(gl.ARRAY_BUFFER, data); for (const [i, k, o] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 28, o); } }, 3, [4, 2]);
    });
    const DUST = 130, STREAKS = 150, dust = many(DUST * 6, null, () => {}, 0, [4, 2]);

    // The sky is painted once.
    const DOME = [2048, 512], dome = texture(1, gl.CLAMP_TO_EDGE, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, DOME[0], DOME[1]));
    const easel = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, easel); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dome, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(paint.p); gl.bindVertexArray(none); gl.viewport(0, 0, DOME[0], DOME[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, dome); gl.activeTexture(gl.TEXTURE0);

    // A quick blink every few seconds, and now and then a charge that crackles through the chest.
    const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
    const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

    let id = 0n; const aspect = () => canvas.width / Math.max(1, canvas.height);
    const start = (a: number, b: number, c: number, yaw: number) => { id = x.flight_start(a, b, c, yaw, aspect()); if (!id) throw Error('no room for a flight'); };
    const VIEW = 104, viewAt = room<Float32Array>(x, VIEW * 4);
    /** What flight_see tells after the matrices and joints. */
    const seen = () => {
      if (!x.flight_see(id, canvas.height, viewAt, VIEW)) throw Error('the flight is gone');
      const v = floats(x, viewAt, VIEW).slice();
      return { v, height: v[87], speed: v[92], rise: v[93], air: v[94], stamina: v[95], worn: v[96], effort: v[97], stalled: v[98], y: v[99], beat: v[100], bank: v[101], climb: v[102] };
    };
    let triangles = 0, drift = [0, 0];
    const draw = (w: number, h: number) => {
      const s = seen(), v = s.v, time = v[83]; triangles = (ni + nh) / 3;
      gl.viewport(0, 0, w, h); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
      // The bird first: he covers what lies behind him.
      const joints = v.subarray(48, 76);
      gl.useProgram(bird.p); gl.uniform4fv(bird.u('U'), v.subarray(16, 48));
      gl.uniform4fv(bird.u('rig'), joints); gl.uniform4fv(bird.u('kin'), kin); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
      gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35);
      gl.uniform3f(bird.u('pulse'), time, 0, blink(time)); gl.uniform1f(bird.u('surge'), surge(time)); gl.uniform3fv(bird.u('turn'), v.subarray(76, 79)); gl.uniform2f(bird.u('gaze'), 0, 0);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

      const set = (k: ReturnType<typeof own>) => {
        gl.useProgram(k.p); gl.uniformMatrix4fv(k.u('lens'), false, v.subarray(0, 16)); gl.uniform4fv(k.u('eye'), v.subarray(80, 84));
        gl.uniform4fv(k.u('bird'), v.subarray(84, 88)); gl.uniform4fv(k.u('way'), v.subarray(88, 92)); gl.uniform1i(k.u('land'), 0); gl.uniform1i(k.u('dome'), 1);
      };
      const place = (m: Many, what: number, size: number) => { const n = x.flight_near(id, what, spotAt, SPOTS * 6); if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, m.at); gl.bufferData(gl.ARRAY_BUFFER, floats(x, spotAt, n * size), gl.DYNAMIC_DRAW); gl.bindVertexArray(m.vao); } return n; };
      set(stand); things.forEach((m, kind) => { const n = place(m, 3 + kind, 6); gl.uniform1i(stand.u('kind'), kind); if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, m.corners, n); triangles += n * m.corners / 3; });
      set(land); patches.forEach((m, lod) => { const n = place(m, lod, 2); if (n) gl.drawElementsInstanced(gl.TRIANGLES, m.corners, gl.UNSIGNED_SHORT, 0, n); triangles += n * m.corners / 3; });
      set(water); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      set(sky); gl.uniformMatrix4fv(sky.u('back'), false, inverse(v.subarray(0, 16))); gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Light is added last: dust in rising air, streaks in the breeze, the shine of his feathers.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      set(air); gl.uniform4f(air.u('drift'), drift[0], drift[1], 0, 0);
      const n = place(dust, 5, 6); gl.uniform1i(air.u('kind'), 0); if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, dust.corners, n);
      gl.uniform1i(air.u('kind'), 1); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, STREAKS * 6); triangles += (n * DUST + STREAKS) * 2;
      gl.useProgram(bird.p); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4);
      gl.disable(gl.BLEND); gl.depthMask(true); return s;
    };
    const inverse = (m: Float32Array) => new DOMMatrix(Array.from(m)).inverse().toFloat32Array();

    // Controls. Push where he should go; up is up unless the player prefers it the other way round.
    const keys = new Set<string>(), KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const say: Record<string, string> = {
      keys: '<b>Space</b> beats the wings, <b>arrows</b> or <b>WASD</b> steer, <b>Shift</b> dives. Click to steer with the mouse.',
      touch: '<b>Left thumb</b> steers, <b>Flap</b> beats the wings. Glowing dust shows where the air rises.',
      pad: '<b>Left stick</b> steers, <b>A</b> or <b>right trigger</b> beats the wings, <b>B</b> or <b>left trigger</b> dives.',
    };
    let device = '', quiet = 0;
    const used = (d: string) => { if (device === d) return; device = d; document.body.classList.toggle('touch', d === 'touch'); $('help').innerHTML = say[d]; $('help').style.opacity = '1'; clearTimeout(quiet); quiet = setTimeout(() => { $('help').style.opacity = '0'; }, 9000); };
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.code)) return; keys.add(e.code); used('keys'); e.preventDefault(); });
    addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });
    const flip = $('invert'); let inverted = false; try { inverted = localStorage.getItem('fly-inverted') === '1'; } catch {}
    const showFlip = () => flip.setAttribute('aria-pressed', String(inverted)); showFlip();
    flip.addEventListener('click', () => { inverted = !inverted; try { localStorage.setItem('fly-inverted', inverted ? '1' : '0'); } catch {} showFlip(); flip.blur(); });

    // Mouse: a click takes the pointer. Moving it pushes a stick that slowly comes back to the middle.
    const mouse = { x: 0, y: 0, flap: false, dive: false };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return; used('keys');
      if (document.pointerLockElement === canvas) { if (e.button === 0) mouse.flap = true; if (e.button === 2) mouse.dive = true; }
      else try { (canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch {}
    });
    addEventListener('mouseup', e => { if (e.button === 0) mouse.flap = false; if (e.button === 2) mouse.dive = false; });
    addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { mouse.x = clamp(mouse.x + e.movementX * .0045, -1, 1); mouse.y = clamp(mouse.y - e.movementY * .0045, -1, 1); } });

    // Touch: the left thumb steers from wherever it lands. On the right, the thumb beats the wings, or dives on the small button.
    type Thumb = { left: boolean; x0: number; y0: number; dive: boolean };
    const thumbs = new Map<number, Thumb>(), stick = { x: 0, y: 0 }, REACH = 52, knob = $('stick').firstElementChild as HTMLElement;
    const onDive = (t: Touch) => { const r = $('dive').getBoundingClientRect(); return Math.hypot(t.clientX - r.x - r.width / 2, t.clientY - r.y - r.height / 2) < r.width * .72; };
    const feel = () => {
      const right = [...thumbs.values()].filter(t => !t.left);
      $('flap').classList.toggle('on', right.some(t => !t.dive)); $('dive').classList.toggle('on', right.some(t => t.dive)); $('stick').classList.toggle('on', [...thumbs.values()].some(t => t.left));
      knob.style.transform = `translate(${stick.x * 34}px,${-stick.y * 34}px)`;
    };
    canvas.addEventListener('touchstart', e => {
      e.preventDefault(); used('touch');
      for (const t of e.changedTouches) thumbs.set(t.identifier, { left: t.clientX < innerWidth * .5 && ![...thumbs.values()].some(o => o.left), x0: t.clientX, y0: t.clientY, dive: onDive(t) });
      feel();
    }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const o = thumbs.get(t.identifier); if (!o) continue;
        if (!o.left) { o.dive = onDive(t); continue; }
        const dx = t.clientX - o.x0, dy = o.y0 - t.clientY, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / REACH) / d; stick.x = dx * k; stick.y = dy * k;
        // The middle follows a thumb that wanders off, so that turning back is always quick.
        if (d > REACH * 1.3) { const far = d - REACH * 1.3; o.x0 += dx / d * far; o.y0 -= dy / d * far; }
      }
      feel();
    }, { passive: false });
    const lift = (e: TouchEvent) => { for (const t of e.changedTouches) { if (thumbs.get(t.identifier)?.left) stick.x = stick.y = 0; thumbs.delete(t.identifier); } feel(); };
    canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
    addEventListener('blur', () => { keys.clear(); mouse.flap = mouse.dive = false; });

    const on = (...codes: string[]) => codes.some(c => keys.has(c)) ? 1 : 0;
    const bent = (v: number) => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * ((a - .12) / .88) ** 1.35; };
    const wish = (dt: number) => {
      const w = { turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), climb: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), flap: on('Space'), dive: on('ShiftLeft', 'ShiftRight'), lookX: 0, lookY: 0 };
      if (document.pointerLockElement === canvas) { const k = Math.exp(-dt * 1.3); mouse.x *= k; mouse.y *= k; w.turn += mouse.x; w.climb += mouse.y; w.flap = Math.max(w.flap, +mouse.flap); w.dive = Math.max(w.dive, +mouse.dive); }
      w.turn += bent(stick.x); w.climb += bent(stick.y);
      for (const t of thumbs.values()) if (!t.left) { if (t.dive) w.dive = 1; else w.flap = 1; }
      let g: Gamepad | null | undefined; try { g = [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard'); } catch {}
      if (g) {
        const b = (i: number) => g.buttons[i]?.value || 0, a = [0, 1, 2, 3].map(i => bent(g.axes[i] || 0)), flap = Math.max(b(0), b(7)), dive = Math.max(b(1), b(6));
        if (a.some(Boolean) || flap || dive) used('pad');
        w.turn += a[0]; w.climb -= a[1]; w.flap = Math.max(w.flap, flap); w.dive = Math.max(w.dive, dive); w.lookX = a[2] * 2.4; w.lookY = -a[3] * .9;
      }
      if (inverted) w.climb = -w.climb;
      return w;
    };
    const fly = (w: { turn: number; climb: number; flap: number; dive: number; lookX: number; lookY: number }, dt: number) => {
      x.flight_fly(id, clamp(w.turn, -1, 1), clamp(w.climb, -1, 1), w.flap, w.dive, w.lookX, w.lookY, dt, aspect());
      drift = [(drift[0] + dt * 2) % 64, (drift[1] + dt * 1.1) % 64];
    };

    // The readout is always on. Only the resolution gives way when the device can't keep up, and the readout says so.
    let scale = 1, gaps: number[] = [], last = 0, renewed = 0, beats = 0, slow = 0;
    const left = document.querySelector('#stamina .left') as SVGPathElement;
    const show = (s: ReturnType<typeof seen>) => {
      const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length), sign = (v: number) => `${v < -.05 ? '−' : '+'}${Math.abs(v).toFixed(1)}`;
      $('stats').textContent = [`${(1000 / mean).toFixed(0)} fps, ${mean.toFixed(1)} ms`, `${Math.round(s.speed * 3.6)} km/h`, `${s.height.toFixed(0)} m high`, `${sign(s.rise)} m/s ${s.air > .8 ? 'in rising air' : s.rise > 0 ? 'climbing' : 'sinking'}`,
        `${Math.round(triangles).toLocaleString('en')} triangles`, `${canvas.width} x ${canvas.height}${scale < 1 ? `, lowered to ${Math.round(scale * 100)}%` : ''}`].join('\n');
      return mean;
    };
    const frame = (t: number) => {
      requestAnimationFrame(frame);
      const gap = last ? Math.min(1000, t - last) : 16; last = t; const dt = Math.min(.1, gap / 1000);
      const r = Math.min(2, devicePixelRatio || 1) * scale, w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      fly(wish(dt), dt); const s = draw(w, h);
      left.style.strokeDasharray = `${(s.stamina * 100).toFixed(1)} 200`; left.style.opacity = s.stamina > .005 ? '1' : '0'; $('stamina').classList.toggle('worn', s.worn > .5);
      if (++beats > 10) gaps.push(gap);
      if (gaps.length && t - renewed > 400) {
        const mean = show(s); renewed = t; gaps = [];
        // Below 60 for a while, but not at the steady 30 of a phone that saves power.
        slow = mean > 19.5 && Math.abs(mean - 33.3) > 1.2 ? slow + 1 : 0; if (slow > 4 && scale > .55) { scale *= .87; slow = 0; }
      }
      if (beats === 2) { note.style.opacity = '0'; window.flight.ready = true; if (!device) used(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'); }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to bring Hoozap back.'); });
    document.addEventListener('visibilitychange', () => { gaps = []; last = 0; });

    const home = [0, 60, 0, 0] as const;
    start(...home);
    window.flight = {
      ready: hold,
      start(...a) { start(...a); },
      fly(seconds, w = {}) { for (let i = 0; i < Math.round(seconds * 60); i++) fly({ turn: 0, climb: 0, flap: 0, dive: 0, lookX: 0, lookY: 0, ...w }, 1 / 60); const { v, ...rest } = seen(); return rest; },
      picture(w, h, a) { canvas.width = w; canvas.height = h; x.flight_fly(id, 0, 0, 0, 0, 0, 0, 0, w / h); if (a) x.flight_turn_camera(id, a.yaw, a.up, a.far, a.wide ?? .35); draw(w, h); return canvas.toDataURL('image/png'); },
    };
    if (hold) { note.remove(); return; }
    requestAnimationFrame(frame);
  } catch (e) { console.error(e); fail(`Hoozap could not take off: ${(e as Error).message}`); }
})();
