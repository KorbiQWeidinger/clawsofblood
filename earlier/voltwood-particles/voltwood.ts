// Carries Voltwood's particles, uniforms and shaders to WebGL2. The forest itself is made by the Blood module.
(async () => {
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, note = $('note'), readout = $('stats');
  const fail = (m: string) => { note.textContent = m; note.style.opacity = '1'; };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return fail('Voltwood needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return fail('Voltwood needs floating point render targets, which this device does not offer.');

  const module = await WebAssembly.compile(await (await fetch(BASE + 'voltwood.wasm?' + MARK)).arrayBuffer());
  const x = (await WebAssembly.instantiate(module, {})).exports as unknown as VoltwoodModule;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();
  const alloc = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
  const floats = (at: number, n: number) => new Float32Array(x.memory.buffer, at, n);
  const STRIDE = 32, TILE = 16, ROOT = 4, GROUPS = 5, DISCS = 0, BLADES = 1, VEINS = 2, WATER = 3, FALLS = 4;
  const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;

  /** A run of particles in a room of a few metres. */
  type Room = { at: number; n: number; mid: [number, number, number]; half: number };
  type Rooms = { head: number; list: Room[] }[] | null;
  type Carved = { key: string; shape?: number; n: number[]; lo: number; hi: number; buf: ArrayBuffer; rooms: Rooms };
  /** A square of land or a shape. What `settle` adds is only to be trusted once `state` is 2. */
  type Form = {
    state: number; rank: number; shape?: number; k: string; l: number; tx: number; tz: number; seen: number; d: number;
    vbo: WebGLBuffer; n: number[]; rooms: Rooms; at: number[]; lo: number; hi: number; bytes: number; va: (WebGLVertexArrayObject | null)[];
  };
  type Standing = { x: number; y: number; z: number; shape: number; c: number; s: number; size: number; beat: number };
  // The forest grows off the main thread, so moving never waits for it.
  const workerSource = `
    let x, cnt; const room = {};
    // A large shape is sorted into rooms of a few metres, so that only its near parts are drawn finely and
    // parts out of sight not at all. A first sixteenth stays a mix of the whole, for seeing it from afar.
    const sortRooms = (buf, from, n, wide) => {
      const f = new Float32Array(buf, from * 32, n * 8), w = new Uint32Array(buf, from * 32, n * 8), head = n >> 4, rooms = new Map(), of = new Array(n);
      for (let i = head; i < n; i++) {
        const X = f[i * 8], Y = f[i * 8 + 1], Z = f[i * 8 + 2], k = Math.floor(X / wide) + ',' + Math.floor(Y / wide) + ',' + Math.floor(Z / wide);
        let r = rooms.get(k); if (!r) rooms.set(k, r = { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
        r.n++; of[i] = r; [X, Y, Z].forEach((v, a) => { r.lo[a] = Math.min(r.lo[a], v); r.hi[a] = Math.max(r.hi[a], v); });
      }
      let at = head; const list = [...rooms.values()];
      for (const r of list) { r.at = r.next = at; at += r.n; }
      const old = w.slice();
      for (let i = head; i < n; i++) { const to = of[i].next++ * 8, was = i * 8; for (let k = 0; k < 8; k++) w[to + k] = old[was + k]; }
      return { head, list: list.map(r => ({ at: r.at, n: r.n, mid: r.lo.map((v, a) => (v + r.hi[a]) / 2), half: Math.hypot(...r.lo.map((v, a) => r.hi[a] - v)) / 2 })) };
    };
    const grab = n => { if (!room[n]) room[n] = x.blood_alloc(n * 32, 16) >>> 0; return room[n]; };
    onmessage = async e => {
      const d = e.data;
      if (d.module) {
        x = (await WebAssembly.instantiate(d.module, {})).exports;
        if (x.__wasm_call_ctors) x.__wasm_call_ctors();
        cnt = x.blood_alloc(64, 16) >>> 0; postMessage({ ready: 1 }); return;
      }
      let at = 0, ok = 0, cap = d.shape === undefined ? 260000 : 1400000;
      for (; !ok && cap < 6e6; cap *= 2) {
        at = grab(cap);
        ok = d.shape === undefined ? x.voltwood_tile(at, cap * 8, cnt, 8, d.tx, d.tz, d.level) : x.voltwood_shape(at, cap * 8, cnt, 8, d.shape);
      }
      const n = Array.from(new Uint32Array(x.memory.buffer, cnt, 5)), f = new Float32Array(x.memory.buffer, cnt, 7);
      const total = ok ? n.reduce((a, b) => a + b, 0) : 0;
      const buf = x.memory.buffer.slice(at, at + total * 32);
      const rooms = d.rooms && total ? [0, 1].map(g => sortRooms(buf, g ? n[0] : 0, n[g], d.rooms)) : null;
      postMessage({ key: d.key, shape: d.shape, n, lo: f[5], hi: f[6], buf, rooms }, [buf]);
    };`;
  const workers: Worker[] = [], idle: Worker[] = [], errands: Form[] = [];
  let arrive = (_m: Carved) => {};
  const hire = Math.max(1, Math.min(small ? 3 : 6, (navigator.hardwareConcurrency || 4) - 1));
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  for (let i = 0; i < hire; i++) {
    const w = new Worker(url);
    w.onmessage = e => { idle.push(w); if (!e.data.ready) arrive(e.data); };
    w.onerror = e => console.error('worker', e.message);
    w.postMessage({ module }); workers.push(w);
  }

  const textAt = alloc<Uint8Array>(65536);
  const source = (id: number) => { const n = x.voltwood_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
  const program = (v: number, f: number) => {
    const p = gl.createProgram();
    for (const [t, id] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t)!; gl.shaderSource(s, source(id)); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('shader ' + id + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('link ' + v + ': ' + gl.getProgramInfoLog(p));
    const at: Record<string, WebGLUniformLocation | null> = {};
    return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
  };

  try {
    const discs = program(0, 1), blades = program(2, 3), veins = program(4, 5), sky = program(6, 7), puffs = program(8, 9),
      water = program(10, 11), falls = program(12, 13), mist = program(14, 15), lay = program(6, 16), motes = program(17, 18),
      bolt = program(19, 18), down = program(6, 20), up = program(6, 21), grade = program(6, 22);
    type Program = ReturnType<typeof program>;
    const none = gl.createVertexArray();
    const drawn = { particles: 0, calls: 0 };
    const strip = (corners: number, n: number) => { if (n) { gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, n); drawn.particles += n; drawn.calls++; } };
    const full = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); drawn.calls++; };

    // Textures by unit: 0 what a pass reads, 1 glow, 2 grain, 3 the painted sky, 4 depth, 5 the picture so far.
    const wire = (p: Program) => { gl.useProgram(p.p); for (const [n, i] of [['tex', 0], ['glow', 1], ['uGrain', 2], ['uSky', 3], ['uDepth', 4], ['uScene', 5]] as const) { const u = p.u(n); if (u) gl.uniform1i(u, i); } };
    [discs, blades, veins, sky, puffs, water, falls, mist, lay, motes, bolt, down, up, grade].forEach(wire);
    const bind = (unit: number, tex: WebGLTexture | null, kind: number = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.activeTexture(gl.TEXTURE0); };

    const grainAt = alloc<Uint8Array>(64 ** 3 * 4); x.voltwood_grain(grainAt, 64 ** 3 * 4);
    const grain = gl.createTexture(); bind(2, grain, gl.TEXTURE_3D); gl.activeTexture(gl.TEXTURE2);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.memory.buffer, grainAt, 64 ** 3 * 4));
    gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
    x.blood_free(grainAt, 64 ** 3 * 4);

    const layout = (vbo: WebGLBuffer, base: number) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.SHORT, true, 12); f(2, 1, gl.UNSIGNED_SHORT, true, 18);
      f(3, 4, gl.UNSIGNED_BYTE, true, 20); f(4, 3, gl.BYTE, true, 24);
      gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 1, gl.UNSIGNED_BYTE, STRIDE, base + 27); gl.vertexAttribDivisor(5, 1);
      f(6, 4, gl.UNSIGNED_BYTE, true, 28);
      gl.bindVertexArray(null);
      return a;
    };
    let bytesLive = 0;
    const settle = (t: Form, m: Carved) => {
      t.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf), gl.STATIC_DRAW);
      t.n = m.n; t.rooms = m.rooms; t.at = [0, m.n[0]]; t.lo = m.lo; t.hi = m.hi; t.bytes = m.buf.byteLength; t.va = []; bytesLive += t.bytes;
      for (let g = 0, at = 0; g < GROUPS; at += m.n[g] * STRIDE, g++) t.va.push(m.n[g] ? layout(t.vbo, at) : null);
      t.state = 2;
    };
    // Points the bound layout of a shape at a later particle.
    const from = (t: Form, group: number, first: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, t.vbo); const at = (t.at[group] + first) * STRIDE;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, at); gl.vertexAttribPointer(1, 3, gl.SHORT, true, STRIDE, at + 12);
      gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, true, STRIDE, at + 18); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, at + 20);
      gl.vertexAttribPointer(4, 3, gl.BYTE, true, STRIDE, at + 24); gl.vertexAttribIPointer(5, 1, gl.UNSIGNED_BYTE, STRIDE, at + 27);
      gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, STRIDE, at + 28);
    };
    const discard = (t: Form) => { gl.deleteBuffer(t.vbo); t.va.forEach(a => a && gl.deleteVertexArray(a)); bytesLive -= t.bytes; };
    // Eight plain numbers an instance: puffs of cloud and mist, blades of lightning.
    const loose = (usage: number) => {
      const vbo = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      return { va, n: 0, fill(at: number, n: number) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, floats(at, n * 8), usage); this.n = n; } };
    };

    const NU = 12, uniAt = alloc<Float32Array>(96 * 4), uni = () => floats(uniAt, NU * 4);
    const use = (p: Program) => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), uni()); };
    const target = (w: number, h: number): Target => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };

    // The sky is painted once, from thousands of puffs of cloud.
    const heaven = target(2048, 860);
    gl.bindTexture(gl.TEXTURE_2D, heaven.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const cloudAt = alloc<Float32Array>(20000 * 32), cloud = loose(gl.STATIC_DRAW);
    cloud.fill(cloudAt, x.voltwood_clouds(cloudAt, 20000 * 8)); x.blood_free(cloudAt, 20000 * 32);
    x.voltwood_view(uniAt, 96, 0, 0, 0, 0, 0, 16, 9, 0);
    let painted = 0;
    const paint = (n: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, heaven.f); gl.viewport(0, 0, heaven.w, heaven.h);
      if (!painted) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use(puffs); gl.bindVertexArray(cloud.va);
      // A few at a time, in order, each also a turn to either side so that the seam does not show.
      const end = Math.min(cloud.n, painted + n);
      for (; painted < end; painted += 250) for (const s of [0, -2, 2]) {
        gl.uniform1f(puffs.u('uShift'), s);
        for (let i = 0; i < 2; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, painted * 32 + i * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(250, end - painted));
      }
      painted = end; gl.disable(gl.BLEND);
    };
    // The attribute offsets above need the buffer bound.
    const paintSky = (n: number) => { gl.bindVertexArray(cloud.va); bindCloud(); paint(n); };
    const bindCloud = (() => { gl.bindVertexArray(cloud.va); const b = gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING); gl.bindVertexArray(null); return () => gl.bindBuffer(gl.ARRAY_BUFFER, b); })();

    // Tiles: a quadtree around the camera. Near ones are fine, far ones coarse.
    const tiles = new Map<string, Form>(), shapes: Form[] = [], chunks = new Map<string, { list: Standing[]; seen: number }>();
    let frame = 0, wanted = 0, have = 0;
    const SOLO: Record<string, number> = { tree: 0, 'parasol-tree': 3, 'nest-tree': 9, 'standing-stone': 5, fern: 10, mushroom: 11, boulder: 12, lightning: -1 };
    const world = SHOW === 'world';
    const ask = (id: number) => { if (shapes[id]) return; shapes[id] = { state: 0 } as Form; errands.push({ shape: id, rank: -1e6 + id } as Form); wanted++; };
    if (world) [0, 9, 5, 6, 7, 8, 1, 3, 4, 2].forEach(ask); else if (SOLO[SHOW] >= 0) ask(SOLO[SHOW]);
    const want = (l: number, tx: number, tz: number, d: number) => {
      const k = l + '/' + tx + '/' + tz;
      let t = tiles.get(k);
      if (!t) { t = { k, l, tx, tz, state: 0, seen: frame, d } as Form; tiles.set(k, t); errands.push(t); wanted++; }
      t.seen = frame; t.d = d; t.rank = -t.l * 1e4 + d;
      return t;
    };
    arrive = m => {
      have++;
      if (m.shape !== undefined) return settle(shapes[m.shape], m);
      const t = tiles.get(m.key); if (t) settle(t, m);
    };
    const pump = () => {
      if (!errands.length || !idle.length) return;
      errands.sort((a, b) => a.rank - b.rank);
      while (idle.length && errands.length) {
        const t = errands.shift()!;
        if (t.shape !== undefined) { shapes[t.shape].state = 1; idle.pop()!.postMessage({ shape: t.shape, rooms: world && (t.shape < 5 || t.shape === 9) ? (t.shape === 3 || t.shape === 4 ? 5 : 8) : 0 }); continue; }
        if (frame - t.seen > 30) { tiles.delete(t.k); wanted--; continue; }
        t.state = 1; idle.pop()!.postMessage({ key: t.k, tx: t.tx, tz: t.tz, level: t.l });
      }
    };
    const Q = small ? { scale: .8, detail: .75, keep: 170e6 } : { scale: 1, detail: 1, keep: 520e6 };
    const sweep = () => {
      if (bytesLive < Q.keep) return;
      const old = [...tiles.values()].filter(t => t.state === 2 && frame - t.seen > 120 && t.l < ROOT).sort((a, b) => a.seen - b.seen);
      for (const t of old) { discard(t); tiles.delete(t.k); if (bytesLive < Q.keep * .8) break; }
      if (chunks.size > 1600) for (const [k, c] of chunks) if (frame - c.seen > 600) chunks.delete(k);
    };

    // What stands in each square of 64 metres.
    const CHUNK = 64, propsAt = alloc<Float64Array>(400 * 56);
    const chunkOf = (i: number, j: number) => {
      const k = i + '/' + j; let c = chunks.get(k);
      if (!c) {
        const n = x.voltwood_props(propsAt, 400 * 7, i * CHUNK, j * CHUNK, CHUNK), f = new Float64Array(x.memory.buffer, propsAt, n * 7), list: Standing[] = [];
        for (let q = 0; q < n; q++) { const [px, py, pz, shape, turn, size, beat] = f.subarray(q * 7, q * 7 + 7); list.push({ x: px, y: py, z: pz, shape, c: Math.cos(turn), s: Math.sin(turn), size, beat }); }
        c = { list, seen: frame }; chunks.set(k, c);
      }
      c.seen = frame; return c;
    };

    const LEVELS = 6;
    type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
    let T: { w: number; h: number; tex: Target[]; mist: Target; depth: WebGLTexture; both: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; ms: WebGLFramebuffer };
    const size = (w: number, h: number) => {
      if (T && T.w === w && T.h === h) return;
      if (T) { [...T.tex, T.mist].forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteTexture(T.depth); gl.deleteFramebuffer(T.both); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.d); gl.deleteFramebuffer(T.ms); }
      gl.activeTexture(gl.TEXTURE0);
      const tex = [target(w, h)];
      for (let i = 1; i <= LEVELS; i++) tex.push(target(Math.max(1, w >> i), Math.max(1, h >> i)));
      const fog = target(Math.ceil(w / 2), Math.ceil(h / 2));
      const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const both = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, both);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[0].t, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      const max = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0, n = Math.min(4, max);
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT32F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      T = { w, h, tex, mist: fog, depth, both, c, d, ms };
    };

    // What the camera can see, as six planes, for skipping what lies outside.
    const planes = new Float32Array(24);
    const frustum = (m: Float32Array) => {
      const r = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]], a = r(3);
      [r(0), r(1), r(2)].forEach((b, i) => { for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) planes[(i * 2 + s) * 4 + k] = a[k] + (s ? -b[k] : b[k]); });
    };
    const visible = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      for (let i = 0; i < 6; i++) {
        const a = planes[i * 4], b = planes[i * 4 + 1], c = planes[i * 4 + 2], d = planes[i * 4 + 3];
        if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false;
      }
      return true;
    };

    const cam = Fly(canvas, world ? { x: 0, y: 1.75, z: 0, yaw: .02, pitch: .075, lowest: -13 } : {});
    if (world) cam.floor = (a, b, c) => x.voltwood_floor(a, b, c);
    type Shown = { p: Pick<Standing, 'c' | 's' | 'size' | 'beat'>; g: Form; a: number; b: number; c: number; d: number; full: number; keep: number };
    const list: Form[] = [], stands: Shown[] = [];
    const pick = (l: number, tx: number, tz: number): boolean => {
      const s = TILE * 2 ** l, x0 = tx * s - cam.x, z0 = tz * s - cam.z;
      const t = want(l, tx, tz, Math.hypot(Math.max(x0, 0, -(x0 + s)), Math.max(z0, 0, -(z0 + s))));
      if (t.state !== 2) return false;
      const dy = Math.max(t.lo + 25 - cam.y, 0, cam.y - t.hi), d = t.d = Math.hypot(t.d, dy);
      if (l > 0 && d < s * 1.05 * Q.detail) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => {
          const a = (tx * 2 + i) * s / 2 - cam.x, b = (tz * 2 + j) * s / 2 - cam.z;
          return want(l - 1, tx * 2 + i, tz * 2 + j, Math.hypot(Math.max(a, 0, -(a + s / 2)), Math.max(b, 0, -(b + s / 2))));
        });
        if (kids.every(k => k.state === 2)) { for (const k of kids) pick(k.l, k.tx, k.tz); return true; }
      }
      if (t.n[0] && visible(x0 - 6, t.lo - cam.y - 2, z0 - 6, x0 + s + 6, t.hi - cam.y + 2, z0 + s + 6)) list.push(t);
      return true;
    };
    // How far a shape reaches sideways and up, and the gap between its particles, for size 1.
    const REACH = [[17, 37, .078], [17, 37, .078], [17, 37, .078], [8, 13, .058], [8, 13, .058], [1.3, 5, .042], [1.3, 5, .042], [1.3, 5, .042], [1.3, 5, .042], [22, 46, .105]];
    const plan = () => {
      frame++; list.length = 0; stands.length = 0;
      if (!world) return;
      // A particle for every few pixels; more of them on a dense screen, where a pixel is too small to see alone.
      const px = uni()[31], fine = 2.7 * Math.max(1, Math.min(1.6, (devicePixelRatio || 1) * Q.scale * .75));
      const rs = TILE * 2 ** ROOT, rx = Math.floor(cam.x / rs), rz = Math.floor(cam.z / rs), R = 3;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) <= R + .3) pick(ROOT, rx + i, rz + j);
      const ci = Math.floor(cam.x / CHUNK), cj = Math.floor(cam.z / CHUNK), C = 11;
      let fresh = 0;
      for (let j = -C; j <= C; j++) for (let i = -C; i <= C; i++) {
        if (i * i + j * j > C * C) continue;
        const X = (ci + i) * CHUNK - cam.x, Z = (cj + j) * CHUNK - cam.z;
        if (!visible(X - 20, -60 - cam.y, Z - 20, X + CHUNK + 20, 75 - cam.y, Z + CHUNK + 20)) continue;
        if (!chunks.has((ci + i) + '/' + (cj + j)) && ++fresh > 6) continue;
        for (const p of chunkOf(ci + i, cj + j).list) {
          const g = shapes[p.shape]; if (!g || g.state !== 2) continue;
          const [wide, tall, gap] = REACH[p.shape], a = p.x - cam.x, b = p.y - cam.y, c = p.z - cam.z, r = wide * p.size, t = tall * p.size;
          const flat = Math.hypot(a, c), d = Math.max(.5, Math.hypot(Math.max(0, flat - r * .55), Math.max(0, b, -(b + t))));
          if (p.shape >= 5 && p.shape < 9 && d > 420) continue;
          if (!visible(a - r, b - 2, c - r, a + r, b + t, c + r)) continue;
          // Far shapes need fewer, wider particles: about one for every few pixels.
          // Within the distance `full` every particle counts.
          const full = gap * p.size * px * Q.detail / fine, near = full / d;
          stands.push({ p, g, a, b, c, d, full, keep: Math.max(1 / 110, Math.min(1, near * near)) });
        }
      }
      list.sort((a, b) => a.d - b.d); stands.sort((a, b) => a.d - b.d);
      pump(); if (frame % 60 === 0) sweep();
    };

    const wrap = (a: number) => ((a % 4096) + 4096) % 4096;
    const ground = (p: Program, group: number, corners: number, share: number) => {
      use(p); gl.uniform4f(p.u('uStand'), 1, 0, 1, -1); gl.uniform1f(p.u('uThin'), 1);
      if (group === BLADES) gl.uniform1f(p.u('uStep'), 1);
      for (const t of list) {
        const all = t.n[group]; if (!all) continue;
        let n = all;
        // Moss threads lie in no order, so any first part of them is an even thinning.
        if (share) { const k = Math.max(.12, Math.min(1, share * TILE * 2 ** t.l / Math.max(t.d, 1))); n = Math.floor(all * k); gl.uniform1f(p.u('uThin'), Math.min(2.2, Math.pow(1 / k, .6))); }
        const s = TILE * 2 ** t.l, ox = t.tx * s, oz = t.tz * s;
        gl.uniform3f(p.u('uOrigin'), ox - cam.x, -cam.y, oz - cam.z);
        gl.uniform3f(p.u('uWorld'), wrap(ox), 0, wrap(oz));
        gl.bindVertexArray(t.va[group]); strip(corners, n);
      }
    };
    // Fewer particles must be wider to cover the same, and a little more, since what is left lies unevenly.
    const widen = (k: number) => Math.sqrt(1 / k) * (1 + .22 * Math.min(1, 2 - 2 * k));
    const standing = (p: Program, group: number, corners: number) => {
      use(p); gl.uniform3f(p.u('uWorld'), 0, 0, 0);
      for (const s of stands) {
        const all = s.g.n[group]; if (!all) continue;
        if (group === VEINS && s.d > 500) continue;
        const n = group === VEINS ? Math.ceil(all * Math.max(.3, Math.min(1, 110 / s.d))) : Math.max(1, Math.floor(all * s.keep));
        gl.uniform3f(p.u('uOrigin'), s.a, s.b, s.c); gl.uniform4f(p.u('uStand'), s.p.c, s.p.s, s.p.size, s.p.beat);
        if (group !== VEINS) gl.uniform1f(p.u('uThin'), Math.min(11, widen(s.keep)));
        if (group === BLADES) gl.uniform1f(p.u('uStep'), s.d < 26 ? .5 : 1);
        gl.bindVertexArray(s.g.va[group]);
        const rooms = s.keep > 1 / 16 && s.g.rooms && group < VEINS ? s.g.rooms[group] : null;
        if (!rooms) { strip(group === BLADES && s.d < 26 ? 6 : corners, n); continue; }
        strip(corners, rooms.head);
        for (const r of rooms.list) {
          const { c, s: q, size } = s.p, [X, Y, Z] = r.mid, a = (X * c + Z * q) * size + s.a, b = Y * size + s.b, e = (Z * c - X * q) * size + s.c, h = r.half * size + 1.5;
          if (!visible(a - h, b - h, e - h, a + h, b + h, e + h)) continue;
          const d = Math.max(.5, Math.hypot(a, b, e) - h), k = Math.min(1, (s.full / d) ** 2);
          const m = Math.floor(r.n * (k - 1 / 16) * 16 / 15); if (m < 1) continue;
          gl.uniform1f(p.u('uThin'), widen(k)); if (group === BLADES) gl.uniform1f(p.u('uStep'), d < 26 ? .5 : 1);
          from(s.g, group, r.at); strip(group === BLADES && d < 26 ? 6 : corners, m);
        }
        from(s.g, group, 0);
      }
    };

    const mistAt = alloc<Float32Array>(5000 * 32), fog = loose(gl.STREAM_DRAW), boltAt = alloc<Float32Array>(1200 * 32), stroke = loose(gl.STATIC_DRAW);
    let struck = -1, clock = 0, whole = false;
    const draw = (w: number, h: number) => {
      drawn.particles = drawn.calls = 0;
      size(w, h);
      x.voltwood_view(uniAt, 96, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock);
      if (SHOW === 'lightning') {
        // A stroke at the origin every other second, slowed down so that it can be seen.
        const U = uni(), age = clock % 2.4 * .4;
        U[40] = Math.floor(clock / 2.4) + 1; U[41] = age; U[19] = .35 * Math.exp(-age * 6);
        const flat = Math.hypot(cam.x, cam.z) || 1; U[16] = -cam.x / flat; U[17] = 0; U[18] = -cam.z / flat;
      }
      if (painted < cloud.n) paintSky(Math.max(500, whole ? 1e9 : 0));
      frustum(uni()); plan();
      if (!world) {
        const g = shapes[SOLO[SHOW]];
        if (g && g.state === 2) stands.push({ p: { c: 1, s: 0, size: 1, beat: 0 }, g, a: -cam.x, b: -cam.y, c: -cam.z, d: 1, full: 0, keep: 1 });
      }
      bind(2, grain, gl.TEXTURE_3D); bind(3, heaven.t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      standing(discs, DISCS, 4); ground(discs, DISCS, 4, 0);
      standing(blades, BLADES, 4); ground(blades, BLADES, 4, .9 * Q.detail);
      standing(veins, VEINS, 4); ground(veins, VEINS, 4, 0);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(none); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); use(sky); full();
      // From many samples to one, keeping the depth for everything soft that follows.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.both);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST); bind(4, T.depth);
      if (list.some(t => t.n[WATER])) {
        // Water mirrors a half-size copy of the picture so far.
        const c = T.tex[1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.useProgram(lay.p); bind(0, T.tex[0].t); full();
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h); bind(5, c.t);
        use(water); gl.uniform2f(water.u('uSize'), w, h); ground(water, WATER, 4, 0); bind(5, null);
      }
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h);
      if (list.length) ground(falls, FALLS, 4, 0);
      if (world) {
        // Mist is soft, so half the resolution is enough.
        fog.fill(mistAt, x.voltwood_mist(mistAt, 5000 * 8, cam.x, cam.y, cam.z, clock, small ? 200 : 260));
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.mist.f); gl.viewport(0, 0, T.mist.w, T.mist.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        use(mist); gl.uniform2f(mist.u('uScale'), w / T.mist.w, h / T.mist.h); gl.bindVertexArray(fog.va); strip(4, fog.n);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h);
        gl.useProgram(lay.p); bind(0, T.mist.t); gl.bindVertexArray(none); full();
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      const U = uni();
      if (U[40] !== struck) { struck = U[40]; stroke.fill(boltAt, x.voltwood_bolt(boltAt, 1200 * 8, struck)); }
      if (U[41] > 0 && U[41] < 2) { use(bolt); gl.uniform4f(bolt.u('uAt'), -cam.x, -cam.y, -cam.z, SHOW === 'lightning' ? 1 : 0); gl.bindVertexArray(stroke.va); strip(4, stroke.n); }
      use(motes); gl.bindVertexArray(none); strip(4, world ? 900 : 120);
      gl.disable(gl.BLEND);
      gl.useProgram(down.p);
      for (let i = 1; i <= LEVELS; i++) {
        const a = T.tex[i - 1], b = T.tex[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t);
        gl.uniform2f(down.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(down.u('first'), i === 1 ? 1 : 0); full();
      }
      gl.useProgram(up.p); gl.enable(gl.BLEND);
      for (let i = LEVELS; i > 1; i--) {
        const a = T.tex[i], b = T.tex[i - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t);
        gl.uniform2f(up.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(up.u('gain'), .7); full();
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(grade.p);
      bind(0, T.tex[0].t); bind(1, T.tex[1].t);
      gl.uniform2f(grade.u('size'), w, h); gl.uniform1f(grade.u('time'), clock % 100); full();
      bind(1, null); bind(4, null);
    };

    // For tests and pictures: place the camera, wait for the forest, take a still.
    const page = {
      ready: false,
      cam, Q, tiles, shapes, drawn, chunks,
      set clock(v: number) { clock = v; }, get clock() { return clock; },
      stats: () => ({ ...drawn, tiles: list.length, stands: stands.length, mb: bytesLive / 1e6, waiting: errands.length }),
      props: () => { const out: Standing[] = []; for (const c of chunks.values()) out.push(...c.list); return out; },
      settle: async (w: number, h: number) => {
        for (let i = 0; i < 20000; i++) {
          x.voltwood_view(uniAt, 96, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock); frustum(uni()); plan(); pump();
          if (!errands.length && idle.length === workers.length && i > 12) return i;
          await new Promise(r => setTimeout(r, 5));
        }
        return undefined;
      },
      shot(w: number, h: number) { whole = true; canvas.width = w; canvas.height = h; draw(w, h); return canvas.toDataURL('image/png'); },
      draw,
    };
    Object.assign(window, { voltwood: page });
    if (location.hash === '#hold') { note.remove(); page.ready = true; return; }

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
    if (!world) {
      // One thing alone, on the inspection page that every creature and asset shares.
      const [title, height, far] = ({ tree: ['Great tree', 16, 46], 'parasol-tree': ['Parasol tree', 6, 20], 'nest-tree': ['Nest tree', 16, 54], 'standing-stone': ['Standing stone', 2, 7.5],
        fern: ['Fern', .4, 2], mushroom: ['Mushrooms', .15, 1.1], boulder: ['Boulder', .3, 3], lightning: ['Lightning', 165, 520] } as Record<string, [title: string, height: number, far: number]>)[SHOW];
      while (SOLO[SHOW] >= 0 && shapes[SOLO[SHOW]].state !== 2) { pump(); await new Promise(r => setTimeout(r, 15)); }
      const began = performance.now();
      return Inspect({
        title, inspiration: BASE + 'inspiration.png', home: { yaw: .35, pitch: .1, far, focus: [0, height, 0] }, near: far * .12, distant: far * 2,
        draw(v, w, h) {
          clock = 10 + (performance.now() - began) / 1000;
          cam.yaw = -v.yaw; cam.pitch = -v.pitch;
          cam.x = v.focus[0] + Math.sin(v.yaw) * Math.cos(v.pitch) * v.far; cam.y = v.focus[1] + Math.sin(v.pitch) * v.far; cam.z = v.focus[2] + Math.cos(v.yaw) * Math.cos(v.pitch) * v.far;
          draw(w, h);
        },
        stats: () => [['particles', drawn.particles.toLocaleString('en')], ['draw calls', drawn.calls], ['MB of particles', (bytesLive / 1e6).toFixed(1)]],
      });
    }

    const HELP = {
      touch: 'Left thumb moves, pushed far it rushes. Right thumb looks. Look up and move to rise.',
      keys: 'Click, then look with the mouse. WASD moves, Space and C rise and sink, Shift rushes, the wheel sets the pace.',
      pad: 'Left stick moves, right stick looks. A and B rise and sink, the right bumper rushes.',
    };
    // Quality. A step down is a trial: if frames do not get shorter, something else sets the pace, such as a
    // phone's low power mode holding 30 frames a second, so the step is taken back and not tried again soon.
    let ema = 0, trial: { was: number; left: number; scale: number; detail: number } | null = null, rest = 240, failed = 0, slow = 0;
    const judge = (gap: number) => {
      ema = ema ? ema + (Math.min(gap, 100) - ema) * .05 : gap;
      if (errands.length > 3 || rest-- > 0) return;
      if (trial) {
        if (--trial.left > 0) return;
        if (ema > trial.was * .92) { Q.scale = trial.scale; Q.detail = trial.detail; rest = 1200 * ++failed * failed; } else failed = 0;
        trial = null; slow = 0; return;
      }
      slow = ema > 18.4 ? slow + 1 : Math.max(0, slow - 1);
      if (slow < 90) return;
      trial = { was: ema, left: 80, scale: Q.scale, detail: Q.detail };
      if (Q.scale * (devicePixelRatio || 1) > 1.6) Q.scale *= .85; else if (Q.detail > .62) Q.detail *= .85; else if (Q.scale > .55) Q.scale *= .85; else if (Q.detail > .45) Q.detail *= .85; else { trial = null; rest = 1e9; }
    };
    let last = 0, gaps: number[] = [], work = 0, renewed = 0, shown = false;
    const show = () => {
      const sum = gaps.reduce((a, b) => a + b, 0), n = gaps.length;
      readout.textContent = [
        `${(1000 * n / sum).toFixed(0)} fps`,
        `frame      ${(sum / n).toFixed(1)} ms, longest ${Math.max(...gaps).toFixed(1)} ms`,
        `cpu work   ${(work / n).toFixed(2)} ms`,
        `particles  ${drawn.particles.toLocaleString('en')}`,
        `draw calls ${drawn.calls}`,
        `resolution ${canvas.width} x ${canvas.height} (${Math.round(Q.scale * 100)}%)`,
        `detail     ${Math.round(Q.detail * 100)}%`,
        `memory     ${(bytesLive / 1048576).toFixed(0)} MB graphics, ${(x.memory.buffer.byteLength / 1048576).toFixed(0)} MB module`,
        `place      ${cam.x.toFixed(0)}, ${cam.y.toFixed(0)}, ${cam.z.toFixed(0)}`,
      ].join('\n');
    };
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      const gap = last ? Math.min(250, now - last) : 16, dt = Math.min(.1, gap / 1000), start = performance.now(); last = now; clock += dt;
      cam.step(dt);
      const r = (devicePixelRatio || 1) * Q.scale;
      const w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      draw(w, h);
      work += performance.now() - start; gaps.push(gap); judge(gap);
      if (now - renewed > 500) { show(); gaps = []; work = 0; renewed = now; }
      if (!shown) {
        if (errands.length || idle.length < workers.length || frame < 20) note.textContent = `Growing Voltwood ${wanted ? Math.floor(100 * have / wanted) : 0}%`;
        else { shown = true; note.textContent = HELP[small ? 'touch' : 'keys']; setTimeout(() => { note.style.opacity = '0'; }, 9000); }
      }
    };
    addEventListener('gamepadconnected', () => { note.textContent = HELP.pad; note.style.opacity = '1'; setTimeout(() => { note.style.opacity = '0'; }, 8000); });
    // Time spent in a hidden tab is not a slow frame.
    document.addEventListener('visibilitychange', () => { last = 0; gaps = []; work = 0; ema = 0; rest = 120; });
    requestAnimationFrame(tick);
  } catch (e) { console.error(e); fail('Voltwood could not be drawn: ' + (e as Error).message); }
})();
