// Draws Rimefall with WebGL 2: carries what the Blood module makes to the graphics card. Used by the page of the endless fjord
// (world.ts), the page of one asset (parts/assets.ts) and the live tiles of the index (parts/tiles.ts). Whoever calls
// `Rimefall` says where the files are; nothing on the page is known here.

declare namespace Rime {
  interface Camera { x: number; y: number; z: number; yaw: number; pitch: number }
  /** Something standing somewhere. `shape` is ten thousand times the number of its asset, plus the number of its version. */
  interface Stand { shape: number; x: number; y: number; z: number; c: number; s: number; size: number; tint: number; lod?: number; old?: number; mix?: number }
  /** A shape or a square of ground, ordered from a worker and then kept by the graphics card. */
  interface Form {
    key: string; ask: number[];
    /** 0 is ordered, 1 is being made, 2 is ready, 3 could not be made. */
    state: number; rank: number; seen: number;
    va?: WebGLVertexArrayObject; buffers?: WebGLBuffer[]; solid: number; ice: number; lo: number; hi: number; reach: number; /** From where to where it goes: x and z, x and z. */ box: number[]; bytes: number;
    x: number; z: number; d: number; shown: number; split?: boolean;
  }
  /** What is in a picture. Without `only` it is the endless world around the camera. */
  interface Scene {
    /** Things standing alone, without land and sea. */
    only?: Stand[];
    /** Everything around is left out: x, z and radius of the circle that stays. */
    cut?: [number, number, number];
    /** Behind everything it is see-through. */
    clear?: boolean;
    /** How much finer than usual the ground is. */
    fine?: number;
    /** The best form to use, 0 to 2. */
    from?: number;
  }
  interface World {
    module: RimefallModule; cam: Camera; clock: number; Q: { scale: number; detail: number };
    drawn: { triangles: number; calls: number };
    /** How many pieces are still being made, and how much of what was wanted is there, 0 to 1. */
    readonly growing: number; readonly grown: number;
    /** The last picture had no hole in it, though some of it may still have been coarse. */
    readonly whole: boolean;
    /** Things take their form at once instead of fading into it. */
    instant: boolean;
    alloc<A>(bytes: number): At<A>;
    form(shape: number, lod: number): Form;
    /** What `look` in sky.blood says about the last picture. */
    uni(): Float32Array;
    draw(w: number, h: number, scene?: Scene): void;
    /** Waits until everything in the picture is there. */
    settle(w: number, h: number, scene?: Scene): Promise<void>;
    shot(w: number, h: number, scene?: Scene): string;
    /** For a picture of the one world, see biomes/lands.ts. */
    guest?: Lands.Guest & { stop(): void };
  }
}

const Rimefall = async (canvas: HTMLCanvasElement, base: string, mark: string, clear = false, host?: Lands.Host): Promise<Rime.World> => {
  type Form = Rime.Form;
  const gl = host?.gl ?? canvas.getContext('webgl2', { antialias: false, alpha: clear, premultipliedAlpha: true, powerPreference: 'high-performance' })!;
  if (!gl) throw Error('WebGL 2 is needed, which this browser does not offer');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw Error('floating point render targets are needed, which this device does not offer');
  // See docs/worlds.md, Traps: without it every flat value costs dearly on Apple's chips.
  const early = gl.getExtension('WEBGL_provoking_vertex'); early?.provokingVertexWEBGL(early.FIRST_VERTEX_CONVENTION_WEBGL);
  const file = `${base}rimefall.wasm?${mark}`, got = async () => { const reply = await fetch(file); if (!reply.ok) throw Error(`rimefall.wasm: ${reply.status}`); return WebAssembly.compile(await reply.arrayBuffer()); };
  const compiled = await (host ? host.load(file) : got()), x = (await WebAssembly.instantiate(compiled, {})).exports as unknown as RimefallModule;
  x.__wasm_call_ctors?.();
  const alloc = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
  const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;
  const CORNER = 24, TILE = 24, TOP = 4, HERE = 4;
  let FAR = 850;
  // Things are asked for in squares: large ones as far as one can see, small ones only nearby.
  const LAYERS = [{ wide: 192, far: 850, large: 1 }, { wide: 48, far: 170, large: 0 }];

  // Everything is made off the main thread, so that moving never waits for it.
  const source = `let x, out, index, counts, stands; const V = 62000, I = 400000;
    onmessage = async e => { const d = e.data;
      if (d.module) { x = (await WebAssembly.instantiate(d.module, {})).exports; x.__wasm_call_ctors?.(); const a = n => x.blood_alloc(n, 16) >>> 0; out = a(V * 24); index = a(I * 4); counts = a(24); stands = a(3000 * 56); postMessage({ ready: 1 }); return; }
      if (d.chunk) { const n = x.rimefall_stands(stands, 21000, ...d.ask), list = x.memory.buffer.slice(stands, stands + n * 56), m = d.ask[3] ? x.rimefall_feet(stands, 400, ...d.ask.slice(0, 3)) : 0, feet = x.memory.buffer.slice(stands, stands + m * 32); postMessage({ chunk: d.chunk, list, feet }, [list, feet]); return; }
      const ok = d.ask.length === 3 ? x.rimefall_square(out, V * 6, index, I, counts, 5, ...d.ask) : x.rimefall_shape(out, V * 6, index, I, counts, 5, ...d.ask);
      if (!ok) { postMessage({ key: d.key, failed: 1 }); return; }
      const b = x.memory.buffer, n = [...new Uint32Array(b, counts, 3)], f = [...new Float32Array(b, counts + 12, 2)], dots = b.slice(out, out + n[0] * 24), list = b.slice(index, index + (n[1] + n[2]) * 4);
      postMessage({ key: d.key, n, lo: f[0], hi: f[1], dots, list }, [dots, list]); };`;
  type Made = { key: string; failed?: number; n: number[]; lo: number; hi: number; dots: ArrayBuffer; list: ArrayBuffer };
  const forms = new Map<string, Form>(), errands: Form[] = [], chunks = new Map<string, { list: Rime.Stand[] | null; feet: number[][]; seen: number }>(), groves: { k: string; ask: number[]; d: number }[] = [];
  const idle: Worker[] = [], workers: Worker[] = [], url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  let awake = 0, wanted = 0, have = 0, bytes = 0, frame = 0;
  for (let i = Math.max(1, Math.min(small ? 3 : 5, (navigator.hardwareConcurrency || 4) - 1)); i > 0; i--) {
    const w = new Worker(url); workers.push(w);
    w.onerror = e => console.error('worker', e.message);
    w.onmessage = e => { idle.push(w); if (e.data.ready && ++awake === workers.length) URL.revokeObjectURL(url); if (e.data.chunk) plant(e.data.chunk, new Float64Array(e.data.list), new Float64Array(e.data.feet)); else if (!e.data.ready) settleForm(e.data); };
    w.postMessage({ module: compiled });
  }

  const textAt = alloc<Uint8Array>(65536);
  const text = (id: number) => { const n = x.rimefall_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
  const program = (v: number, f: number) => {
    const p = gl.createProgram(), made: WebGLShader[] = [];
    for (const [kind, id] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(kind)!; let code = text(id); if (small) code = code.replace('#define STEPS 15', '#define STEPS 10').replace('#define LAYERS 26', '#define LAYERS 18');
      gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s); made.push(s);
    }
    gl.linkProgram(p);
    const at: Record<string, WebGLUniformLocation | null> = {}, u = (n: string) => at[n] !== undefined ? at[n] : (at[n] = gl.getUniformLocation(p, n));
    return { p, u, check() {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(`program ${v}, ${f}: ${made.map(s => gl.getShaderInfoLog(s)).join('')}${gl.getProgramInfoLog(p)}`);
      gl.useProgram(p); ['uGrain', 'uSky', 'uScene', 'uDepth', 'uGlow', 'uLights'].forEach((n, i) => { const l = u(n); if (l) gl.uniform1i(l, i); });
    } };
  };
  type Program = ReturnType<typeof program>;
  const solid = program(0, 1), solidFade = program(0, 2), paintSky = program(3, 4), skyward = program(3, 5), sea = program(6, 7), glaze = program(8, 9), mist = program(10, 11), copy = program(3, 12), grade = program(3, 13), paintLights = program(3, 14), flakes = program(15, 16);
  // They are translated side by side. A picture that is already being drawn must not wait for them.
  const every = [solid, solidFade, paintSky, skyward, sea, glaze, mist, copy, grade, paintLights, flakes], parallel = host && gl.getExtension('KHR_parallel_shader_compile');
  if (parallel) while (!every.every(p => gl.getProgramParameter(p.p, parallel.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30));
  every.forEach(p => p.check());
  const bind = (unit: number, t: WebGLTexture | null, kind: number = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); };
  const none = gl.createVertexArray(), drawn = { triangles: 0, calls: 0 };
  const full = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); drawn.calls++; };

  const grain = gl.createTexture(), GRAIN = 32, grainAt = alloc<Uint8Array>(GRAIN ** 3 * 4); x.rimefall_grain(grainAt, GRAIN ** 3 * 4);
  bind(0, grain, gl.TEXTURE_3D); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, GRAIN, GRAIN, GRAIN, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.memory.buffer, grainAt, GRAIN ** 3 * 4));
  gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); x.blood_free(grainAt, GRAIN ** 3 * 4);

  type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
  const target = (w: number, h: number, kind: number, levels = 1): Target => {
    const t = gl.createTexture(); bind(6, t); gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };

  const uniAt = alloc<Float32Array>(160), uni = () => new Float32Array(x.memory.buffer, uniAt, 40);
  let cut = [0, 0, 0, 0];
  const use = (p: Program) => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), uni()); const c = p.u('uCut'); if (c) gl.uniform4fv(c, cut); const b = host && p.u('B'); if (b) gl.uniform4fv(b, host.look); };

  // The sky is painted once. It is also what ice and water mirror, so blurred copies of it are kept.
  const heaven = target(1024, 512, gl.RGBA16F, 8); bind(1, heaven.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  x.rimefall_view(uniAt, 40, 0, 0, 0, 0, 0, 1024, 512, 0);
  bind(1, null); bind(5, null); gl.bindFramebuffer(gl.FRAMEBUFFER, heaven.f); gl.viewport(0, 0, 1024, 512); use(paintSky); full(); bind(1, heaven.t); gl.generateMipmap(gl.TEXTURE_2D);
  // The northern lights move, slowly: they are painted anew every third picture.
  const WIDE = small ? 512 : 1024, curtains = target(WIDE, 256, gl.RGBA16F, 7); bind(5, curtains.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  const paint = () => { bind(5, null); gl.bindFramebuffer(gl.FRAMEBUFFER, curtains.f); gl.viewport(0, 0, WIDE, 256); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); use(paintLights); full(); bind(5, curtains.t); gl.generateMipmap(gl.TEXTURE_2D); };

  type Picture = { w: number; h: number; color: Target; scene: Target; depth: WebGLTexture; both: WebGLFramebuffer; ms: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; glow: Target };
  let T: Picture; const sizes: Picture[] = [];
  const size = (w: number, h: number) => {
    if (T && T.w === w && T.h === h) return;
    const known = sizes.find(p => p.w === w && p.h === h); if (known) { T = known; return; }
    if (sizes.length >= (clear ? 3 : 1)) { const p = sizes.shift()!; for (const t of [p.color, p.scene, p.glow]) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } gl.deleteTexture(p.depth); gl.deleteFramebuffer(p.both); gl.deleteFramebuffer(p.ms); gl.deleteRenderbuffer(p.c); gl.deleteRenderbuffer(p.d); }
    // Where the picture is see-through it needs to say so.
    const kind = clear ? gl.RGBA16F : gl.R11F_G11F_B10F, color = target(w, h, kind), scene = target(w, h, kind), gw = Math.max(16, w >> 2), gh = Math.max(16, h >> 2), glow = target(gw, gh, gl.RGBA16F, 5);
    const depth = gl.createTexture(); bind(6, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const both = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, both); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, kind, gl.SAMPLES)[0] || 0), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    sizes.push(T = { w, h, color, scene, depth, both, ms, c, d, glow });
  };

  // Pieces

  const order = (key: string, ask: number[], rank: number): Form => {
    let f = forms.get(key);
    if (!f) { forms.set(key, f = { key, ask, state: 0, rank, seen: frame, solid: 0, ice: 0, lo: 0, hi: 0, reach: 1, box: [0, 0, 0, 0], bytes: 0, x: 0, z: 0, d: 0, shown: 0 }); errands.push(f); wanted++; }
    f.seen = frame; return f;
  };
  const spots = gl.createBuffer();
  /** Says how a corner lies in the buffer that is bound. */
  const corners = () => {
    const attr = (i: number, n: number, kind: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, kind, norm, CORNER, off); };
    attr(0, 3, gl.FLOAT, false, 0); attr(1, 3, gl.BYTE, true, 12); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_BYTE, CORNER, 15); attr(3, 4, gl.UNSIGNED_BYTE, true, 16); attr(4, 4, gl.UNSIGNED_BYTE, true, 20);
  };
  const settleForm = (m: Made) => {
    const f = forms.get(m.key); have++; if (!f) return;
    if (m.failed) { f.state = 3; console.error('too large', m.key); return; }
    const va = gl.createVertexArray(), dots = gl.createBuffer(), list = gl.createBuffer(); gl.bindVertexArray(va);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots); gl.bufferData(gl.ARRAY_BUFFER, m.dots, gl.STATIC_DRAW);
    corners();
    // The first corner decides on flat values, see above.
    const idx = new Uint32Array(m.list); if (early) for (let i = 0; i < idx.length; i += 3) { const c = idx[i + 2]; idx[i + 2] = idx[i + 1]; idx[i + 1] = idx[i]; idx[i] = c; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    if (f.ask.length === 2) for (const i of [5, 6]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    const v = new Float32Array(m.dots); let far = 0; const box = [0, 0, 0, 0];
    for (let i = 0; i < v.length; i += 6) { const a = v[i], c = v[i + 2]; far = Math.max(far, a * a + c * c); box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], c); box[2] = Math.max(box[2], a); box[3] = Math.max(box[3], c); }
    f.bytes = m.dots.byteLength + m.list.byteLength / 2; bytes += f.bytes;
    Object.assign(f, { state: 2, va, buffers: [dots, list], solid: m.n[1], ice: m.n[2], lo: m.lo, hi: m.hi, reach: Math.sqrt(far), box });
  };
  const discard = (f: Form) => { if (f.va) { gl.deleteVertexArray(f.va); f.buffers!.forEach(b => gl.deleteBuffer(b)); bytes -= f.bytes; } forms.delete(f.key); wanted--; have--; };
  const plant = (k: string, v: Float64Array, w: Float64Array) => {
    const feet: number[][] = []; for (let i = 0; i + 4 <= w.length; i += 4) feet.push([...w.subarray(i, i + 4)]);
    const list: Rime.Stand[] = []; for (let i = 0; i + 7 <= v.length; i += 7) list.push({ shape: v[i], x: v[i + 1], y: v[i + 2], z: v[i + 3], c: Math.cos(v[i + 4]), s: Math.sin(v[i + 4]), size: v[i + 5], tint: v[i + 6] });
    chunks.set(k, { list, feet, seen: frame });
  };
  const pump = () => {
    if (idle.length && groves.length) groves.sort((a, b) => a.d - b.d);
    while (idle.length && groves.length) { const g = groves.shift()!; idle.pop()!.postMessage({ chunk: g.k, ask: g.ask }); }
    if (!idle.length || !errands.length) return;
    errands.sort((a, b) => a.rank - b.rank);
    while (idle.length && errands.length) {
      const f = errands.shift()!; if (frame - f.seen > 40) { forms.delete(f.key); wanted--; continue; }
      f.state = 1; idle.pop()!.postMessage({ key: f.key, ask: f.ask });
    }
  };
  const sweep = () => {
    if (chunks.size > 900) for (const [k, c] of chunks) if (frame - c.seen > 400) chunks.delete(k);
    if (bytes > (small ? 70e6 : 200e6)) for (const f of [...forms.values()].filter(f => f.state === 2 && frame - f.seen > 90).sort((a, b) => a.seen - b.seen)) { discard(f); if (bytes < (small ? 55e6 : 160e6)) break; }
  };

  // What is in the picture

  const cam: Rime.Camera = { x: 0, y: 2, z: 0, yaw: 0, pitch: 0 }, Q = { scale: 1, detail: small ? .62 : 1 }, planes = new Float32Array(20);
  const frustum = (m: Float32Array) => { for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { const a = m[k * 4 + (i >> 1)], b = m[k * 4 + 3]; planes[i * 4 + k] = i === 4 ? b : i & 1 ? b - a : b + a; } };
  const visible = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    for (let i = 0; i < 20; i += 4) { const a = planes[i], b = planes[i + 1], c = planes[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + planes[i + 3] < 0) return false; }
    return true;
  };
  let clock = 0, then = 0, instant = clear, whole = false, begun = false, fine = 1;
  const chosen = new Set<Form>(), live = new Set<Form>(), ground: { f: Form; fade: number }[] = [];
  type Group = { f: Form; fade: boolean; at: number[]; d: number };
  const groups: Group[] = [], feet: number[][] = [];
  const side = (l: number, tx: number, tz: number) => { const s = TILE * 2 ** l; return host ? host.side(HERE, tx * s, tz * s, s) : 1; };
  const square = (l: number, tx: number, tz: number) => {
    const s = TILE * 2 ** l, a = tx * s - cam.x, b = tz * s - cam.z, d = Math.hypot(Math.max(a, 0, -(a + s)), Math.max(b, 0, -(b + s)), Math.max(0, cam.y - 40));
    const f = order(`${l}/${tx}/${tz}`, [tx, tz, l], 0); f.rank = (l === TOP ? -1e7 : -l * 1e4) + d; f.d = d; f.x = tx * s; f.z = tz * s; return f;
  };
  const pick = (l: number, tx: number, tz: number) => {
    if (!side(l, tx, tz)) return;
    const f = square(l, tx, tz), s = TILE * 2 ** l; if (f.state !== 2) { whole = false; return; }
    if (l > 0 && f.d < s * (f.split ? 1.15 : 1.05) * Q.detail * fine) {
      const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([i, j]) => side(l - 1, tx * 2 + i, tz * 2 + j)).map(([i, j]) => square(l - 1, tx * 2 + i, tz * 2 + j));
      if (kids.every(k => k.state === 2)) { f.split = true; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => pick(l - 1, tx * 2 + i, tz * 2 + j)); return; }
    }
    f.split = false; chosen.add(f);
  };
  const stand = (p: Rime.Stand, step: number, from: number, by: Map<string, Group>) => {
    const a = p.x - cam.x, b = p.y - cam.y, c = p.z - cam.z, d = Math.hypot(a, b, c), known = forms.get(`s/${p.shape}/2`), r = (known?.state === 2 ? Math.max(known.reach, known.hi) : 2) * p.size;
    // How near it has to be for each form follows from how large it is. The smallest things end first.
    const ends = Math.min(FAR, 26 + r * 74) * (Q.detail * .5 + .5); if (d > ends && !clear) return;
    const want = Math.max(from, d < (4 + r * 3.2) * Q.detail ? 0 : d < (14 + r * 11) * Q.detail ? 1 : 2);
    const get = (lod: number) => order(`s/${p.shape}/${lod}`, [p.shape, lod], (lod === 2 ? -9e5 : -5e4) + d);
    let lod = want; while (lod < 2 && get(lod).state !== 2) lod++; if (get(lod).state !== 2) return;
    if (known?.state === 2 && !visible(a - r * 1.1, b + known.lo * p.size - 1, c - r * 1.1, a + r * 1.1, b + known.hi * p.size + 1, c + r * 1.1)) { p.lod = lod; p.mix = 1; return; }
    if (p.lod === undefined) { p.lod = lod; p.mix = 1; }
    if (p.mix! < 1) p.mix = Math.min(1, p.mix! + step); else if (p.lod !== lod) { p.old = p.lod; p.lod = lod; p.mix = step < 1 ? .001 : 1; }
    const veil = clear ? 1 : Math.min(1, (ends - d) / (ends * .12));
    const put = (n: number, fade: number) => { const f = get(n); if (f.state !== 2) return; const k = f.key + (fade < 1 ? '~' : ''); let g = by.get(k); if (!g) { by.set(k, g = { f, fade: fade < 1, at: [], d }); groups.push(g); } g.d = Math.min(g.d, d); g.at.push(a, b, c, p.size, p.c, p.s, p.tint, fade); };
    if (p.mix! < 1) { put(p.lod, p.mix!); put(p.old!, -p.mix!); } else put(p.lod, veil);
  };
  const plan = (scene: Rime.Scene) => {
    const step = instant ? 1 : Math.min(.1, Math.max(0, clock - then)) / .5; then = clock; frame++;
    chosen.clear(); ground.length = groups.length = feet.length = 0; whole = true; fine = scene.fine ?? 1; const by = new Map<string, Group>();
    if (scene.only) scene.only.forEach(p => stand(p, 1, scene.from ?? 0, by));
    else {
      const s = TILE * 2 ** TOP, R = scene.cut ? 0 : 2, [mx, mz] = scene.cut ?? [cam.x, cam.z], rx = Math.floor(mx / s), rz = Math.floor(mz / s), near = scene.cut?.[2];
      const inside = (x0: number, z0: number, w: number, far: number) => Math.hypot(Math.max(x0 - mx, 0, mx - x0 - w), Math.max(z0 - mz, 0, mz - z0 - w)) < far;
      for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) if (inside((rx + i) * s, (rz + j) * s, s, near ?? FAR)) pick(TOP, rx + i, rz + j);
      for (const { wide, far, large } of LAYERS) {
        const reach = near ?? Math.min(FAR, far) * (Q.detail * .3 + .7), C = Math.ceil(reach / wide), ci = Math.floor(mx / wide), cj = Math.floor(mz / wide);
        for (let j = -C; j <= C; j++) for (let i = -C; i <= C; i++) {
          const X = (ci + i) * wide, Z = (cj + j) * wide, d = i * i + j * j; if (!inside(X, Z, wide, reach) || host && !host.side(HERE, X, Z, wide)) continue;
          if (d > 2 && !visible(X - cam.x - 26, -20 - cam.y, Z - cam.z - 26, X - cam.x + wide + 26, 95 - cam.y, Z - cam.z + wide + 26)) continue;
          const k = `${wide}/${ci + i}/${cj + j}`, c = chunks.get(k); if (!c) { chunks.set(k, { list: null, feet: [], seen: frame }); groves.push({ k, ask: [X, Z, wide, large], d: d * wide }); whole = false; continue; }
          c.seen = frame; if (!c.list) whole = false; else { feet.push(...c.feet); for (const p of c.list) if (!near || Math.hypot(p.x - mx, p.z - mz) < near - 1) stand(p, step, scene.from ?? 0, by); }
        }
      }
      for (const f of chosen) live.add(f);
      for (const f of live) {
        f.shown = chosen.has(f) ? Math.min(1, f.shown + step) : f.shown - step; if (f.shown <= 0 || f.state !== 2) { live.delete(f); f.shown = 0; continue; }
        const X = f.x - cam.x, Z = f.z - cam.z; f.seen = frame;
        // Plates of ice reach beyond the square they belong to, so what counts is how far it really goes.
        if (visible(X + f.box[0], f.lo - cam.y, Z + f.box[1], X + f.box[2], f.hi - cam.y, Z + f.box[3])) ground.push({ f, fade: f.shown >= 1 ? 1 : chosen.has(f) ? f.shown : -(1 - f.shown) || -.001 });
      }
    }
    // Nothing is shown before the ground it stands on is there.
    if (whole) begun = true; if (!begun && !scene.only) groups.length = 0;
    ground.sort((a, b) => a.f.d - b.f.d); groups.sort((a, b) => a.d - b.d); pump(); if (frame % 60 === 0) sweep();
  };

  const squares = (p: Program, which: 'solid' | 'ice', fading: boolean) => {
    use(p);
    for (const { f, fade } of ground) {
      const n = f[which]; if (!n || fade < 1 !== fading) continue;
      gl.bindVertexArray(f.va!); gl.vertexAttrib4f(5, f.x - cam.x, -cam.y, f.z - cam.z, 1); gl.vertexAttrib4f(6, 1, 0, side(f.ask[2], f.ask[0], f.ask[1]) === 2 ? -.5 : .5, fade);
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, which === 'solid' ? 0 : f.solid * 2); drawn.calls++; drawn.triangles += n / 3;
    }
  };
  // Where a piece is cut out of the land, a wall shows what it is made of.
  let rimmed: { key: string; va: WebGLVertexArrayObject; n: number; of: WebGLBuffer[] } | undefined; const PARTS = 360;
  const rim = (p: Program, [mx, mz, far]: [number, number, number]) => {
    const key = `${mx}/${mz}`; let r = rimmed;
    if (r?.key !== key) {
      if (r) { gl.deleteVertexArray(r.va); r.of.forEach(b => gl.deleteBuffer(b)); }
      const dots = new Float32Array(PARTS * 12), sides = new Int8Array(dots.buffer), look = new Uint8Array(dots.buffer), list: number[] = [];
      for (let i = 0; i < PARTS; i++) {
        const a = i / PARTS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = x.rimefall_floor(mx + c * far, mz + s * far), j = (i + 1) % PARTS;
        [y, -7].forEach((h, k) => { const at = i * 2 + k; dots.set([c * (far + .02), h, s * (far + .02)], at * 6); sides.set([c * 127, 0, s * 127], at * 24 + 12); look.set([1, 74, 75, 84, 255, 90, 128, 255, 0], at * 24 + 15); });
        // Around the ice the water shows.
        if (y > .3) list.push(i * 2, j * 2, i * 2 + 1, j * 2, j * 2 + 1, i * 2 + 1);
      }
      const va = gl.createVertexArray(), of = [gl.createBuffer(), gl.createBuffer()]; gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, of[0]); gl.bufferData(gl.ARRAY_BUFFER, dots, gl.STATIC_DRAW); corners();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, of[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(list), gl.STATIC_DRAW); rimmed = r = { key, va, n: list.length, of };
    }
    use(p); gl.bindVertexArray(r.va); gl.vertexAttrib4f(5, mx - cam.x, -cam.y, mz - cam.z, 1); gl.vertexAttrib4f(6, 1, 0, .5, 1); gl.drawElements(gl.TRIANGLES, r.n, gl.UNSIGNED_SHORT, 0); drawn.calls++; drawn.triangles += r.n / 3;
  };
  const things = (p: Program, fading: boolean, at: Map<Group, number>) => {
    use(p);
    for (const g of groups) {
      if (g.fade !== fading) continue; const n = g.at.length / 8, off = at.get(g)! * 4;
      gl.bindVertexArray(g.f.va!); gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, off); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 32, off + 16);
      gl.drawElementsInstanced(gl.TRIANGLES, g.f.solid, gl.UNSIGNED_SHORT, 0, n); drawn.calls++; drawn.triangles += g.f.solid / 3 * n;
    }
  };

  // Mist: a few soft discs at the foot of each fall, and some that drift low over the ice around the camera.
  const PUFFS = 220, puffs = new Float32Array(PUFFS * 8), puffAt = gl.createBuffer(), puffVa = gl.createVertexArray();
  gl.bindVertexArray(puffVa); gl.bindBuffer(gl.ARRAY_BUFFER, puffAt); gl.bufferData(gl.ARRAY_BUFFER, puffs.byteLength, gl.STREAM_DRAW);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(null);
  const breathe = (cutOut: boolean) => {
    const all: number[][] = [], part = (a: number) => a - Math.floor(a);
    const add = (x: number, y: number, z: number, r: number, thick: number, seed: number) => {
      const a = x - cam.x, b = y - cam.y, c = z - cam.z, d = Math.hypot(a, b, c); if (d > 520 || !visible(a - r, b - r, c - r, a + r, b + r, c + r)) return;
      all.push([a, b, c, r, thick * Math.min(1, (520 - d) / 120), seed, 0, 0, d]);
    };
    for (const [x, y, z, wide] of feet) for (let i = 0; i < 7; i++) {
      const s = part(i * .618 + x * .013), age = part(clock * .035 + s), a = i * 2.4 + z; add(x + Math.cos(a) * wide * .55 + age * 5, y + 1.2 + age * 6, z + Math.sin(a) * wide * .55 + age * 3, 5 + wide * .3 + age * 6, .75 * Math.min(1, age * 5) * (1 - age), s);
    }
    const wide = 46, n = 4, felt = host ? host.look[99] : 1; if (!cutOut) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      // Each place in the grid has a cloud of its own that the wind carries along.
      const gx = Math.floor((cam.x - clock * .9) / wide) + i, gz = Math.floor((cam.z - clock * .5) / wide) + j, s = part(Math.sin(gx * 12.98 + gz * 78.23) * 43758.5), q = part(s * 91.7), far = Math.hypot(i, j) / n;
      if (s > .55 && far < 1 && felt > 0) add((gx + .5 + q - .5) * wide + clock * .9, 2 + 3 * q, (gz + s) * wide + clock * .5, 15 + 12 * q, .30 * (1 - far) * felt, q);
    }
    all.sort((a, b) => b[8] - a[8]); const m = Math.min(PUFFS, all.length); for (let i = 0; i < m; i++) puffs.set(all[i].slice(0, 8), i * 8);
    return m;
  };

  const SEA = 40 * 96 * 6;
  const at = new Map<Group, number>();
  const look = (w: number, h: number) => {
    x.rimefall_view(uniAt, 40, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock);
    if (host) { const U = uni(), V = host.lens(); U.set(V.subarray(0, 16)); U.set(V.subarray(20, 28), 20); for (let i = 0; i < 3; i++) U[28 + i] = -V[28 + i]; U[31] = V[31]; FAR = Math.min(850, host.reach(HERE)); }
    frustum(uni());
  };
  // What is in this picture, and the northern lights over it.
  const prepare = (w: number, h: number, scene: Rime.Scene) => {
    drawn.triangles = drawn.calls = 0; look(w, h); const U = uni();
    // The circle that stays, counted as the shaders count places.
    cut = scene.cut ? [scene.cut[0] - cam.x + U[16], scene.cut[1] - cam.z + U[18], 0, scene.cut[2]] : [0, 0, 0, 0];
    plan(scene);
    at.clear(); let sum = 0; for (const g of groups) { at.set(g, sum); sum += g.at.length; }
    if (sum) { const all = new Float32Array(sum); for (const g of groups) all.set(g.at, at.get(g)!); gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STREAM_DRAW); }
    bind(0, grain, gl.TEXTURE_3D); if ((instant || frame % 3 === 1) && !(host && !host.look[99])) paint();
  };
  const own = () => { bind(0, grain, gl.TEXTURE_3D); bind(1, heaven.t); bind(2, null); bind(3, null); bind(4, null); bind(5, curtains.t); };
  // Solid things and the ice, into the picture that is bound.
  const solids = (scene: Rime.Scene) => {
    things(solid, false, at); if (groups.some(g => g.fade)) things(solidFade, true, at);
    const some = ground.some(g => g.fade < 1); gl.enable(gl.CULL_FACE); if (scene.cut) rim(solid, scene.cut);
    squares(solid, 'solid', false); if (some) squares(solidFade, 'solid', true); squares(solid, 'ice', false); if (some) squares(solidFade, 'ice', true); gl.disable(gl.CULL_FACE);
  };
  const heavens = () => { use(skyward); gl.uniform1f(skyward.u('uClear'), 0); full(); };
  // Open water and what the ice mirrors, over a picture of which `scene` is a copy.
  const waters = (scene: WebGLTexture, depth: WebGLTexture) => {
    bind(2, scene); bind(3, depth); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(sea); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, SEA); drawn.calls++; drawn.triangles += SEA / 3;
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.enable(gl.CULL_FACE); squares(glaze, 'ice', false); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  };
  // Mist into a picture that is `wide` and `high`.
  const mists = (cutOut: boolean, wide: number, high: number) => {
    const m = breathe(cutOut); if (!m) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, puffAt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffs, 0, m * 8); use(mist); const U = new Float32Array(uni()); U[36] = wide; U[37] = high; gl.uniform4fv(mist.u('U'), U);
    gl.bindVertexArray(puffVa); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); drawn.calls++;
  };
  const snow = () => { use(flakes); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, small ? 500 : 900); drawn.calls++; };
  const draw = (w: number, h: number, scene: Rime.Scene = {}) => {
    size(w, h); prepare(w, h, scene); own();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    solids(scene);
    if (!scene.clear) { gl.depthFunc(gl.LEQUAL); gl.depthMask(false); heavens(); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.both); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);
    // What looks at that picture: open water, the mirror of the ice, mist and snow.
    if (!scene.only) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.both); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.color.f); waters(T.scene.t, T.depth);
      if (!scene.clear) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); mists(!!scene.cut, w, h);
        bind(3, null); gl.bindFramebuffer(gl.FRAMEBUFFER, T.both); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); snow(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      }
    }
    bind(2, T.color.t); bind(3, T.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.glow.f); gl.viewport(0, 0, T.glow.w, T.glow.h); use(copy); full(); bind(4, T.glow.t); gl.activeTexture(gl.TEXTURE4); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); use(grade); gl.uniform1f(grade.u('uClear'), scene.clear ? 1 : 0); full();
  };

  const world: Rime.World = {
    module: x, cam, Q, drawn, alloc, uni,
    get clock() { return clock; }, set clock(v) { clock = v; }, get instant() { return instant; }, set instant(v) { instant = v; },
    get growing() { return errands.length + groves.length + workers.length - idle.length; }, get grown() { return wanted ? have / wanted : 0; },
    get whole() { return whole; },
    form: (shape, lod) => order(`s/${shape}/${lod}`, [shape, lod], -1e6), draw,
    async settle(w, h, scene = {}) {
      const was = instant; instant = true;
      for (let calm = 0; calm < 4;) { look(w, h); plan(scene); calm = world.growing ? 0 : calm + 1; await new Promise(r => setTimeout(r, 4)); }
      instant = was;
    },
    shot(w, h, scene) { canvas.width = w; canvas.height = h; draw(w, h, scene); return canvas.toDataURL('image/png'); },
  };
  if (host) world.guest = {
    cam, Q, get clock() { return clock; }, set clock(v) { clock = v; }, get instant() { return instant; }, set instant(v) { instant = v; }, get growing() { return world.growing; },
    prepare(w, h) { prepare(w, h, {}); },
    solid() { own(); solids({}); return drawn.triangles; },
    sky() { own(); heavens(); },
    smoke(_w, _h, to, depth) { own(); bind(3, depth); mists(false, to.w, to.h); },
    over(scene, depth) { own(); waters(scene, depth); },
    glow(depth) { bind(3, depth); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); snow(); gl.blendFunc(gl.ONE, gl.ONE); },
    stop() {
      workers.forEach(w => w.terminate()); for (const f of [...forms.values()]) discard(f); for (const p of every) gl.deleteProgram(p.p);
      for (const t of [grain, heaven.t, curtains.t]) gl.deleteTexture(t); for (const f of [heaven.f, curtains.f]) gl.deleteFramebuffer(f); for (const b of [spots, puffAt]) gl.deleteBuffer(b); gl.deleteVertexArray(puffVa);
    },
  };
  return world;
};
