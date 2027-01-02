// Carries Voltwood's carved triangles, uniforms and shaders to WebGL2. The shapes are made by the Blood module.
(async () => {
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, note = $('note'), readout = $('stats');
  const fail = (m: string) => { note.textContent = m; note.style.opacity = '1'; };
  if (location.hash === '#log') {
    // Only what matters: the seconds that were slow or changed something, and those around them.
    let all: string[] = []; try { all = (localStorage.getItem('voltwood.log') || '').split('\n').filter(Boolean); } catch {}
    const odd = all.map(l => l.startsWith('- ') || +l.slice(9, 12) < 52), lines = all.filter((_, i) => odd.slice(Math.max(0, i - 1), i + 2).some(Boolean));
    fail(''); readout.hidden = false; readout.style.cssText += ';display:block;font-size:11px;line-height:1.25;overflow:auto;max-height:100vh;pointer-events:auto;z-index:9';
    readout.textContent = [`${all.filter(l => !l.startsWith('- ')).length} seconds, ${odd.filter((o, i) => o && !all[i].startsWith('- ')).length} of them below 52 fps`, 'time     fps  longest chip res triangles calls waiting grown place', ...lines.slice(-60)].join('\n');
    return;
  }
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: !!window.Stage?.asked, powerPreference: 'high-performance' });
  if (!gl) return fail('Voltwood needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return fail('Voltwood needs floating point render targets, which this device does not offer.');
  // In the one world other biomes lie around the forest, see biomes/lands.ts.
  const lands = window.Lands && await Lands(gl, window.Lands);
  const module = await WebAssembly.compile(await (await fetch(BASE + 'voltwood.wasm?' + MARK)).arrayBuffer());
  const x = (await WebAssembly.instantiate(module, {})).exports as unknown as VoltwoodModule;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();
  const alloc = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
  const floats = (at: number, n: number) => new Float32Array(x.memory.buffer, at, n);
  const CORNER = 28, STRIDE = 32, TILE = 16, ROOT = 4, CHUNK = 64, CLUSTER = 17, VEINS = 5, FALLS = 6;
  const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;

  // The forest is carved off the main thread, so moving never waits for it.
  const workerSource = `
    let x, out, index, loose, counts, props; const V = 400000, I = 1200000, L = 60000;
    onmessage = async e => {
      const d = e.data;
      if (d.module) {
        x = (await WebAssembly.instantiate(d.module, {})).exports; if (x.__wasm_call_ctors) x.__wasm_call_ctors();
        const a = n => x.blood_alloc(n, 16) >>> 0; out = a(V * 28); index = a(I * 4); loose = a(L * 32); counts = a(1100); props = a(22400);
        postMessage({ ready: 1 }); return;
      }
      if (d.grove) { const m = x.voltwood_props(props, 2800, d.i, d.j, d.size), uprights = x.memory.buffer.slice(props, props + m * 56); postMessage({ grove: d.grove, uprights }, [uprights]); return; }
      const ok = d.gallery ? x.voltwood_gallery(out, V * 7, index, I, loose, L * 8, counts, 9, ...d.gallery) : d.island ? x.voltwood_carve(out, V * 7, index, I, loose, L * 8, counts, 9, 0) : d.shape === undefined ? x.voltwood_land(out, V * 7, index, I, loose, L * 8, counts, 270, d.tx, d.tz, d.level) : x.voltwood_stand(out, V * 7, index, I, loose, L * 8, counts, 9, d.shape, d.lod);
      const b = x.memory.buffer, n = [...new Uint32Array(b, counts, 9)], f = new Float32Array(b, counts, 9), all = n[5] + n[6];
      if (!ok) { postMessage({ key: d.key, gallery: d.gallery, shape: d.shape, lod: d.lod, failed: 1 }); return; }
      const count = n[1] + n[2] + n[3] + n[4], idx = b.slice(index, index + count * 4);
      const r = { key: d.key, gallery: d.gallery, shape: d.shape, lod: d.lod, n, lo: f[7], hi: f[8], out: b.slice(out, out + n[0] * 28), index: idx, loose: b.slice(loose, loose + all * 32), glass: d.level < 2 ? new Float32Array(b.slice(counts + 40, counts + 40 + new Uint32Array(b, counts, 10)[9] * 16)) : undefined };
      postMessage(r, [r.out, r.index, r.loose]);
    };`;
  const workers: Worker[] = [], idle: Worker[] = [], errands: Forest.Form[] = [];
  let arrive = (_m: Forest.Carved) => {}, planted = (_k: string, _uprights: ArrayBuffer) => {};
  // Squares of the forest whose trees and stones are still to be worked out.
  const groves: { k: string; i: number; j: number; d: number }[] = [];
  const hire = Math.max(1, Math.min(small ? 3 : 6, (navigator.hardwareConcurrency || 4) - 1)), url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  for (let i = 0; i < hire; i++) {
    const w = new Worker(url); w.onmessage = e => { idle.push(w); if (e.data.grove) planted(e.data.grove, e.data.uprights); else if (!e.data.ready) arrive(e.data); };
    w.onerror = e => console.error('worker', e.message); w.postMessage({ module }); workers.push(w);
  }

  const textAt = alloc<Uint8Array>(65536);
  // Making the text may grow the memory, so its buffer is only looked up afterwards.
  const source = (id: number) => { const n = x.voltwood_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)).replace('i<26', small ? 'i<15' : 'i<26'); };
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
    return { p, u: (n: string) => at[n] !== undefined ? at[n] : (at[n] = gl.getUniformLocation(p, n)) };
  };

  try {
    const solid = program(30, 31), leaves = program(30, 32), solidFade = program(30, 37), leavesFade = program(30, 38), sheets = program(35, 36), veins = program(42, 5), sky = program(6, 7), puffs = program(8, 9), water = program(33, 34), falls = program(12, 13),
      mist = program(14, 15), lay = program(6, 16), drape = program(6, 39), shed = program(40, 41), motes = program(17, 18), bolt = program(19, 18), down = program(6, 20), up = program(6, 21), deep = program(44, 45), grade = program(6, window.Stage?.asked ? 43 : 22);
    type Program = ReturnType<typeof program>;
    const none = gl.createVertexArray(), drawn = { triangles: 0, particles: 0, calls: 0 };
    const strip = (corners: number, n: number) => { if (n) { gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, n); drawn.particles += n; drawn.calls++; } };
    const full = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); drawn.calls++; };
    for (const p of [solid, leaves, solidFade, leavesFade, sheets, veins, sky, puffs, water, falls, mist, lay, drape, motes, bolt, down, up, deep, grade]) {
      gl.useProgram(p.p); for (const [n, i] of [['tex', 0], ['glow', 1], ['uGrain', 2], ['uSky', 3], ['uDepth', 4], ['uScene', 5], ['uPages', 6], ['uStands', 7], ['uVeins', 8]] as const) { const u = p.u(n); if (u) gl.uniform1i(u, i); }
    }
    const bind = (unit: number, tex: WebGLTexture | null, kind: number = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.activeTexture(gl.TEXTURE0); };
    const grainAt = alloc<Uint8Array>(64 ** 3 * 4); x.voltwood_grain(grainAt, 64 ** 3 * 4);
    const grain = gl.createTexture(); bind(2, grain, gl.TEXTURE_3D); gl.activeTexture(gl.TEXTURE2);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.memory.buffer, grainAt, 64 ** 3 * 4));
    gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
    x.blood_free(grainAt, 64 ** 3 * 4);

    // A value handed over `flat` comes from the last corner of a triangle in WebGL, but from the first on Apple's chips.
    // Left alone, the browser there rewrites the corners of every piece, and with many pieces again for every picture:
    // 11 to 40 ms instead of 2 on an M4. So the first corner decides, and the corners are handed over turned by one.
    const early = gl.getExtension('WEBGL_provoking_vertex'); early?.provokingVertexWEBGL(early.FIRST_VERTEX_CONVENTION_WEBGL);

    // A carved shape: corners and triangles, then its loose particles.
    let bytes = 0;
    const attr = (i: number, n: number, t: number, norm: boolean, stride: number, off: number, div: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, off); gl.vertexAttribDivisor(i, div); };
    // All carved pieces share a few large blocks of graphics memory, so that one call can draw many of them. Corners are
    // dealt out in pages of 256, and a table tells the shaders which piece a page belongs to; see FIND in shaders.blood.
    const multi = gl.getExtension('WEBGL_multi_draw'), PAGE = 256, DOTS = 1024 * PAGE, EDGES = DOTS * 3, ROW = 512, FIRST = 60000;
    const table = (kind: number, w: number, h: number) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
    const rows = small ? 640 : 1536, pages = table(gl.R16UI, 128, 512), places = table(gl.RGBA32F, 256, 40), strokes = table(gl.RGBA32UI, 1024, rows), blocks: (Block | null)[] = [], slots: number[] = [];
    for (let i = 2047; i >= 0; i--) slots.push(i);
    type Shelf = ReturnType<typeof shelf>;
    type Block = { i: number; va: WebGLVertexArrayObject; corners: WebGLBuffer; list: WebGLBuffer; dots: Shelf; edges: Shelf };
    type Kind = 'solid' | 'leaves' | 'water' | 'sheets';
    /** A form with all that `settle` adds: where it lies in graphics memory. Only to be trusted once its `state` is 2. */
    type Form = Forest.Form & Record<Kind, number> & {
      block: Block; dots: [at: number, n: number]; edges: [at: number, n: number]; slot: number; line: [at: number, n: number] | null; veins: number;
      spray: { n: number; vbo?: WebGLBuffer; a?: WebGLVertexArrayObject }; at: Record<Kind, number>; lo: number; hi: number; bytes: number;
      island?: number; split?: boolean; X: number; Y: number; Z: number; fade: number;
    };
    // Room of a fixed length, handed out from the first gap that is wide enough.
    const shelf = (length: number) => {
      const gaps: [at: number, n: number][] = [[0, length]];
      return {
        take(n: number) { const g = gaps.find(g => g[1] >= n); if (!g) return -1; const at = g[0]; g[0] += n; g[1] -= n; if (!g[1]) gaps.splice(gaps.indexOf(g), 1); return at; },
        give(at: number, n: number) { let i = gaps.findIndex(g => g[0] > at); if (i < 0) i = gaps.length; gaps.splice(i, 0, [at, n]); for (const j of [i, i - 1]) if (gaps[j] && gaps[j + 1] && gaps[j][0] + gaps[j][1] === gaps[j + 1][0]) { gaps[j][1] += gaps[j + 1][1]; gaps.splice(j + 1, 1); } },
        get empty() { return gaps.length === 1 && gaps[0][1] === length; },
      };
    };
    const lines = shelf(rows);
    // Marks a run of pages as belonging to a piece.
    const claim = (from: number, n: number, slot: number) => {
      const ids = new Uint16Array(128).fill(slot); gl.bindTexture(gl.TEXTURE_2D, pages); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
      for (let at = from; at < from + n;) { const x0 = at % 128, w = Math.min(128 - x0, from + n - at); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, at >> 7, w, 1, gl.RED_INTEGER, gl.UNSIGNED_SHORT, ids, 0); at += w; }
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    };
    const block = (): Block => {
      let i = blocks.findIndex(b => !b); if (i < 0) i = blocks.length;
      const va = gl.createVertexArray(), corners = gl.createBuffer(), list = gl.createBuffer(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, DOTS * CORNER, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, EDGES * 4, gl.STATIC_DRAW);
      attr(0, 3, gl.FLOAT, false, CORNER, 0, 0); attr(1, 4, gl.UNSIGNED_BYTE, true, CORNER, 12, 0); attr(2, 3, gl.BYTE, true, CORNER, 16, 0);
      gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, CORNER, 19);
      attr(4, 4, gl.UNSIGNED_BYTE, true, CORNER, 20, 0); attr(5, 2, gl.SHORT, true, CORNER, 24, 0);
      gl.bindVertexArray(null); return blocks[i] = { i, va, corners, list, dots: shelf(1024), edges: shelf(EDGES) };
    };
    const settle = (t: Forest.Form, m: Forest.Carved) => {
      gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
      const dots = m.n[0], edges = m.n[1] + m.n[2] + m.n[3] + m.n[4], need = Math.ceil(dots / PAGE);
      let home!: Block, at = -1, from = -1;
      for (const b of [...blocks, null]) {
        if (b === null && home) break;
        const q = b ?? block();
        at = q.dots.take(need); if (at < 0) continue;
        from = q.edges.take(edges); if (from < 0) { q.dots.give(at, need); continue; }
        home = q; break;
      }
      const slot = slots.pop()!, idx = new Uint32Array(m.index), base = at * PAGE; for (let i = 0; i < edges; i += 3) { const a = idx[i] + base, b = idx[i + 1] + base, c = idx[i + 2] + base; if (early) { idx[i] = c; idx[i + 1] = a; idx[i + 2] = b; } else { idx[i] = a; idx[i + 1] = b; idx[i + 2] = c; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, home.corners); gl.bufferSubData(gl.ARRAY_BUFFER, at * PAGE * CORNER, m.out);
      gl.bindVertexArray(home.va); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, from * 4, idx); gl.bindVertexArray(null);
      claim(home.i * 1024 + at, need, slot);
      // Its lightning lies in rows of a picture, its falling drops in a buffer of their own.
      const many = m.n[VEINS], tall = Math.ceil(many / ROW), line = many ? lines.take(tall) : -1;
      if (line >= 0) {
        const px = new Uint32Array(tall * ROW * 8); px.set(new Uint32Array(m.loose, 0, many * 8));
        gl.bindTexture(gl.TEXTURE_2D, strokes); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, line, 1024, tall, gl.RGBA_INTEGER, gl.UNSIGNED_INT, px); claim(FIRST + line, tall, slot);
      }
      const spray: Form['spray'] = { n: m.n[FALLS] };
      if (spray.n) {
        spray.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spray.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.loose, many * STRIDE, spray.n * STRIDE), gl.STATIC_DRAW);
        spray.a = gl.createVertexArray(); gl.bindVertexArray(spray.a);
        attr(0, 3, gl.FLOAT, false, STRIDE, 0, 1); attr(1, 3, gl.SHORT, true, STRIDE, 12, 1); attr(2, 1, gl.UNSIGNED_SHORT, true, STRIDE, 18, 1);
        attr(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 20, 1); attr(6, 4, gl.UNSIGNED_BYTE, true, STRIDE, 28, 1); gl.bindVertexArray(null);
      }
      const size = m.out.byteLength + m.index.byteLength + m.loose.byteLength; bytes += size;
      Object.assign(t, { block: home, dots: [at, need], edges: [from, edges], slot, line: line < 0 ? null : [line, tall], veins: line < 0 ? 0 : many, spray, solid: m.n[1], leaves: m.n[2], water: m.n[3], sheets: m.n[4], at: { solid: from, leaves: from + m.n[1], water: from + m.n[1] + m.n[2], sheets: from + m.n[1] + m.n[2] + m.n[3] }, shown: 0, lo: m.lo, hi: m.hi, bytes: size, state: 2 } satisfies Partial<Form>);
    };
    const discard = (form: Forest.Form) => {
      const t = form as Form, b = t.block; b.dots.give(...t.dots); b.edges.give(...t.edges); slots.push(t.slot); if (t.line) lines.give(...t.line);
      if (t.spray.n) { gl.deleteBuffer(t.spray.vbo!); gl.deleteVertexArray(t.spray.a!); }
      if (b.dots.empty && blocks.filter(Boolean).length > 1) { gl.deleteVertexArray(b.va); gl.deleteBuffer(b.corners); gl.deleteBuffer(b.list); blocks[b.i] = null; }
      bytes -= t.bytes;
    };
    const instances = (usage: number) => {
      const vbo = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (let i = 0; i < 2; i++) attr(i, 4, gl.FLOAT, false, 32, i * 16, 1);
      gl.bindVertexArray(null);
      return { va, vbo, n: 0, fill(at: number, n: number) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, floats(at, n * 8), usage); this.n = n; } };
    };
    // A page with somebody who flies, such as play/, brings the camera that follows them and draws them into this picture. forest.d.ts says what it has.
    const flyer = window.Flyer;
    const uniAt = alloc<Float32Array>(96 * 4), uni = () => floats(uniAt, 48), use = (p: Program) => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), uni()); if (lands) { const b = p.u('B'); if (b) gl.uniform4fv(b, lands.look); } const w = p.u('PUSH'); if (w) gl.uniform4fv(w, pushes); if (flyer) { const a = p.u('SEEN'); if (a) gl.uniform4fv(a, flyer.seen); const q = flyer.arrival && p.u('ARRIVAL'); if (q) gl.uniform4fv(q, flyer.arrival!); const d = flyer.dry && p.u('DRY'); if (d) gl.uniform2fv(d, flyer.dry!); } };
    // Anything that beats the air calls push: a place in the world and how hard. It fades within a second or so.
    const pushes = new Float32Array(16), gusts: { x: number; y: number; z: number; power: number }[] = [];
    const push: Forest.Push = (x, y, z, power) => { gusts.unshift({ x, y, z, power }); gusts.length = Math.min(gusts.length, 4); };
    const target = (w: number, h: number, kind: number = gl.R11F_G11F_B10F): Target => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };

    // The sky is painted once, from thousands of puffs of cloud, each also a turn to either side to hide the seam.
    const heaven = target(2048, 860, gl.RGBA16F); gl.bindTexture(gl.TEXTURE_2D, heaven.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const cloudAt = alloc<Float32Array>(20000 * 32), cloud = instances(gl.STATIC_DRAW); cloud.fill(cloudAt, x.voltwood_clouds(cloudAt, 160000)); x.blood_free(cloudAt, 640000);
    x.voltwood_view(uniAt, 96, 0, 0, 0, 0, 0, 16, 9, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, heaven.f); gl.viewport(0, 0, heaven.w, heaven.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(puffs); gl.bindVertexArray(cloud.va); gl.bindBuffer(gl.ARRAY_BUFFER, cloud.vbo);
    for (let i = 0; i < cloud.n; i += 250) for (const s of [0, -2, 2]) {
      gl.uniform1f(puffs.u('uShift'), s); for (let k = 0; k < 2; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, i * 32 + k * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(250, cloud.n - i));
    }
    gl.disable(gl.BLEND);

    const LEVELS = small ? 5 : 6;
    type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
    type Picture = { w: number; h: number; tex: Target[]; mist: Target; depth: WebGLTexture; both: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; ms: WebGLFramebuffer };
    // The picture being drawn, and those of other sizes whose turn comes again.
    let T: Picture; const sizes: Picture[] = [];
    const size = (w: number, h: number) => {
      if (T && T.w === w && T.h === h) return;
      const at = sizes.findIndex(p => p.w === w && p.h === h); if (at >= 0) { T = sizes[at]; return; }
      if (sizes.length >= (window.Stage?.asked ? 3 : 1)) { const p = sizes.shift()!; [...p.tex, p.mist].forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteTexture(p.depth); gl.deleteFramebuffer(p.both); gl.deleteRenderbuffer(p.c); gl.deleteRenderbuffer(p.d); gl.deleteFramebuffer(p.ms); }
      gl.activeTexture(gl.TEXTURE0);
      const tex = [target(w, h)]; for (let i = 1; i <= LEVELS; i++) tex.push(target(Math.max(1, w >> i), Math.max(1, h >> i)));
      const k = small ? 4 : 2, fog = target(Math.ceil(w / k), Math.ceil(h / k), gl.RGBA16F);
      const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const both = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, both);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[0].t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)[0] || 0);
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.R11F_G11F_B10F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      sizes.push(T = { w, h, tex, mist: fog, depth, both, c, d, ms });
    };

    /** Something standing, with the form it is in, the one it is leaving, and how far the change is. */
    type Stood = Forest.Standing & { lod?: number; old?: number; mix?: number; seen?: number };
    // The page with one island shows the same things on a small stage, to look at them closely.
    const island = document.documentElement.dataset.world === 'island' ? { k: 'island', tx: 0, tz: 0, island: 1, state: 0, rank: -9e9, d: 0 } as Form : null;
    const STAGE = [[0, -5.6, 1.15, -5.4, 2.2, .98, .3], [5, 8.6, .1, .4, -.35, 1.3, .7]].map(([shape, x, y, z, turn, size, beat]): Stood => ({ shape, x, y, z, c: Math.cos(turn), s: Math.sin(turn), size, beat }));
    // A page with a stage of its own, such as biomes/voltwood/parts, brings its camera and says what is carved and where it stands.
    const stage = window.Stage;
    const free = stage || flyer ? null : Fly(canvas, island ? { x: 1.2, y: 1.9, z: 12.6, yaw: -.06, pitch: .10, lowest: -13 } : { x: 0, y: 1.75, z: 0, yaw: .02, pitch: .075, lowest: -13 });
    const cam: Forest.Camera = stage ? stage.cam : flyer ? flyer.cam : free!;
    if (free && !island) { free.floor = (a, b, c) => x.voltwood_floor(a, b, c); free.solid = (a, b, c) => x.voltwood_within(a, b, c) > 0; }
    const Q: Forest.Quality = { scale: 1, detail: small ? .64 : 1, keep: small ? 90e6 : 300e6 };

    // Tiles: a quadtree around the camera. Near ones are fine, far ones coarse.
    // How far a shape reaches sideways and up at size 1, and the distance at which its first simpler form takes over.
    const REACH = [[17, 37, 23], [17, 37, 23], [17, 37, 23], [9, 14, 14], [9, 14, 14], [1.3, 5, 22], [1.3, 5, 22], [1.3, 5, 22], [1.3, 5, 22], [22, 46, 26], [6, 15, 16], [6, 13, 16], [6, 3, 16], [6, 3, 16], [3, 2, 14]];
    const tiles = new Map<string, Form>(), chunks = new Map<string, { list: (Forest.Upright & Stood)[]; seen: number }>(), shapes: Form[][] = [];
    let frame = 0, wanted = 0, have = 0;
    if (island) { tiles.set(island.k, island); errands.push(island); wanted++; }
    for (let i = 0; i < REACH.length; i++) shapes.push([3, 2, 1, 0].map(lod => { const s = { shape: i, lod, state: 0, rank: (lod === 3 ? -2e6 : lod === 0 ? -1e4 : -1e6) - i } as Form; if (!stage && (!island || STAGE.some(p => p.shape === i))) { errands.push(s); wanted++; } return s; }).reverse());
    const want = (l: number, tx: number, tz: number, d: number) => {
      const k = l + '/' + tx + '/' + tz; let t = tiles.get(k);
      if (!t) { t = { k, l, tx, tz, state: 0, seen: frame, d } as Form; tiles.set(k, t); errands.push(t); wanted++; }
      t.seen = frame; t.d = d; t.rank = -t.l * 1e4 + d; return t;
    };
    // Counts the squares with crystals that came up close by, so that whoever keeps a list knows when to ask again.
    let sprung = 0;
    arrive = m => { have++; if (m.gallery) return stage!.arrive(m); if (m.failed) return console.error('too large', m); if (m.shape !== undefined) return settle(shapes[m.shape][m.lod!], m); const t = tiles.get(m.key); if (t) { settle(t, m); (t as Form).glass = m.glass; if (m.glass?.length && t.l < 2 && Math.hypot((t.tx + .5) * TILE * 2 ** t.l - cam.x, (t.tz + .5) * TILE * 2 ** t.l - cam.z) < 80) sprung++; } };
    const pump = () => {
      // Trees come before the ground: without them nothing tells where a square of forest is.
      if (groves.length) groves.sort((a, b) => a.d - b.d);
      while (idle.length && groves.length) { const g = groves.shift()!; idle.pop()!.postMessage({ grove: g.k, i: g.i * CHUNK, j: g.j * CHUNK, size: CHUNK }); }
      if (!errands.length || !idle.length) return;
      errands.sort((a, b) => a.rank - b.rank);
      while (idle.length && errands.length) {
        const t = errands.shift() as Form;
        if (t.gallery) { t.state = 1; idle.pop()!.postMessage({ key: t.k, gallery: t.gallery, shape: t.shape }); continue; }
        if (t.shape !== undefined) { t.state = 1; idle.pop()!.postMessage({ shape: t.shape, lod: t.lod }); continue; }
        if (!t.island && frame - t.seen! > 30) { tiles.delete(t.k); wanted--; continue; }
        t.state = 1; idle.pop()!.postMessage({ key: t.k, island: t.island, tx: t.tx, tz: t.tz, level: t.l });
      }
    };
    const sweep = () => {
      if (chunks.size > 1600) for (const [k, c] of chunks) if (frame - c.seen > 600) chunks.delete(k);
      if (bytes < Q.keep) return;
      for (const t of [...tiles.values()].filter(t => t.state === 2 && frame - t.seen! > 120 && !live.has(t) && t.l < ROOT).sort((a, b) => a.seen! - b.seen!)) { discard(t); tiles.delete(t.k); if (bytes < Q.keep * .8) break; }
    };
    const propsAt = alloc<Float64Array>(400 * 56);
    const plant = (k: string, f: Float64Array) => {
      const list: Forest.Upright[] = [];
      for (let q = 0; q + 7 <= f.length; q += 7) { const [px, py, pz, shape, turn, size, beat] = f.subarray(q, q + 7); list.push({ x: px, y: py, z: pz, shape, turn, c: Math.cos(turn), s: Math.sin(turn), size, beat }); }
      const c = { list, seen: frame }; chunks.set(k, c); asked.delete(k); return c;
    };
    // Working out what stands in a square takes as long as a whole picture, so the workers do it, ahead of time. Only who cannot wait does it here.
    const asked = new Set<string>();
    planted = (k, uprights) => { if (!chunks.has(k)) plant(k, new Float64Array(uprights)); };
    const chunkOf = (i: number, j: number) => {
      const k = i + '/' + j; let c = chunks.get(k);
      if (!c) { const n = x.voltwood_props(propsAt, 2800, i * CHUNK, j * CHUNK, CHUNK); c = plant(k, new Float64Array(x.memory.buffer, propsAt, n * 7)); }
      c.seen = frame; return c;
    };
    const planes = new Float32Array(24);
    const frustum = (m: Float32Array) => { const r = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]], a = r(3); [r(0), r(1), r(2)].forEach((b, i) => { for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) planes[(i * 2 + s) * 4 + k] = a[k] + (s ? -b[k] : b[k]); }); };
    const visible = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      for (let i = 0; i < 24; i += 4) { const a = planes[i], b = planes[i + 1], c = planes[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + planes[i + 3] < 0) return false; }
      return true;
    };
    type Shown = { p: Stood; g: Form; a: number; b: number; c: number; d: number; fade: number; ghost?: number };
    type Group = { g: Form; fade: number; d: number; at: number[] };
    const list: Form[] = [], stands: Shown[] = [], groups: Group[] = [], chosen = new Set<Form>(), live = new Set<Form>();
    // `ease` lets simpler forms take over nearer while pictures come late, and with `snap` they do so at once.
    const pick = (l: number, tx: number, tz: number): boolean => {
      if (lands && !lands.side(1, tx * TILE * 2 ** l, tz * TILE * 2 ** l, TILE * 2 ** l)) return true;
      const s = TILE * 2 ** l, x0 = tx * s - cam.x, z0 = tz * s - cam.z, t = want(l, tx, tz, Math.hypot(Math.max(x0, 0, -(x0 + s)), Math.max(z0, 0, -(z0 + s))));
      if (t.state !== 2) return false;
      const d = t.d = Math.hypot(t.d, Math.max(t.lo + 25 - cam.y, 0, cam.y - t.hi));
      // On a phone the finest ground, with every blade and frond, ends sooner than the rest would ask for.
      if (l > 0 && d < s * (t.split ? 1.12 : 1.05) * Q.detail * ease * (small && l === 1 ? .76 : 1)) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([i, j]) => !lands || lands.side(1, (tx * 2 + i) * s / 2, (tz * 2 + j) * s / 2, s / 2)).map(([i, j]) => { const a = (tx * 2 + i) * s / 2 - cam.x, b = (tz * 2 + j) * s / 2 - cam.z; return want(l - 1, tx * 2 + i, tz * 2 + j, Math.hypot(Math.max(a, 0, -(a + s / 2)), Math.max(b, 0, -(b + s / 2)))); });
        if (kids.every(k => k.state === 2)) { t.split = true; for (const k of kids) pick(k.l, k.tx, k.tz); return true; }
      }
      t.split = false; chosen.add(t);
      return true;
    };
    // A form never jumps into another: over half a second the new one takes over, pixel by pixel.
    let clock = 0, then = 0, instant = location.hash === '#hold' || !!stage?.asked, ease = 1, snap = false;
    const plan = () => {
      const step = instant || snap ? 1 : Math.min(.1, Math.max(0, clock - then)) / .5; then = clock;
      for (const g of gusts) g.power *= Math.exp(-step * 1.4);
      pushes.fill(0); gusts.forEach((g, i) => pushes.set([g.x - cam.x, g.y - cam.y, g.z - cam.z, g.power], i * 4));
      frame++; list.length = stands.length = groups.length = 0; chosen.clear();
      const stand = (p: Stood) => {
        const [wide, tall, first] = REACH[p.shape], a = p.x - cam.x, b = p.y - cam.y, c = p.z - cam.z, r = wide * p.size, t = tall * p.size;
        const d = Math.hypot(Math.max(0, Math.hypot(a, c) - r * .5), Math.max(0, b, -(b + t)));
        // On a phone the last trees sink into the mist, where little of them is left to see anyway.
        const veil = small && p.shape !== 9 ? (540 - d) / 90 : 1;
        if (p.shape >= 5 && p.shape !== 9 && d > (small ? 230 : 420) || veil <= 0 || !visible(a - r, b - 2, c - r, a + r, b + t, c + r)) return;
        // Once in a form it stays there a little longer, so that small moves change nothing.
        const f = first * p.size * Q.detail * ease, stay = (l: number) => p.lod === undefined ? 1 : p.lod < l ? .94 : 1.06;
        let lod = d < f * stay(1) ? 0 : d < f * 2.6 * stay(2) ? 1 : d < f * 7 * stay(3) ? 2 : 3;
        while (lod < 3 && shapes[p.shape][lod].state !== 2) lod++;
        if (shapes[p.shape][lod].state !== 2) return;
        if (p.lod === undefined || p.seen! < frame - 20) { p.lod = lod; p.mix = 1; }
        if (p.mix! < 1) p.mix = Math.min(1, p.mix! + step);
        else if (p.lod !== lod) { p.old = p.lod; p.lod = lod; p.mix = step < 1 ? .001 : 1; }
        p.seen = frame;
        stands.push({ p, g: shapes[p.shape][p.lod], a, b, c, d, fade: p.mix! < 1 ? p.mix! : veil < 1 ? veil : 0 });
        if (p.mix! < 1) stands.push({ p, g: shapes[p.shape][p.old!], a, b, c, d, fade: p.mix! - 1, ghost: 1 });
      };
      if (stage) stage.plan(stand, chosen);
      else if (island) {
        if (island.state === 2) chosen.add(island);
        STAGE.forEach(stand);
      } else {
        const rs = TILE * 2 ** ROOT, rx = Math.floor(cam.x / rs), rz = Math.floor(cam.z / rs), R = 3;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (Math.hypot(i, j) <= R + .3 && (!lands || Math.hypot(i, j) * rs < lands.reach(1) + rs)) pick(ROOT, rx + i, rz + j);
        const ci = Math.floor(cam.x / CHUNK), cj = Math.floor(cam.z / CHUNK), C = 11;
        for (let j = -C; j <= C; j++) for (let i = -C; i <= C; i++) {
          if (i * i + j * j > C * C || lands && !lands.side(1, (ci + i) * CHUNK, (cj + j) * CHUNK, CHUNK)) continue;
          const X = (ci + i) * CHUNK - cam.x, Z = (cj + j) * CHUNK - cam.z;
          const seen = visible(X - 20, -60 - cam.y, Z - 20, X + CHUNK + 20, 75 - cam.y, Z + CHUNK + 20), close = Math.abs(i) < 3 && Math.abs(j) < 3;
          if (!seen && !close) continue;
          const k = (ci + i) + '/' + (cj + j), c = chunks.get(k);
          if (c) { c.seen = frame; if (seen) c.list.forEach(stand); }
          else if (!asked.has(k)) { asked.add(k); groves.push({ k, i: ci + i, j: cj + j, d: i * i + j * j }); }
        }
      }
      for (const t of chosen) live.add(t);
      for (const t of live) {
        t.shown = chosen.has(t) ? Math.min(1, t.shown + step) : t.shown - step;
        if (t.shown <= 0 || t.state !== 2) { live.delete(t); t.shown = 0; continue; }
        const s = t.island ? 0 : TILE * 2 ** t.l; t.X = t.tx * s + (t.dx || 0); t.Y = t.dy || 0; t.Z = t.tz * s + (t.dz || 0); t.seen = frame;
        const X = t.X - cam.x, Z = t.Z - cam.z;
        if (t.solid && (t.island || visible(X - 3, t.Y + t.lo - cam.y - 1, Z - 3, X + s + 3, t.Y + t.hi - cam.y + 1, Z + s + 3))) list.push(t);
        t.fade = t.shown >= 1 ? 0 : chosen.has(t) ? t.shown : -t.shown;
      }
      list.sort((a, b) => a.d - b.d); stands.sort((a, b) => a.d - b.d);
      const by = [new Map<Form, Group>(), new Map<Form, Group>()];
      for (const s of stands) { const m = by[s.fade ? 1 : 0]; let g = m.get(s.g); if (!g) { m.set(s.g, g = { g: s.g, fade: s.fade ? 1 : 0, d: 0, at: [] }); g.d = s.d; groups.push(g); } g.at.push(s.a, s.b, s.c, s.p.size, s.p.c, s.p.s, s.p.beat, s.fade); }
      gather();
      pump(); if (frame % 60 === 0) sweep();
    };
    // What one call after the other draws: per block of memory and kind of surface, which runs of corners and how often.
    type Run = { n: number; total: number; count: Int32Array; at: Int32Array; times: Int32Array };
    const spots = new Float32Array(40 * 1024), runs: Record<Kind, (Run | undefined)[][]> = { solid: [[], []], leaves: [[], []], water: [[]], sheets: [[]] }, sparks_ = { n: 0, first: new Int32Array(2048), count: new Int32Array(2048), times: new Int32Array(2048), total: 0 };
    let filled = 0;
    const run = (which: Kind, fade: number, t: Form, many: number) => {
      const n = t[which]; if (!n) return;
      const a = runs[which][fade], b = a[t.block.i] ??= { n: 0, total: 0, count: new Int32Array(2048), at: new Int32Array(2048), times: new Int32Array(2048) };
      b.count[b.n] = n; b.at[b.n] = t.at[which] * 4; b.times[b.n++] = many; b.total += n / 3 * many;
    };
    // Lightning in the wood: far away only its widest strokes.
    const flash = (t: Form, share: number, many: number) => { if (!t.veins || !t.line) return; const s = sparks_, n = Math.ceil(t.veins * share); s.first[s.n] = t.line[0] * ROW * 6; s.count[s.n] = n * 6; s.times[s.n++] = many; s.total += n * many; };
    const gather = () => {
      for (const k of Object.values(runs)) for (const a of k) for (const b of a) if (b) b.n = b.total = 0;
      sparks_.n = sparks_.total = 0;
      let at = 0; const put = (...v: number[]) => { spots.set(v, 8192 + at++ * 8); };
      const all: { g?: Group; t?: Form; d: number }[] = [...groups.map(g => ({ g, d: g.d })), ...list.map(t => ({ t, d: t.d }))]; all.sort((a, b) => a.d - b.d);
      for (const { g, t } of all) {
        if (at > 3900) break;
        if (t) {
          spots[t.slot * 4] = spots[t.slot * 4 + 1] = at; put(t.X - cam.x, t.Y - cam.y, t.Z - cam.z, 1, 1, 0, lands && lands.side(1, t.X, t.Z, TILE * 2 ** t.l) === 2 ? -2 : -1, t.fade);
          for (const w of ['solid', 'leaves'] as const) run(w, t.fade ? 1 : 0, t, 1);
          if (t.fade >= 0) { run('water', 0, t, 1); run('sheets', 0, t, 1); flash(t, 1, 1); }
          continue;
        }
        if (!g) continue;
        const f = g.fade, n = g.at.length / 8, s = g.g; spots[s.slot * 4 + f] = at; spots.set(g.at, 8192 + at * 8); at += n;
        for (const w of ['solid', 'leaves'] as const) run(w, f, s, n);
        // Those that are leaving for another form take their lightning along at once.
        if (!f && g.d < (small ? 170 : 260)) flash(s, [1, .45, .12, .07][s.lod], n);
      }
      filled = Math.ceil(at * 2 / 256);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, places);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 8 + filled, gl.RGBA, gl.FLOAT, spots); gl.activeTexture(gl.TEXTURE0);
    };
    const pour = (p: Program, which: Kind, fade = 0) => {
      use(p); gl.uniform1i(p.u('uPass'), fade);
      runs[which][fade].forEach((b, i) => {
        const home = blocks[i]; if (!b?.n || !home) return;
        gl.uniform1i(p.u('uBlock'), i); gl.bindVertexArray(home.va); drawn.triangles += b.total;
        if (multi) { multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, b.count, 0, gl.UNSIGNED_INT, b.at, 0, b.times, 0, b.n); drawn.calls++; }
        else for (let k = 0; k < b.n; k++) { gl.drawElementsInstanced(gl.TRIANGLES, b.count[k], gl.UNSIGNED_INT, b.at[k], b.times[k]); drawn.calls++; }
      });
    };
    // The surfaces of everything in sight, or its leaves.
    const surfaces = (sure: Program, fading: Program, which: Kind) => { pour(sure, which); if (runs[which][1].some(b => b?.n)) pour(fading, which, 1); };
    // Drops of falling water.
    const spray = (p: Program) => {
      if (!list.some(t => t.spray.n)) return;
      use(p);
      for (const t of list) { if (!t.spray.n || t.fade < 0) continue; gl.uniform3f(p.u('uOrigin'), t.X - cam.x, t.Y - cam.y, t.Z - cam.z); gl.bindVertexArray(t.spray.a!); strip(4, t.spray.n); }
    };
    const charges = () => {
      const s = sparks_; if (!s.n) return;
      use(veins); gl.uniform1i(veins.u('uPass'), 0); gl.bindVertexArray(none); drawn.particles += s.total;
      if (multi) { multi.multiDrawArraysInstancedWEBGL(gl.TRIANGLES, s.first, 0, s.count, 0, s.times, 0, s.n); drawn.calls++; }
      else for (let k = 0; k < s.n; k++) { gl.drawArraysInstanced(gl.TRIANGLES, s.first[k], s.count[k], s.times[k]); drawn.calls++; }
    };

    const shedAt = alloc<Float32Array>(64 * 32), blades = instances(gl.STREAM_DRAW), mistAt = alloc<Float32Array>(5000 * 32), fog = instances(gl.STREAM_DRAW), boltAt = alloc<Float32Array>(1200 * 32), stroke = instances(gl.STATIC_DRAW);
    // A tree nearby lets a leaf go now and then.
    const falling = () => {
      let n = 0;
      for (const s of stands) { if (n >= 64 || s.d > 75) break; if (s.p.shape < 5 && !s.ghost) n += x.voltwood_shed(shedAt + n * 32 as typeof shedAt, 8, cam.x, cam.y, cam.z, s.p.x, s.p.y, s.p.z, s.p.shape, s.p.size, s.p.beat, clock); }
      if (!n) return;
      blades.fill(shedAt, n); use(shed); gl.bindVertexArray(blades.va); gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, n); drawn.triangles += 4 * n; drawn.calls++;
    };
    let struck = -1;
    // The floor deep in the mist. Its corners are counted anew when the camera has gone on a bit.
    const FLOOR = 48 * 48 * 6, deepAt = alloc<Float32Array>(FLOOR * 12), deepFrom = alloc<Float64Array>(16), ground = gl.createVertexArray(), earth = gl.createBuffer(); let corners = 0;
    new Float64Array(x.memory.buffer, deepFrom, 2).fill(NaN); gl.bindVertexArray(ground); gl.bindBuffer(gl.ARRAY_BUFFER, earth); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    const depths = () => {
      const from = () => new Float64Array(x.memory.buffer, deepFrom, 2), [a, c] = from(), n = x.voltwood_depths(deepAt, FLOOR * 3, deepFrom, 2, cam.x, cam.z), [x0, z0] = from();
      if (x0 !== a || z0 !== c) { corners = n; gl.bindBuffer(gl.ARRAY_BUFFER, earth); gl.bufferData(gl.ARRAY_BUFFER, floats(deepAt, n * 3), gl.DYNAMIC_DRAW); }
      if (!corners) return; use(deep); gl.uniform3f(deep.u('uOrigin'), x0 - cam.x, -cam.y, z0 - cam.z); gl.bindVertexArray(ground); gl.drawArrays(gl.TRIANGLES, 0, corners); drawn.triangles += corners / 3; drawn.calls++;
    };
    const parts: Forest.World['parts'] = { solid: 1, leaves: 1, veins: 1, sky: 1, mist: 1, water: 1, sparks: 1, bloom: 1, lands: 1 };
    const look = (w: number, h: number) => { x.voltwood_view(uniAt, 96, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock); flyer?.view(uni(), w, h); lands?.see(cam, uni(), clock, Q.detail, instant || snap); };
    // What the forest's own programs read from. The guests in the picture bind their own.
    const own = () => { bind(2, grain, gl.TEXTURE_3D); bind(3, heaven.t); bind(5, null); bind(6, pages); bind(7, places); bind(8, strokes); };
    let copy: Target | null = null, grows = 0;
    const draw = (w: number, h: number) => {
      drawn.triangles = drawn.particles = drawn.calls = 0;
      size(w, h);
      // Where the camera will be later, the other biomes grow already, without painting anything.
      if (lands && flyer?.ahead?.(grows)) { look(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 0, 0); lands.solid(w, h); gl.disable(gl.SCISSOR_TEST); grows = lands.growing; }
      look(w, h);
      frustum(uni()); plan();
      lands?.prepare(w, h); own();
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE); if (parts.solid) surfaces(solid, solidFade, 'solid'); gl.disable(gl.CULL_FACE); if (parts.solid) depths();
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (parts.leaves) { surfaces(leaves, leavesFade, 'leaves'); falling(); } drawn.triangles += flyer?.solid(clock) ?? 0; if (parts.veins) { charges(); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      // The other biomes also say in `solid` what has to grow next, so while they are hidden it is called without painting anything.
      const guests = parts.lands ? lands : null;
      if (lands) { if (!guests) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 0, 0); } drawn.triangles += lands.solid(w, h); own(); gl.disable(gl.SCISSOR_TEST); }
      gl.bindVertexArray(none); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      // The skies add up, each as much as its biome is felt here.
      if (lands) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
      if (parts.sky && (!lands || lands.share(1) > 0 && !lands.wet)) { use(sky); full(); }
      if (guests) { guests.sky(); gl.disable(gl.BLEND); own(); }
      flyer?.light(clock);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.both);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST); bind(4, T.depth);
      // The mist is drawn small. Everything that needs another picture comes first, so that the large one is taken up only once.
      if (parts.mist) {
        fog.fill(mistAt, x.voltwood_mist(mistAt, 40000, cam.x, cam.y, cam.z, clock, small ? 130 : 260));
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.mist.f); gl.viewport(0, 0, T.mist.w, T.mist.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        use(mist); gl.uniform2f(mist.u('uScale'), w / T.mist.w, h / T.mist.h); if (fog.n) { gl.bindVertexArray(fog.va); strip(4, fog.n); } if (guests) { guests.smoke(w, h, T.mist, T.depth); own(); bind(4, T.depth); } gl.disable(gl.BLEND);
      }
      // Water mirrors a half-size copy of the picture so far.
      const c = T.tex[1], wet = parts.water && list.some(t => t.water);
      if (wet) { gl.bindVertexArray(none); gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.useProgram(lay.p); bind(0, T.tex[0].t); full(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h);
      if (wet) { bind(5, c.t); use(water); gl.uniform2f(water.u('uSize'), w, h); pour(water, 'water'); bind(5, null); }
      if (guests?.flows) {
        if (!copy || copy.w !== w || copy.h !== h) { if (copy) { gl.deleteTexture(copy.t); gl.deleteFramebuffer(copy.f); } gl.activeTexture(gl.TEXTURE0); copy = target(w, h); }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.tex[0].f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); guests.over(copy.t, T.depth); own(); bind(4, T.depth);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (parts.water) { pour(sheets, 'sheets'); spray(falls); }
      if (parts.mist) { use(drape); gl.uniform2f(drape.u('uScale'), w / T.mist.w, h / T.mist.h); bind(0, T.mist.t); gl.bindVertexArray(none); full(); }
      gl.blendFunc(gl.ONE, gl.ONE);
      const U = uni(); if (U[40] !== struck) { struck = U[40]; stroke.fill(boltAt, x.voltwood_bolt(boltAt, 9600, struck)); }
      if (parts.sky && U[41] > 0 && U[41] < 2) { use(bolt); gl.bindVertexArray(stroke.va); strip(4, stroke.n); }
      if (guests) { guests.glow(T.depth); own(); bind(4, T.depth); }
      flyer?.glow?.();
      if (parts.sparks) { use(motes); gl.bindVertexArray(none); strip(4, small ? 400 : 900); } gl.disable(gl.BLEND);
      if (parts.bloom) {
        gl.useProgram(down.p);
        for (let i = 1; i <= LEVELS; i++) { const a = T.tex[i - 1], b = T.tex[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(down.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(down.u('first'), i === 1 ? 1 : 0); full(); }
        gl.useProgram(up.p); gl.enable(gl.BLEND);
        for (let i = LEVELS; i > 1; i--) { const a = T.tex[i], b = T.tex[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(up.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(up.u('gain'), .7); full(); }
      }
      // Whoever flies may take the finished picture and show it in one of his own.
      const into = flyer?.into?.(w, h) ?? null; gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, w, h); gl.useProgram(grade.p); if (lands) gl.uniform4fv(grade.u('B'), lands.look); bind(0, T.tex[0].t); bind(1, T.tex[1].t);
      gl.uniform2f(grade.u('size'), w, h); gl.uniform1f(grade.u('time'), clock % 100); full(); bind(1, null); bind(4, null);
      if (into) gl.bindFramebuffer(gl.FRAMEBUFFER, null); flyer?.over?.(w, h);
    };

    // What the ears need: the nearest waterfall, wherever along its drop it comes closest, and the wind at the camera.
    const fallsAt = alloc<Float64Array>(1200 * 8); let drops: number[] = [], heardAt = [1e9, 0];
    const fall = (): Forest.Fall | null => {
      if (SHOW !== 'world') return null;
      if (Math.hypot(cam.x - heardAt[0], cam.z - heardAt[1]) > 12) {
        heardAt = [cam.x, cam.z]; const n = x.voltwood_falls(fallsAt, 1200, cam.x, cam.z, 72); drops = Array.from(new Float64Array(x.memory.buffer, fallsAt, n * 6));
      }
      const U = uni(); let best: Forest.Fall | null = null;
      for (let i = 0; i < drops.length; i += 6) {
        const [lx, ly, lz, width, drop, lands] = drops.slice(i, i + 6), a = lx - cam.x, b = Math.min(ly, Math.max(ly - drop, cam.y)) - cam.y, c = lz - cam.z, metres = Math.hypot(a, b, c);
        if (!best || metres < best.metres) best = { metres, pan: (a * U[20] + b * U[21] + c * U[22]) / Math.max(1, metres), width, drop, pool: lands > 0 };
      }
      return best;
    };
    // The same gusts as `wind` in shaders.blood; from about 0.2 in a lull to 1.3.
    const wind = () => {
      const s = cam.x * .86 + cam.z * .51, c = cam.z * .86 - cam.x * .51;
      const g = Math.max(0, (.5 + .5 * Math.sin(s * .085 - clock * 1.05 + 1.3 * Math.sin(c * .045 + clock * .21))) * (.6 + .4 * Math.sin(s * .021 - clock * .37 + c * .03)));
      return .22 + 1.05 * g * g;
    };
    // What stands around a place, from the same lists that are drawn.
    const standing = (a: number, b: number, reach: number) => { const at = (v: number) => Math.floor(v / CHUNK), all: Forest.Upright[] = []; for (let j = at(b - reach); j <= at(b + reach); j++) for (let i = at(a - reach); i <= at(a + reach); i++) all.push(...chunkOf(i, j).list);
      // Crystals grow with the ground, so the squares that are there know them.
      for (const t of tiles.values()) if (t.glass?.length && t.state === 2 && (t.l === 0 || !t.split)) {
        const s = TILE * 2 ** t.l, x0 = t.tx * s, z0 = t.tz * s; if (x0 > a + reach || x0 + s < a - reach || z0 > b + reach || z0 + s < b - reach) continue;
        for (let q = 0; q < t.glass.length; q += 4) all.push({ x: x0 + t.glass[q], y: t.glass[q + 1], z: z0 + t.glass[q + 2], shape: CLUSTER, turn: 0, c: 1, s: 0, size: t.glass[q + 3], beat: 0 });
      }
      return all; };
    await flyer?.open({ gl, near: standing, sprung: () => sprung, Q, small, push });
    stage?.open({ x, alloc, uni, errands, shapes, reach: REACH, settle, discard });
    const world: Forest.World = window.voltwood = { cam, fall, wind, Q, push, set instant(v: boolean) { instant = v; }, live, list, stands, parts, drawn, shapes, draw, set clock(v) { clock = v; }, get growing() { return errands.length + groves.length + workers.length - idle.length + (lands?.growing ?? 0); }, get grown() { return wanted ? have / wanted : 0; }, get clock() { return clock; }, tiles, stats: () => ({ ...drawn, tiles: list.length, stands: stands.length, mb: bytes / 1e6 }),
      settle: async (w, h) => { for (let i = 0; i < 20000; i++) { look(w, h); frustum(uni()); plan(); if (!errands.length && !groves.length && idle.length === workers.length && i > 12 && !lands?.growing) return i; if (lands) draw(w, h); await new Promise(r => setTimeout(r, 5)); } return undefined; },
      shot(w, h) { canvas.width = w; canvas.height = h; draw(w, h); return canvas.toDataURL('image/png'); } };
    if (location.hash === '#hold' || stage?.asked) { note.remove(); world.ready = true; return; }

    // Resolution gives way when pictures come late, and only if that helps: a phone that saves power holds a steady 30
    // pictures a second, which fewer pixels cannot change. A screen shows a picture that is a hair too late a whole turn
    // later, and a phone that then has twice the time settles into being slow. So a small step down shows nothing: first
    // a short, deep cut brings the full rate back, then the resolution returns to just below where it broke.
    const DEEP = .55, OFTEN = 18.4;
    let ema = 0, time = 0, slow = 0, calm = 0, patience = 8000, idleUntil = 0, vain = 0, quick = false;
    let cut: { from: number; since: number; sum: number; n: number; was: number; ease: number; both: boolean } | null = null, rose: { from: number; at: number } | null = null;
    const judge = (gap: number) => {
      if (gap > 250) { ema = slow = calm = 0; return; }
      time += gap; ema = ema ? ema + (gap - ema) * .08 : gap; if (ema < OFTEN) quick = true;
      if (cut) {
        // The first pictures after a change are spent on the change itself.
        if (time - cut.since > 600) { cut.sum += gap; cut.n++; }
        if (time - cut.since < 1000) return;
        const now = cut.sum / Math.max(1, cut.n), { from, was, both, ease: old } = cut, helped = now < OFTEN + 1.5; slow = calm = 0; ema = now;
        // Fewer pixels were not enough: for a moment also fewer triangles.
        if (!helped && !both) { cut = { from, was, ease: old, both: true, since: time, sum: 0, n: 0 }; ease = old * .55; snap = true; return; }
        cut = null; snap = false; ease = both ? Math.max(.6, old * .85) : old;
        if (helped) { Q.scale = Math.max(DEEP, from * .88); vain = 0; idleUntil = time + 600; mark('back at the full rate'); }
        else if (now < was * .85) { idleUntil = time + 6000; mark('faster, stays low'); }
        else { Q.scale = from; ease = old; vain++; idleUntil = time + (quick ? 3000 : 30000) * Math.min(quick ? 40 : 4, 2 ** vain); mark('no help, held from outside'); }
        return;
      }
      if (time < idleUntil) return;
      slow = ema > OFTEN ? slow + gap : Math.max(0, slow - 2 * gap); calm = ema < 17.4 ? calm + gap : 0;
      if (slow > 500) {
        // Going up was too much: back to where it held, and wait longer before the next try.
        if (rose && time - rose.at < 4000) patience = Math.min(120000, patience * 2);
        cut = { from: rose && time - rose.at < 4000 ? Math.min(1, rose.from / .88) : Q.scale, since: time, sum: 0, n: 0, was: ema, ease, both: false }; rose = null;
        Q.scale = Math.min(Q.scale, DEEP); mark('too slow');
      } else if (ease < 1 && calm > patience) { ease = Math.min(1, ease / .85); calm = 0; }
      else if (Q.scale < 1 && calm > patience) { rose = { from: Q.scale, at: time }; Q.scale = Math.min(1, Q.scale / .88); calm = 0; }
    };

    // The last ten minutes, a line for each second, for finding out what went on when it was slow. It never leaves the device: #log in the address shows it.
    const diary: string[] = []; let busy = 0, probe: WebGLSync | null = null, came = 0;
    const mark = (what: string) => { diary.push('- ' + what); };
    const keepDiary = () => { try { localStorage.setItem('voltwood.log', diary.slice(-600).join('\n')); } catch {} };
    // How long the graphics chip takes for one picture, seen from here, once a second.
    const watch = () => {
      if (probe) return; const from = performance.now(); probe = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      const ask = () => { if (!probe) return; const done = gl.getSyncParameter(probe, gl.SYNC_STATUS) === gl.SIGNALED, spent = performance.now() - from; if (!done && spent < 200) { setTimeout(ask, 1); return; } gl.deleteSync(probe); probe = null; busy = spent; };
      setTimeout(ask, 1);
    };

    // With #costs in the address the page draws the same picture again and again, leaving out one thing at a time.
    const costs = async () => {
      const r = Math.min(small ? 2 : 3, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r), px = new Uint8Array(4), lines: string[] = [];
      canvas.width = w; canvas.height = h; note.textContent = 'Measuring, about 20 seconds'; note.style.opacity = '1';
      while (errands.length || groves.length || idle.length < workers.length || frame < 20) { draw(w, h); await new Promise(r => setTimeout(r, 30)); }
      const time = async (a: number, b: number) => {
        let best = 1e9;
        for (let k = 0; k < 4; k++) { const t = performance.now(); for (let i = 0; i < 6; i++) { clock += .016; draw(a, b); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); best = Math.min(best, (performance.now() - t) / 6); await new Promise(requestAnimationFrame); }
        return best;
      };
      await time(w, h); const all = await time(w, h); lines.push(`everything ${all.toFixed(1)} ms at ${w} x ${h}`);
      for (const k of Object.keys(parts) as (keyof typeof parts)[]) { parts[k] = 0; lines.push(`${k.padEnd(10)} ${(all - await time(w, h)).toFixed(1)} ms`); parts[k] = 1; readout.textContent = lines.join('\n'); }
      canvas.width = w >> 1; canvas.height = h >> 1; lines.push(`half size  ${(await time(w >> 1, h >> 1)).toFixed(1)} ms`); readout.textContent = lines.join('\n');
      note.textContent = 'Done. A screenshot of the numbers is all I need.';
    };
    if (location.hash === '#costs') { costs(); return; }
    let last = 0, second = 0, worst = 0, count = 0, gaps: number[] = [], work = 0, renewed = 0;
    // Thunder follows its flash as late as its distance asks for; a tree close by crackles when its lightning passes.
    let rolled = -1, near = false;
    const hear = () => {
      if (!window.Sound || !shown) return;
      // Each biome is heard as much as it is felt, see biomes/lands.ts.
      const own = lands ? lands.share(VOLTWOOD) : 1;
      const U = uni(), side = (a: number, b: number, c: number) => a * U[20] + b * U[21] + c * U[22];
      if (U[40] !== rolled && U[41] >= 0 && own > .1) {
        rolled = U[40];
        const metres = U[42], pan = side(U[16], U[17], U[18]);
        setTimeout(() => window.Sound.play('forest.thunder', { metres, pan, strength: .7 * own }), metres / 343 * 1000);
      }
      const s = stands.find(s => s.d < 12 && !s.ghost && s.p.shape < 9), pulse = s ? (((.08 - clock * .21 + s.p.beat) % 1) + 1) % 1 < .12 : false;
      if (s && pulse && !near) window.Sound.play('forest.vein', { metres: s.d, pan: side(s.a, s.b, s.c) / Math.max(1, Math.hypot(s.a, s.b, s.c)) });
      near = pulse;
      // Sounds that never stop: they only change with where you are.
      const f = fall();
      window.Sound.keep?.('forest.fall', f && { metres: f.metres, pan: f.pan, strength: Math.min(1, .5 + f.width / 3) * own });
      window.Sound.keep?.('forest.wind', { strength: wind() / 1.3 * own });
      window.Sound.felt?.(own);
      if (lands) for (const l of LANDS) { const s = lands.share(l.biome); if (l.sound) window.Sound.keep?.(l.sound, s > .01 ? { strength: s } : null); if (l.near) window.Sound.keep?.(l.near, lands.hear(l.biome)); }
    };
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      const gap = last ? now - last : 16, dt = Math.min(.1, gap / 1000), start = performance.now(); last = now; if (!cam.still) clock += dt; cam.step(dt, clock);
      const r = Math.min(small ? 1.76 : 3, devicePixelRatio || 1) * Q.scale, w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (!shown) {
        if (errands.length || groves.length || idle.length < workers.length || frame < 20) note.textContent = `Growing Voltwood ${wanted ? Math.floor(100 * have / wanted) : 0}%`;
        else { shown = true; window.Sound?.scene('forest'); flyer?.ready(); note.textContent = ''; }
      }
      draw(w, h); hear(); work += performance.now() - start; gaps.push(gap); if (shown) judge(gap);
      count++; worst = Math.max(worst, gap);
      if (now - second > 1000) {
        if (shown && second) {
          if (diary.length > 1200) diary.splice(0, 600);
          diary.push(`${new Date().toTimeString().slice(0, 8)} ${String(Math.round(1000 * count / (now - second))).padStart(3)} fps ${worst.toFixed(0).padStart(4)} ms ${busy.toFixed(0).padStart(3)} ms ${Math.round(Q.scale * 100)}% ${Math.round(drawn.triangles / 1000)}k ${drawn.calls} ${errands.length} ${have - came} ${cam.x.toFixed(0)},${cam.z.toFixed(0)}`);
          watch(); if (diary.length % 15 === 0) keepDiary();
        }
        second = now; worst = count = 0; came = have;
      }
      if (now - renewed > 500) {
        const sum = gaps.reduce((a, b) => a + b, 0), n = gaps.length;
        readout.textContent = [`${(1000 * n / sum).toFixed(0)} fps`, `frame      ${(sum / n).toFixed(1)} ms, longest ${Math.max(...gaps).toFixed(1)} ms`, `cpu work   ${(work / n).toFixed(2)} ms`,
          `triangles  ${drawn.triangles.toLocaleString('en')}`, `particles  ${drawn.particles.toLocaleString('en')}`, `draw calls ${drawn.calls}`,
          `resolution ${w} x ${h} (${Math.round(r / (devicePixelRatio || 1) * 100)}%)`, `place      ${cam.x.toFixed(0)}, ${cam.y.toFixed(0)}, ${cam.z.toFixed(0)}`, `memory     ${(bytes / 1048576).toFixed(1)} MB graphics`].join('\n');
        if (flyer) readout.textContent += '\n' + flyer.lines().join('\n');
        gaps = []; work = 0; renewed = now;
      }
    };
    let shown = false;
    document.addEventListener('visibilitychange', () => {
      last = second = 0; gaps = []; work = 0; ema = slow = calm = 0; idleUntil = time + 2000; if (cut) { Q.scale = cut.from; ease = cut.ease; snap = false; cut = null; }
      mark(document.hidden ? 'away' : 'here again'); if (document.hidden) keepDiary();
    });
    addEventListener('pagehide', keepDiary);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
    requestAnimationFrame(tick);
  } catch (e) { console.error(e); fail('Voltwood could not be drawn: ' + (e as Error).message); }
})();
