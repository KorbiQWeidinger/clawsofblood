// Carries Blood's particles, numbers and shaders to WebGL 2. All artwork lives in the module.
(async () => {
  const inspect: Inspector = Inspect;
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return inspect.fail('This page needs floating point render targets, which this device does not offer.');
  gl.getExtension('OES_texture_float_linear');
  const WORDS = 11, STRIDE = WORDS * 4, CAP = 1400000, UNI = 160, VIEW = 8;

  type Bytes = Uint8Array<ArrayBuffer>;
  type Grown = { n: number[]; parts: ArrayBuffer | null };
  const load = async (bytes: Bytes) => {
    const x = (await WebAssembly.instantiate(bytes, {})).instance.exports as unknown as HoozapModule;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    return x;
  };
  const room = <A>(x: HoozapModule, n: number) => { const p = (x.blood_alloc(n, 16) >>> 0) as At<A>; if (!p) throw Error('out of memory'); return p; };
  // Growing needs a few hundred megabytes for a moment, so it runs in a worker that is then dropped.
  const grow = async (bytes: Bytes, load: (bytes: Bytes) => Promise<HoozapModule>, room: <A>(x: HoozapModule, n: number) => At<A>, WORDS: number, CAP: number): Promise<Grown> => {
    const x = await load(bytes), counts = room<Uint32Array>(x, 8), parts = room<Uint32Array>(x, CAP * WORDS * 4);
    if (!x.hoozap_build(parts, CAP * WORDS, counts, 2)) throw Error('particle buffer too small');
    const n = [...new Uint32Array(x.memory.buffer, counts, 2)];
    return { n, parts: (x.memory.buffer as ArrayBuffer).slice(parts, parts + (n[0] + n[1]) * WORDS * 4) };
  };
  const aside = (bytes: Bytes) => new Promise<Grown>((done, no) => {
    const code = `const load=${load},room=${room},grow=${grow};onmessage=async e=>{try{const r=await grow(e.data[0],load,room,...e.data[1]);postMessage(r,[r.parts])}catch(e){postMessage({error:e.message})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), w = new Worker(url);
    const end = <V>(f: (v: V) => void, v: V) => { w.terminate(); URL.revokeObjectURL(url); f(v); };
    w.onmessage = e => e.data.error ? end(no, Error(e.data.error)) : end(done, e.data);
    w.onerror = e => { e.preventDefault?.(); end(no, Error(e.message || 'worker refused')); };
    w.postMessage([bytes, [WORDS, CAP]]);
  });

  try {
    const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
    const growing = aside(bytes).catch(() => grow(bytes, load, room, WORDS, CAP));
    growing.catch(() => {});
    const x = await load(bytes), alloc = <A = Float32Array>(n: number) => room<A>(x, n), f32 = (at: number, n: number) => new Float32Array(x.memory.buffer, at, n);

    const textAt = alloc<Uint8Array>(65536);
    const source = (id: number) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, x.hoozap_shader(id, textAt, 65536)));
    const program = (v: number, f: number) => {
      const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, id]): [WebGLShader, number] => {
        const s = gl.createShader(t)!; gl.shaderSource(s, source(id)); gl.compileShader(s); gl.attachShader(p, s); return [s, id];
      });
      gl.linkProgram(p);
      const at: Record<string, WebGLUniformLocation | null> = {};
      return { p, check() {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(parts.map(([s, id]) => `shader ${id}: ${gl.getShaderInfoLog(s)}`).join(' ') + gl.getProgramInfoLog(p));
      }, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
    };
    type Program = ReturnType<typeof program>;
    const strands = program(0, 1), discs = program(2, 3), eyes = program(4, 5), sky = program(6, 7), down = program(6, 8), up = program(6, 9), grade = program(6, 10);

    const made = await growing, [ns, nd] = made.n;
    for (const p of [strands, discs, eyes, sky, down, up, grade]) p.check();
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, made.parts, gl.STATIC_DRAW);
    const bytesHeld = made.parts!.byteLength; made.parts = null;
    const layout = (base: number) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      const u = (i: number, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, 1, gl.UNSIGNED_BYTE, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 2, gl.UNSIGNED_SHORT, true, 12); f(2, 4, gl.SHORT, true, 16); f(3, 2, gl.SHORT, true, 24);
      f(4, 3, gl.UNSIGNED_BYTE, true, 28); u(5, 31); f(6, 3, gl.BYTE, true, 32); u(7, 35);
      f(8, 4, gl.UNSIGNED_BYTE, true, 36); f(9, 4, gl.UNSIGNED_BYTE, true, 40);
      return a;
    };
    const coat = layout(0), hard = layout(ns * STRIDE), none = gl.createVertexArray();

    const LEVELS = 7;
    type Target = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
    let T: { w: number; h: number; tex: Target[]; c: WebGLRenderbuffer; d: WebGLRenderbuffer; ms: WebGLFramebuffer };
    const size = (w: number, h: number) => {
      if (T && T.w === w && T.h === h) return;
      if (T) { T.tex.forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.d); gl.deleteFramebuffer(T.ms); }
      const target = (w: number, h: number): Target => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return { t, f, w, h };
      };
      const tex = [target(w, h)];
      for (let i = 1; i <= LEVELS; i++) tex.push(target(Math.max(1, w >> i), Math.max(1, h >> i)));
      const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0);
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      T = { w, h, tex, c, d, ms };
    };

    const uniAt = alloc(UNI * 4), viewAt = alloc(VIEW * 4), U = new Float32Array(UNI);
    const aim = (view: View, w: number, h: number) => {
      f32(viewAt, VIEW).set([view.yaw, view.pitch, view.far, ...view.focus, w, h]);
      x.hoozap_frame(uniAt, UNI, viewAt, VIEW); U.set(f32(uniAt, UNI));
    };
    const full = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    let drawn = 0;
    const draw = (view: View, w: number, h: number) => {
      size(w, h); aim(view, w, h); drawn = 0;
      const use = (p: Program) => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), U); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const alone = view.part ?? -1;
      gl.bindVertexArray(none);
      if (alone < 0 || alone === 1) { use(eyes); for (let i = 0; i < 2; i++) { gl.uniform1i(eyes.u('eye'), i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      // The stored half, then its mirror image.
      const both = (p: Program, a: WebGLVertexArrayObject, corners: number, n: number) => {
        gl.bindVertexArray(a); use(p); gl.uniform1i(p.u('only'), alone); gl.uniform1f(p.u('bends'), bends); gl.uniform2f(p.u('pulse'), view.time ?? 0, view.charge ?? 0);
        for (const side of [1, -1]) { gl.uniform1f(p.u('side'), side); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, n); drawn += n; }
      };
      const bends = view.far < 7 ? 6 : 3;
      both(discs, hard, 4, nd);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); both(strands, coat, bends * 2 + 2, ns); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(none); gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      use(sky); full();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.tex[0].f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0);
      // Bloom, then the film look.
      const pass = (p: Program, from: Target, to: Target) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.t);
        gl.uniform2f(p.u('px'), 1 / from.w, 1 / from.h); full();
      };
      gl.useProgram(down.p);
      for (let i = 1; i <= LEVELS; i++) { gl.uniform1f(down.u('first'), i === 1 ? 1 : 0); pass(down, T.tex[i - 1], T.tex[i]); }
      gl.useProgram(up.p); gl.uniform1f(up.u('gain'), .62); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = LEVELS; i > 1; i--) pass(up, T.tex[i], T.tex[i - 1]);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(grade.p);
      gl.bindTexture(gl.TEXTURE_2D, T.tex[0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.tex[1].t); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(grade.u('tex'), 0); gl.uniform1i(grade.u('glow'), 1); gl.uniform2f(grade.u('size'), w, h); full();
    };

    // Joints as the page wants them: names in the order `hoozap_joints` writes them.
    const NAMES = ['body', 'head', 'tail', 'foot', 'foot', 'shoulder', 'shoulder', 'elbow', 'elbow', 'wrist', 'wrist'];
    const jointAt = alloc(64 * 4), nj = x.hoozap_joints(jointAt, 64), joints = [...f32(jointAt, nj * 4)];
    const bones = (view: View, w: number, h: number): Joint[] => {
      aim(view, w, h);
      return NAMES.map((name, i) => {
        const [px, py, pz, parent] = joints.slice(i * 4, i * 4 + 4), row = (k: number) => U[k] * px + U[k + 4] * py + U[k + 8] * pz + U[k + 12], q = row(3);
        return { name, parent, x: (row(0) / q * .5 + .5) * w, y: (.5 - row(1) / q * .5) * h };
      });
    };
    const home: Omit<View, 'part' | 'time'> = { yaw: 0, pitch: 0, far: 12, focus: [0, 0, 0] };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); inspect.fail('The graphics driver reset. Reload the page to bring Hoozap back.'); });
    // For pictures and tests: draws one view at any size and hands it back.
    window.shot = (view, w, h) => { inspect.held = true; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    window.counts = { stored: ns + nd, strands: ns, discs: nd };
    if (location.hash === '#hold') { inspect.held = true; inspect.ready = true; }
    inspect({
      title: 'Hoozap', inspiration: 'inspiration.png', home, near: 3.5, distant: 24, draw, bones,
      parts: ['Body', 'Head', 'Wings', 'Tail', 'Feet'].map((name, id) => ({ name, id })),
      toggles: [{ name: 'Charge', key: 'charge' }],
      stats: () => [['particles', drawn.toLocaleString('en')], ['MB of particles', (bytesHeld / 1e6).toFixed(0)]],
    });
  } catch (e) { console.error(e); inspect.fail('Hoozap could not be drawn: ' + (e as Error).message); }
})();
