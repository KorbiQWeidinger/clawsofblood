// Draws Echospire with WebGL2. The shapes, the camera's numbers, the spray and the shaders come from the Blood module; workers
// carve, so that moving never waits. A page calls `Echospire({ canvas, base, mark })` and then `draw(w, h)` for each picture.
{
  const CORNER = 28, TILE = 32, ROOT = 4, CHUNK = 64, CRYSTALS = 11, FOOT = 100, FLOATER = 21, LIGHT = 25, SHAPES = 26;
  const ROWS = 72, SLOTS = 2048, DOTS = 1 << 18, EDGES = DOTS * 3;
  // How far a shape reaches sideways and up at size 1, and the distance at which its first simpler form takes over.
  const REACH = [...Array(6).fill([10, 36, 40]), ...Array(2).fill([8, 11, 24]), ...Array(3).fill([4, 4, 13]), ...Array(4).fill([5, 6.5, 17]), ...Array(3).fill([8, 10, 24]), ...Array(2).fill([4, 4.5, 15]), [6, 4, 20], [12, 4, 55], [17, 4, 75], [22, 4, 95], [27, 4, 115], [1, 60, 90]];
  type Kind = 'solid' | 'leaves' | 'clear';
  const KINDS: Kind[] = ['solid', 'leaves', 'clear'];

  // Runs in every worker. Each has the module and its memory for itself.
  const carver = () => {
    let x: any, out = 0, index = 0, counts = 0, list = 0; const V = 420000, I = 1300000;
    onmessage = async e => {
      const d = e.data;
      if (d.module) {
        x = (await WebAssembly.instantiate(d.module as WebAssembly.Module, {})).exports; x.__wasm_call_ctors?.();
        const a = (n: number) => x.blood_alloc(n, 16) >>> 0; out = a(V * 28); index = a(I * 4); counts = a(24); list = a(600 * 56);
        postMessage({ idle: 1 }); return;
      }
      if (d.grove) { const n = x.echospire_props(list, 4200, ...d.ask), all = x.memory.buffer.slice(list, list + n * 56); postMessage({ grove: d.grove, all }); return; }
      const ok = x['echospire_' + d.door](out, V * 7, index, I, counts, 6, ...d.ask), b = x.memory.buffer, n = [...new Uint32Array(b, counts, 4)], [lo, hi] = new Float32Array(b, counts + 16, 2);
      if (!ok) { postMessage({ k: d.k }); return; }
      const corners = b.slice(out, out + n[0] * 28), edges = b.slice(index, index + (n[1] + n[2] + n[3]) * 4);
      postMessage({ k: d.k, n, lo, hi, corners, edges }, { transfer: [corners, edges] });
    };
  };

  window.Echospire = async o => {
    const host = o.host, HERE = 5, gl = host?.gl ?? o.canvas.getContext('webgl2', { antialias: false, alpha: !!o.clear, powerPreference: 'high-performance' });
    if (!gl) throw Error('It needs WebGL 2, which this browser does not offer.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('It needs floating point render targets, which this device does not offer.');
    const file = `${o.base}echospire.wasm?${o.mark}`, module = await (host ? host.load(file) : fetch(file).then(async r => WebAssembly.compile(await r.arrayBuffer())));
    const x = (await WebAssembly.instantiate(module, {})).exports as unknown as EchospireModule; x.__wasm_call_ctors?.();
    const alloc = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;

    // Shaders

    const textAt = alloc<Uint8Array>(65536);
    const source = (id: number) => { const n = x.echospire_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    // All are handed over at once and only then asked for, so that the browser can translate them side by side.
    const program = (v: number, f: number) => {
      const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, id]) => { const s = gl.createShader(t)!; gl.shaderSource(s, source(id)); gl.compileShader(s); gl.attachShader(p, s); return s; });
      gl.linkProgram(p); const at: Record<string, WebGLUniformLocation | null> = {};
      return { p, parts, u: (n: string) => n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n)) };
    };
    type Program = ReturnType<typeof program>;
    const P = { heaven: program(0, 1), sky: program(0, 2), solid: program(3, 4), solidFade: program(3, 5), leaves: program(3, 6), leavesFade: program(3, 7), clear: program(8, 9), clearFade: program(8, 10), shade: program(20, 21), shadeLeaves: program(20, 22), plates: program(0, 23), spray: program(11, 12), drape: program(0, 13), motes: program(14, 15), down: program(0, 16), up: program(0, 17), grade: program(0, o.clear ? 19 : 18) };
    // A picture that is already being drawn must not wait for them.
    const parallel = host && gl.getExtension('KHR_parallel_shader_compile');
    if (parallel) while (!Object.values(P).every(p => gl.getProgramParameter(p.p, parallel.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
    for (const [name, p] of Object.entries(P)) {
      if (!gl.getProgramParameter(p.p, gl.LINK_STATUS)) throw Error(`shader ${name}: ${p.parts.map(s => gl.getShaderInfoLog(s)).join('')}${gl.getProgramInfoLog(p.p)}`);
      gl.useProgram(p.p); for (const [n, i] of [['tex', 0], ['glow', 1], ['uGrain', 2], ['uSky', 3], ['uDepth', 4], ['uStands', 5], ['uPlates', 6], ['uShadow', 7]] as const) { const u = p.u(n); if (u) gl.uniform1i(u, i); }
    }

    // Pictures

    type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
    const bind = (unit: number, tex: WebGLTexture | null, kind: number = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.activeTexture(gl.TEXTURE0); };
    const sampled = (kind: number, near: number, far: number) => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(kind, k, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, near); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, far); };
    const target = (w: number, h: number, kind: number = gl.R11F_G11F_B10F, levels = 1): Target => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h); sampled(gl.TEXTURE_2D, gl.LINEAR, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };
    const cam: Echo.Camera = { x: 0, y: 4, z: 0, yaw: 0, pitch: 0 };
    const none = gl.createVertexArray(), full = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); drawn.calls++; };
    const drawn: Echo.World['drawn'] = { triangles: 0, shadow: 0, puffs: 0, calls: 0, bytes: 0 };
    const uniAt = alloc<Float32Array>(144), uni = () => new Float32Array(x.memory.buffer, uniAt, 36), use = (p: Program) => { gl.useProgram(p.p); const u = p.u('U'); if (u) gl.uniform4fv(u, uni()); const b = host && p.u('B'); if (b) gl.uniform4fv(b, host.look); };

    const grainAt = alloc<Uint8Array>(64 ** 3 * 4); x.echospire_grain(grainAt, 64 ** 3 * 4);
    const grain = gl.createTexture(); bind(0, grain, gl.TEXTURE_3D);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.memory.buffer, grainAt, 64 ** 3 * 4)); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); bind(0, null, gl.TEXTURE_3D); bind(2, grain, gl.TEXTURE_3D);
    x.blood_free(grainAt, 64 ** 3 * 4);
    x.echospire_view(uniAt, 36, 0, 0, 0, 0, 0, 16, 9, 0, 0);
    const heaven = target(2048, 1024, gl.RGBA16F, 7); gl.viewport(0, 0, 2048, 1024); use(P.heaven); full();
    gl.bindTexture(gl.TEXTURE_2D, heaven.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const plates = target(1024, 1024, gl.RGBA8, 11); gl.viewport(0, 0, 1024, 1024); use(P.plates); full(); gl.bindTexture(gl.TEXTURE_2D, plates.t); gl.generateMipmap(gl.TEXTURE_2D);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
    { const more = gl.getExtension('EXT_texture_filter_anisotropic'); if (more) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 6); }

    // The picture the sun has of the land close by. The land stands still, so it is only drawn anew after some way.
    const shade = { size: o.plan ? 1 : small ? 1280 : 2048, reach: small ? 58 : 78, x: 1e9, y: 0, z: 0, frame: -99, key: 0, on: false, t: gl.createTexture(), f: gl.createFramebuffer() };
    gl.bindTexture(gl.TEXTURE_2D, shade.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shade.size, shade.size); sampled(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shade.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade.t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    const shadeAt = alloc<Float32Array>(64), sees = new Float32Array(16), shaded = (p: Program) => { gl.uniformMatrix4fv(p.u('uShade'), false, sees); gl.uniform4f(p.u('uShadeAt'), shade.x - cam.x, shade.y - cam.y, shade.z - cam.z, shade.on ? 1 : 0); };

    const LEVELS = small ? 5 : 6;
    type Picture = { w: number; h: number; tex: Target[]; spray: Target; depth: WebGLTexture; both: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; ms: WebGLFramebuffer };
    // The picture being drawn, and those of other sizes whose turn comes again.
    let T: Picture; const sizes: Picture[] = [];
    const size = (w: number, h: number) => {
      const at = sizes.findIndex(p => p.w === w && p.h === h); if (at >= 0) { T = sizes[at]; return; }
      if (sizes.length >= (o.clear ? 3 : 1)) { const p = sizes.shift()!; [...p.tex, p.spray].forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteTexture(p.depth); gl.deleteFramebuffer(p.both); gl.deleteRenderbuffer(p.c); gl.deleteRenderbuffer(p.d); gl.deleteFramebuffer(p.ms); }
      gl.activeTexture(gl.TEXTURE0); const tex = [target(w, h)]; for (let i = 1; i <= LEVELS; i++) tex.push(target(Math.max(1, w >> i), Math.max(1, h >> i)));
      const k = small ? 4 : 3, spray = target(Math.ceil(w / k), Math.ceil(h / k), gl.RGBA16F);
      const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h); sampled(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST);
      const both = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, both); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[0].t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES)[0] || 0), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      for (const [r, kind, at] of [[c, gl.R11F_G11F_B10F, gl.COLOR_ATTACHMENT0], [d, gl.DEPTH_COMPONENT32F, gl.DEPTH_ATTACHMENT]] as const) { gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); }
      sizes.push(T = { w, h, tex, spray, depth, both, c, d, ms });
    };

    // Carved pieces share a few large blocks of graphics memory, so that one call draws many of them. Each corner carries the
    // number of its piece, its slot, and a table tells the shaders where that stands; see FIND in shaders.blood.

    // A value handed over `flat` comes from the last corner of a triangle in WebGL, but from the first on Apple's chips, where
    // the browser would rewrite every list of corners. So the first corner decides, and corners are handed over turned by one.
    const early = gl.getExtension('WEBGL_provoking_vertex'); early?.provokingVertexWEBGL(early.FIRST_VERTEX_CONVENTION_WEBGL);
    const multi = gl.getExtension('WEBGL_multi_draw');
    const places = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, places); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 256, ROWS); sampled(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST);
    // Room of a fixed length, handed out from the first gap that is wide enough.
    const shelf = (length: number) => {
      const gaps: [at: number, n: number][] = [[0, length]];
      return {
        take(n: number) { const g = gaps.find(g => g[1] >= n); if (!g) return -1; const at = g[0]; g[0] += n; g[1] -= n; if (!g[1]) gaps.splice(gaps.indexOf(g), 1); return at; },
        give(at: number, n: number) { let i = gaps.findIndex(g => g[0] > at); if (i < 0) i = gaps.length; gaps.splice(i, 0, [at, n]); for (const j of [i, i - 1]) if (gaps[j] && gaps[j + 1] && gaps[j][0] + gaps[j][1] === gaps[j + 1][0]) { gaps[j][1] += gaps[j + 1][1]; gaps.splice(j + 1, 1); } },
        get empty() { return gaps.length === 1 && gaps[0][1] === length; },
      };
    };
    type Block = { i: number; va: WebGLVertexArrayObject; corners: WebGLBuffer; list: WebGLBuffer; dots: ReturnType<typeof shelf>; edges: ReturnType<typeof shelf> };
    type Form = Echo.Form & Record<Kind, number> & { at: Record<Kind, number>; block: Block; dots: [at: number, n: number]; edges: [at: number, n: number]; slot: number; box: number[] };
    const blocks: (Block | null)[] = [], slots = Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i);
    const block = (): Block => {
      let i = blocks.findIndex(b => !b); if (i < 0) i = blocks.length;
      const va = gl.createVertexArray(), corners = gl.createBuffer(), list = gl.createBuffer(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, DOTS * CORNER, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, EDGES * 4, gl.STATIC_DRAW);
      for (const [i, n, t, off] of [[0, 3, gl.FLOAT, 0], [1, 4, gl.UNSIGNED_BYTE, 12], [2, 3, gl.BYTE, 16], [4, 4, gl.UNSIGNED_BYTE, 20], [5, 2, gl.BYTE, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, t !== gl.FLOAT, CORNER, off); }
      gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, CORNER, 19); gl.enableVertexAttribArray(6); gl.vertexAttribIPointer(6, 1, gl.UNSIGNED_SHORT, CORNER, 26);
      gl.bindVertexArray(null); return blocks[i] = { i, va, corners, list, dots: shelf(DOTS), edges: shelf(EDGES) };
    };
    const settle = (t: Form, m: { n: number[]; lo: number; hi: number; corners: ArrayBuffer; edges: ArrayBuffer }) => {
      const [dots, solid, leaves, clear] = m.n, edges = solid + leaves + clear; if (dots > DOTS || edges > EDGES || !slots.length) { t.state = 3; console.error('too large', t.k); return; }
      let home!: Block, at = -1, from = -1;
      for (let i = 0; !home; i++) { const b = blocks[i] ?? (i >= blocks.length ? block() : null); if (!b) continue; at = b.dots.take(dots); if (at < 0) continue; from = b.edges.take(edges); if (from < 0) { b.dots.give(at, dots); continue; } home = b; }
      const slot = slots.pop()!, marks = new Uint16Array(m.corners), v = new Float32Array(m.corners), idx = new Uint32Array(m.edges); let far = 0;
      // A bridge reaches out of the square it belongs to.
      const box = [0, 0, 0, 0];
      for (let i = 0; i < dots; i++) { marks[i * 14 + 13] = slot; for (const q of [0, 1]) { const e = v[i * 7 + q * 2]; if (e < box[q]) box[q] = e; if (e > box[q + 2]) box[q + 2] = e; } far = Math.max(far, v[i * 7] ** 2 + v[i * 7 + 2] ** 2); }
      for (let i = 0; i < edges; i += 3) { const a = idx[i] + at, b = idx[i + 1] + at, c = idx[i + 2] + at; if (early) { idx[i] = c; idx[i + 1] = a; idx[i + 2] = b; } else { idx[i] = a; idx[i + 1] = b; idx[i + 2] = c; } }
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, home.corners); gl.bufferSubData(gl.ARRAY_BUFFER, at * CORNER, m.corners); gl.bindVertexArray(home.va); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, from * 4, idx); gl.bindVertexArray(null);
      drawn.bytes += m.corners.byteLength + m.edges.byteLength;
      Object.assign(t, { block: home, box, dots: [at, dots], edges: [from, edges], slot, solid, leaves, clear, at: { solid: from, leaves: from + solid, clear: from + solid + leaves }, lo: m.lo, hi: m.hi, far: Math.sqrt(far), triangles: edges / 3, state: 2 } satisfies Partial<Form>);
    };

    // Carving

    const errands: Form[] = [], forms = new Map<string, Form>(), idle: Worker[] = [], groves: { k: string; ask: number[]; d: number }[] = []; let wanted = 0, have = 0;
    const chunks = new Map<string, { list: Echo.Standing[]; seen: number }>(), asked = new Set<string>();
    const order = (k: string, door: Form['door'], ask: number[], rank: number): Form => { const f = { k, door, ask, rank, state: 0, d: 0, shown: 0, seen: frame, lo: 0, hi: 0, far: 0, triangles: 0 } as unknown as Form; forms.set(k, f); errands.push(f); wanted++; return f; };
    const drop = (form: Echo.Form) => {
      const f = form as Form, at = errands.indexOf(f); if (at >= 0) { errands.splice(at, 1); wanted--; }
      if (f.state === 2) { const b = f.block; b.dots.give(...f.dots); b.edges.give(...f.edges); slots.push(f.slot); drawn.bytes -= f.dots[1] * CORNER + f.edges[1] * 4; if (b.dots.empty && blocks.filter(Boolean).length > 1) { gl.deleteVertexArray(b.va); gl.deleteBuffer(b.corners); gl.deleteBuffer(b.list); blocks[b.i] = null; } }
      f.state = 3; forms.delete(f.k); live.delete(f);
    };
    const hands: Worker[] = [], hire = Math.max(1, Math.min(small || o.clear ? 3 : 6, (navigator.hardwareConcurrency || 4) - 1)), url = URL.createObjectURL(new Blob([`(${carver})()`], { type: 'text/javascript' }));
    for (let i = 0; i < hire; i++) {
      const w = new Worker(url); hands.push(w); w.onerror = e => console.error('worker', e.message); w.postMessage({ module });
      w.onmessage = ({ data: d }) => {
        idle.push(w);
        if (d.grove) {
          const f = new Float64Array(d.all), list: Echo.Standing[] = []; asked.delete(d.grove);
          for (let q = 0; q + 7 <= f.length; q += 7) { const [x, y, z, shape, turn, size, beat] = f.subarray(q, q + 7); list.push({ x, y, z, shape, c: Math.cos(turn), s: Math.sin(turn), size, beat }); }
          chunks.set(d.grove, { list, seen: frame });
        } else if (d.k) { have++; const t = forms.get(d.k); if (t?.state === 1) { if (d.n) settle(t, d); else { t.state = 3; console.error('too large', d.k); } } }
      };
    }
    const pump = () => {
      if (groves.length) groves.sort((a, b) => a.d - b.d);
      // Every other worker keeps to the ground, so that neither waits for the other.
      while (idle.length && groves.length && (idle.length > hire / 2 || !errands.length)) { const g = groves.shift()!; idle.pop()!.postMessage({ grove: g.k, ask: g.ask }); }
      if (!idle.length || !errands.length) return; errands.sort((a, b) => a.rank - b.rank);
      while (idle.length && errands.length) {
        const t = errands.shift()!; if (t.door === 'tile' && frame - t.seen > 30) { forms.delete(t.k); wanted--; continue; }
        t.state = 1; idle.pop()!.postMessage({ k: t.k, door: t.door, ask: t.ask });
      }
    };

    // What is in sight

    const Q = { scale: 1, detail: small ? .62 : 1 }, KEEP = small ? 90e6 : 260e6;
    let frame = 0, clock = 0, instant = false, passed = 0;
    const shapes: Echo.Form[][] = [], live = new Set<Form>(), chosen = new Set<Form>(), planes = new Float32Array(24);
    if (!o.plan) for (let i = 0; i < SHAPES; i++) shapes.push([0, 1, 2, 3].map(lod => order(`shape/${i}/${lod}`, 'shape', [i, lod], (lod === 3 ? -3e6 : lod ? -1e6 : -1e4) - i)));
    const frustum = (m: Float32Array) => { const r = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]], a = r(3); [r(0), r(1), r(2)].forEach((b, i) => { for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) planes[(i * 2 + s) * 4 + k] = a[k] + (s ? -b[k] : b[k]); }); };
    const visible = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      for (let i = 0; i < 24; i += 4) { const a = planes[i], b = planes[i + 1], c = planes[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + planes[i + 3] < 0) return false; }
      return true;
    };
    const side = (l: number, tx: number, tz: number) => { const s = TILE * 2 ** l; return host ? host.side(HERE, tx * s, tz * s, s) : 1; };
    // Beyond this there is only haze.
    let FAR = 1090;
    const tile = (l: number, tx: number, tz: number) => {
      const k = `${l}/${tx}/${tz}`, t = forms.get(k) ?? order(k, 'tile', [tx, tz, l], 0), s = TILE * 2 ** l, a = tx * s - cam.x, b = tz * s - cam.z;
      t.seen = frame; t.d = Math.hypot(Math.max(a, 0, -(a + s)), Math.max(b, 0, -(b + s)), Math.max(0, cam.y - 46)); t.rank = -l * 1e4 + t.d; return t;
    };
    const pick = (l: number, tx: number, tz: number) => {
      if (!side(l, tx, tz)) return;
      const t = tile(l, tx, tz), s = TILE * 2 ** l; if (t.state !== 2) return;
      if (l > 0 && t.d < s * (l < 3 ? .74 : .92) * Q.detail) {
        const kids = [0, 1, 2, 3].filter(i => side(l - 1, tx * 2 + (i & 1), tz * 2 + (i >> 1))).map(i => tile(l - 1, tx * 2 + (i & 1), tz * 2 + (i >> 1)));
        if (kids.every(k => k.state === 2)) { [0, 1, 2, 3].forEach(i => pick(l - 1, tx * 2 + (i & 1), tz * 2 + (i >> 1))); return; }
      }
      if (t.d < FAR) chosen.add(t);
    };
    type Shown = { p: Echo.Standing; g: Form; a: number; b: number; c: number; d: number; fade: number };
    type Ground = { t: Form; X: number; Z: number; d: number; fade: number };
    const stands: Shown[] = [], list: Ground[] = [], falls: { a: number; b: number; c: number; size: number; beat: number; d: number }[] = [];
    const stand = (p: Echo.Standing) => {
      const a = p.x - cam.x, b = p.y - cam.y, c = p.z - cam.z, d = Math.hypot(a, b, c);
      if (p.shape >= FOOT) { if (d < 260) falls.push({ a, b, c, size: p.size, beat: p.beat, d }); return; }
      const [wide, tall, first] = o.plan ? [(shapes[p.shape][0] as Form).far + .5, shapes[p.shape].find(f => f.state === 2)?.hi ?? 1, REACH[p.shape]?.[2] ?? 1e9] : REACH[p.shape], r = wide * p.size, long = !o.plan && p.shape === LIGHT ? p.beat : tall * p.size + 1;
      const end = o.plan ? 1e9 : Math.min(FAR - 30, p.shape >= FLOATER ? 1060 : Math.min(1000, tall * 80) * (.35 + .65 * Q.detail)); if (d > end || !visible(a - r, b - 48, c - r, a + r, b + long, c + r)) return;
      const set = shapes[p.shape] as Form[]; let lod = 0; const near = first * (p.shape === LIGHT ? 1 : p.size) * Q.detail;
      if (!instant || o.plan) { const slack = p.lod === undefined ? 1 : 1.08; for (const f of [1, 3, 8]) if (d > near * f * (p.lod !== undefined && p.lod > lod ? 1 / slack : slack)) lod++; } else for (const f of [1, 3, 8]) if (d > near * f) lod++;
      while (lod < 3 && set[lod].state !== 2) lod++; while (lod > 0 && set[lod].state !== 2) lod--; if (set[lod].state !== 2) return;
      if (p.lod === undefined || p.seen! < frame - 20 || instant || set[p.lod].state !== 2) { p.lod = lod; p.mix = 1; }
      if (p.mix! < 1) p.mix = Math.min(1, p.mix! + passed / .3); else if (p.lod !== lod) { p.old = p.lod; p.lod = lod; p.mix = .001; }
      p.seen = frame; const rim = d > end * .9 ? Math.max(.01, (end - d) / (end * .1)) : 0, fading = p.mix! < 1;
      stands.push({ p, g: set[p.lod], a, b, c, d, fade: fading ? p.mix! : rim });
      if (fading && set[p.old!].state === 2) stands.push({ p, g: set[p.old!], a, b, c, d, fade: p.mix! - 1 });
    };
    const land = () => {
      const rs = TILE * 2 ** ROOT, rx = Math.floor(cam.x / rs), rz = Math.floor(cam.z / rs), R = 2;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (!host || Math.hypot(Math.max((rx + i) * rs - cam.x, 0, cam.x - (rx + i + 1) * rs), Math.max((rz + j) * rs - cam.z, 0, cam.z - (rz + j + 1) * rs)) < FAR) pick(ROOT, rx + i, rz + j);
      const ci = Math.floor(cam.x / CHUNK), cj = Math.floor(cam.z / CHUNK), C = Math.min(small ? 11 : 14, Math.ceil(FAR / CHUNK));
      for (let j = -C; j <= C; j++) for (let i = -C; i <= C; i++) {
        if (i * i + j * j > C * C || host && !host.side(HERE, (ci + i) * CHUNK, (cj + j) * CHUNK, CHUNK)) continue; const X = (ci + i) * CHUNK - cam.x, Z = (cj + j) * CHUNK - cam.z, seen = visible(X - 10, -4 - cam.y, Z - 10, X + CHUNK + 10, 130 - cam.y, Z + CHUNK + 10); if (!seen && Math.max(Math.abs(i), Math.abs(j)) > 2) continue;
        // Nothing stands before the ground below it is there.
        const k = `${ci + i}/${cj + j}`, c = chunks.get(k);
        if (c) { c.seen = frame; if (seen && forms.get(`${ROOT}/${Math.floor((ci + i) * CHUNK / rs)}/${Math.floor((cj + j) * CHUNK / rs)}`)?.state === 2) c.list.forEach(stand); } else if (!asked.has(k)) { asked.add(k); groves.push({ k, ask: [(ci + i) * CHUNK, (cj + j) * CHUNK, CHUNK], d: i * i + j * j }); }
      }
    };
    const plan = () => {
      frame++; chosen.clear(); list.length = stands.length = falls.length = 0; const step = instant ? 1 : passed / .35;
      if (o.plan) o.plan(stand); else land();
      for (const t of chosen) live.add(t);
      for (const t of live) {
        const on = chosen.has(t); t.shown = on ? Math.min(1, t.shown + step) : t.shown - step; if (t.shown <= 0) { live.delete(t); t.shown = 0; continue; }
        const [tx, tz, l] = t.ask, s = TILE * 2 ** l, X = tx * s - cam.x, Z = tz * s - cam.z; t.seen = frame;
        if (visible(X + t.box[0], t.lo - cam.y - 1, Z + t.box[1], X + t.box[2], t.hi - cam.y + 1, Z + t.box[3])) list.push({ t, X, Z, d: t.d, fade: t.shown >= 1 ? 0 : on ? t.shown : -t.shown });
      }
      pump();
      if (frame % 60) return;
      if (chunks.size > 1600) for (const [k, c] of chunks) if (frame - c.seen > 600) chunks.delete(k);
      if (drawn.bytes > KEEP) for (const t of [...forms.values()].filter(t => t.door === 'tile' && t.state === 2 && frame - t.seen > 120 && !live.has(t)).sort((a, b) => a.seen - b.seen)) { drop(t); if (drawn.bytes < KEEP * .8) break; }
    };

    // What one call after the other draws: for each block of memory and kind of surface, which runs of corners and how often.
    type Run = { n: number; total: number; count: Int32Array; at: Int32Array; times: Int32Array };
    const spots = new Float32Array(ROWS * 1024), runs = Object.fromEntries(KINDS.map(k => [k, [[], []]])) as unknown as Record<Kind, (Run | undefined)[][]>;
    const gather = (list: Ground[], stands: Shown[], low: number, bare = false) => {
      for (const k of KINDS) for (const a of runs[k]) for (const b of a) if (b) b.n = b.total = 0;
      const groups = new Map<string, { g: Form; fade: number; d: number; of: Shown[] }>(); let at = 0;
      for (const s of stands) { const f = s.fade ? 1 : 0, k = f + s.g.k; let g = groups.get(k); if (!g) groups.set(k, g = { g: s.g, fade: f, d: 1e9, of: [] }); g.of.push(s); g.d = Math.min(g.d, s.d); }
      const run = (t: Form, fade: number, many: number) => { for (const k of KINDS) { const n = t[k]; if (!n || bare && t.door === 'tile' && k !== 'solid') continue; const b = runs[k][fade][t.block.i] ??= { n: 0, total: 0, count: new Int32Array(SLOTS), at: new Int32Array(SLOTS), times: new Int32Array(SLOTS) }; b.count[b.n] = n; b.at[b.n] = t.at[k] * 4; b.times[b.n++] = many; b.total += n / 3 * many; } };
      const put = (a: number, b: number, c: number, size: number, cs: number, sn: number, beat: number, fade: number) => { spots.set([a, b, c, size, cs, sn, beat, fade], SLOTS * 4 + at++ * 8); };
      // Near ones first: what they hide then costs nothing.
      for (const e of [...list.map(t => ({ t, g: undefined, d: t.d })), ...[...groups.values()].map(g => ({ t: undefined, g, d: g.d }))].sort((a, b) => a.d - b.d)) {
        if (at + (e.g?.of.length ?? 1) > (ROWS - 8) * 128) break;
        if (e.t) { const { t, X, Z, fade } = e.t; spots[t.slot * 4] = spots[t.slot * 4 + 1] = at; put(X, low, Z, 1, 1, 0, t.door === 'tile' && side(t.ask[2], t.ask[0], t.ask[1]) === 2 ? -2 : -1, fade); run(t, fade ? 1 : 0, 1); }
        else { const { g, fade, of } = e.g!; spots[g.slot * 4 + fade] = at; for (const s of of) put(s.a, s.b, s.c, s.p.size, s.p.c, s.p.s, s.p.beat, s.fade); run(g, fade, of.length); }
      }
      bind(5, places); gl.activeTexture(gl.TEXTURE5); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 8 + Math.ceil(at / 128), gl.RGBA, gl.FLOAT, spots); gl.activeTexture(gl.TEXTURE0);
    };
    const pour = (which: Kind, sure: Program, fading: Program) => [sure, fading].forEach((p, pass) => {
      if (!runs[which][pass].some(b => b?.n)) return; use(p); gl.uniform1i(p.u('uPass'), pass); shaded(p);
      runs[which][pass].forEach((b, i) => {
        const home = blocks[i]; if (!b?.n || !home) return; gl.bindVertexArray(home.va); drawn.triangles += b.total;
        if (multi) { multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, b.count, 0, gl.UNSIGNED_INT, b.at, 0, b.times, 0, b.n); drawn.calls++; }
        else for (let k = 0; k < b.n; k++) { gl.drawElementsInstanced(gl.TRIANGLES, b.count[k], gl.UNSIGNED_INT, b.at[k], b.times[k]); drawn.calls++; }
      });
    });

    // What throws a shadow close by: the land and all that stands on it, whether it is in sight or not.
    const shadow = () => {
      if (o.plan || !parts.shadow || host && !host.look[100]) { shade.on = false; shade.x = 1e9; return; }
      const R = shade.reach, x0 = cam.x + Math.sin(cam.yaw) * R * .5, z0 = cam.z - Math.cos(cam.yaw) * R * .5, near = R + 62;
      const lands: Ground[] = []; let key = 0;
      for (const t of chosen) { const [tx, tz, l] = t.ask, s = TILE * 2 ** l, X = tx * s, Z = tz * s; if (X > x0 + near || Z > z0 + near || X + s < x0 - near || Z + s < z0 - near) continue; lands.push({ t, X, Z, d: 0, fade: 0 }); key = (key * 31 + t.slot + 1) % 1e9; }
      const c0 = Math.floor((x0 - near) / CHUNK), c1 = Math.floor((x0 + near) / CHUNK), k0 = Math.floor((z0 - near) / CHUNK), k1 = Math.floor((z0 + near) / CHUNK);
      // What has only just been carved throws its shadow too.
      for (let j = k0; j <= k1; j++) for (let i = c0; i <= c1; i++) if (chunks.has(`${i}/${j}`)) key++; for (const s of shapes) for (const f of s) if ((f as Form).state === 2) key++;
      const far = Math.hypot(x0 - shade.x, z0 - shade.z) > R * .16; if (!instant && !(far && frame - shade.frame > 5) && !(key !== shade.key && frame - shade.frame > 40)) return;
      Object.assign(shade, { x: x0, y: Math.min(cam.y, x.echospire_floor(x0, 60, z0)), z: z0, frame, key, on: true });
      const things: Shown[] = [];
      for (let j = k0; j <= k1; j++) for (let i = c0; i <= c1; i++) for (const p of chunks.get(`${i}/${j}`)?.list ?? []) { if (p.shape >= LIGHT) continue; const g = (shapes[p.shape] as Form[]).slice(small ? 2 : 1).find(f => f.state === 2); if (g) things.push({ p, g, a: p.x - x0, b: p.y - shade.y, c: p.z - z0, d: 0, fade: 0 }); }
      x.echospire_shade(shadeAt, 16, x0, shade.y, z0, R, shade.size); sees.set(new Float32Array(x.memory.buffer, shadeAt, 16));
      gather(lands.map(l => ({ ...l, X: l.X - x0, Z: l.Z - z0 })), things, -shade.y, small);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shade.f); gl.viewport(0, 0, shade.size, shade.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
      bind(7, null); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 4); const had = drawn.triangles; pour('solid', P.shade, P.shade); pour('leaves', P.shadeLeaves, P.shadeLeaves); gl.disable(gl.POLYGON_OFFSET_FILL); drawn.shadow = drawn.triangles - had; drawn.triangles = had;
    };

    const FALLS = 60, PUFFS = 720, fallsAt = alloc<Float32Array>(FALLS * 20), puffsAt = alloc<Float32Array>(PUFFS * 32), puffs = gl.createBuffer(), veil = gl.createVertexArray();
    gl.bindVertexArray(veil); gl.bindBuffer(gl.ARRAY_BUFFER, puffs); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    // The puffs of this picture; how many.
    const puff = () => {
      const near = falls.sort((a, b) => a.d - b.d).slice(0, small ? 24 : FALLS); if (!near.length) return 0;
      new Float32Array(x.memory.buffer, fallsAt, FALLS * 5).set(near.flatMap(f => [f.a, f.b, f.c, f.size, f.beat]));
      const n = x.echospire_spray(puffsAt, PUFFS * 8, fallsAt, FALLS * 5, near.length, clock); if (!n) return 0;
      gl.bindBuffer(gl.ARRAY_BUFFER, puffs); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer, puffsAt, n * 8), gl.STREAM_DRAW); return n;
    };
    const veils = (n: number, a: number, b: number) => { use(P.spray); gl.uniform2f(P.spray.u('uScale'), a, b); gl.bindVertexArray(veil); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); drawn.puffs = n; drawn.calls++; };
    const spray = (w: number, h: number) => {
      const n = puff(); if (!n) return false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.spray.f); gl.viewport(0, 0, T.spray.w, T.spray.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      veils(n, w / T.spray.w, h / T.spray.h); gl.disable(gl.BLEND); return true;
    };

    const parts: Echo.World['parts'] = { solid: true, leaves: true, clear: true, sky: !o.clear, shadow: true, spray: true, motes: !o.clear, bloom: true };
    const look = (w: number, h: number) => { x.echospire_view(uniAt, 36, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock, o.alone ? 1 : 0); if (host) { const U = uni(), V = host.lens(); U.set(V.subarray(0, 16)); U.set(V.subarray(20, 32), 16); FAR = Math.min(1090, host.reach(HERE)); } frustum(uni()); };
    // Solid things, near ones first, then leaves.
    const solid = () => {
      gl.enable(gl.CULL_FACE); if (parts.solid) pour('solid', P.solid, P.solidFade); gl.disable(gl.CULL_FACE);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (parts.leaves) pour('leaves', P.leaves, P.leavesFade); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    };
    // What one sees through, after the sky: water, falls and beams.
    const over = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (parts.clear) pour('clear', P.clear, P.clearFade); gl.disable(gl.BLEND); };
    const motes = () => { use(P.motes); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, small ? 60 : 120); drawn.calls++; };
    let before = 0;
    // What is in this picture, and the sun's own picture of it.
    const prepare = (w: number, h: number) => {
      const now = performance.now(); passed = Math.min(.1, (now - before) / 1000); before = now; drawn.triangles = drawn.puffs = drawn.calls = drawn.shadow = 0;
      look(w, h); plan(); shadow(); gather(list, stands, -cam.y);
    };
    const own = () => { bind(2, grain, gl.TEXTURE_3D); bind(3, heaven.t); bind(5, places); bind(6, plates.t); bind(7, shade.t); };
    const draw = (w: number, h: number) => {
      size(w, h); prepare(w, h); own();
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      solid(); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); if (parts.sky) { use(P.sky); full(); } over(); gl.depthMask(true);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.both); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST); bind(4, T.depth); const sprayed = parts.spray && spray(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND);
      if (sprayed) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(P.drape); gl.uniform2f(P.drape.u('uScale'), w / T.spray.w, h / T.spray.h); bind(0, T.spray.t); full(); }
      gl.blendFunc(gl.ONE, gl.ONE); if (parts.motes) motes();
      gl.disable(gl.BLEND);
      if (parts.bloom) {
        gl.useProgram(P.down.p); for (let i = 1; i <= LEVELS; i++) { const a = T.tex[i - 1], b = T.tex[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(P.down.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(P.down.u('first'), i === 1 ? 1 : 0); full(); }
        gl.useProgram(P.up.p); gl.enable(gl.BLEND); for (let i = LEVELS; i > 1; i--) { const a = T.tex[i], b = T.tex[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(P.up.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(P.up.u('gain'), .7); full(); } gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); use(P.grade); bind(0, T.tex[0].t); bind(1, T.tex[1].t); gl.uniform2f(P.grade.u('size'), w, h); full(); bind(1, null); bind(4, null);
    };

    const world: Echo.World = {
      x, cam, small, Q, parts, drawn, shapes, reach: REACH, alloc, order, drop, uni, draw, ready: false,
      get clock() { return clock; }, set clock(v) { clock = v; },
      get growing() { return errands.length + groves.length + hire - idle.length; }, get grown() { return wanted ? Math.min(1, have / wanted) : 0; },
      async settle(w, h) { instant = true; for (let i = 0; i < 40000; i++) { look(w, h); plan(); if (!world.growing && i > 12) break; await new Promise(r => setTimeout(r, 5)); } },
      closest(what) {
        let best = 80, pan = 0; const ci = Math.floor(cam.x / CHUNK), cj = Math.floor(cam.z / CHUNK);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const p of chunks.get(`${ci + i}/${cj + j}`)?.list ?? []) {
          if (what === 'spring' ? p.shape < FOOT : p.shape < CRYSTALS || p.shape >= CRYSTALS + 4) continue;
          const a = p.x - cam.x, c = p.z - cam.z, d = Math.hypot(a, p.y - cam.y, c); if (d < best) { best = d; pan = (a * Math.cos(cam.yaw) + c * Math.sin(cam.yaw)) / Math.max(1, d); }
        }
        return best < 80 ? { metres: best, pan } : null;
      },
      async shot(w, h) { await world.settle(w, h); o.canvas.width = w; o.canvas.height = h; draw(w, h); const url = o.canvas.toDataURL('image/png'); instant = false; return url; },
    };
    if (host) world.guest = {
      cam, Q, get clock() { return clock; }, set clock(v) { clock = v; }, get instant() { return instant; }, set instant(v) { instant = v; }, get growing() { return world.growing; },
      prepare,
      solid() { own(); solid(); return drawn.triangles; },
      sky() { bind(2, grain, gl.TEXTURE_3D); bind(3, heaven.t); use(P.sky); full(); },
      clear() { own(); over(); },
      smoke(w, h, to, depth) { const n = puff(); if (n) { bind(4, depth); bind(2, grain, gl.TEXTURE_3D); veils(n, w / to.w, h / to.h); } },
      glow() { motes(); },
      hear() { return world.closest('crystals'); },
      stop() {
        hands.forEach(w => w.terminate()); for (const b of blocks) if (b) { gl.deleteVertexArray(b.va); gl.deleteBuffer(b.corners); gl.deleteBuffer(b.list); }
        for (const p of Object.values(P)) gl.deleteProgram(p.p); for (const t of [grain, heaven.t, plates.t, places, shade.t]) gl.deleteTexture(t);
        for (const f of [heaven.f, plates.f, shade.f]) gl.deleteFramebuffer(f); gl.deleteBuffer(puffs); gl.deleteVertexArray(veil);
      },
    };
    return world;
  };
}
