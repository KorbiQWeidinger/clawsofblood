// Shows one bird built three ways, with the same pose, camera, light and backdrop: from triangles, from particles,
// and as triangles with a thin coat of particle hair. The particle bird is `../hoozap-particles` as it is; its module also
// brings the camera, the eyes, the backdrop and the film look for all three.
type Kind = 'triangles' | 'particles' | 'mix' | 'empty';

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return Inspect.fail('This page needs floating point render targets, which this device does not offer.');
  gl.getExtension('OES_texture_float_linear');
  const FACETS: string = '@@FACETS@@', WORDS = 11, STRIDE = WORDS * 4, CAP = 1400000, UNI = 160, VIEW = 8, NET = 10;

  type Bytes = Uint8Array<ArrayBuffer>;
  type Grown = { n: number[]; parts: ArrayBuffer | null; ms?: number };
  type Load = <M extends BloodModule>(bytes: Bytes) => Promise<M>;
  type Room = <A>(x: BloodModule, n: number) => At<A>;
  type Work = (bytes: Bytes, load: Load, room: Room, WORDS: number, CAP: number) => Promise<Grown>;
  const load: Load = async <M extends BloodModule>(bytes: Bytes) => {
    const x = (await WebAssembly.instantiate(bytes, {})).instance.exports as unknown as M;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    return x;
  };
  const room: Room = <A>(x: BloodModule, n: number) => { const p = (x.blood_alloc(n, 16) >>> 0) as At<A>; if (!p) throw Error('out of memory'); return p; };
  // Growing needs a few hundred megabytes for a moment, so it runs in a worker that is then dropped.
  const grow: Work = async (bytes, load, room, WORDS, CAP) => {
    const x = await load<ParticlesModule>(bytes), counts = room<Uint32Array>(x, 8), parts = room<Uint32Array>(x, CAP * WORDS * 4);
    if (!x.particles_build(parts, CAP * WORDS, counts, 2)) throw Error('particle buffer too small');
    const n = [...new Uint32Array(x.memory.buffer, counts, 2)];
    return { n, parts: (x.memory.buffer as ArrayBuffer).slice(parts, parts + (n[0] + n[1]) * WORDS * 4) };
  };
  const build = async (bytes: Bytes, load: Load, room: Room): Promise<Grown> => {
    const x = await load<FacetsModule>(bytes), counts = room<Uint32Array>(x, 12), CAP = 6000000, out = room<Uint32Array>(x, CAP * 4);
    if (!x.facets_build(out, CAP, counts, 3)) throw Error('triangle buffer too small');
    const n = [...new Uint32Array(x.memory.buffer, counts, 3)];
    return { n, parts: (x.memory.buffer as ArrayBuffer).slice(out, out + (n[0] * 10 + n[1] + n[2]) * 4) };
  };
  const aside = (work: Work, bytes: Bytes) => new Promise<Grown>((done, no) => {
    const code = `const load=${load},room=${room},work=${work};onmessage=async e=>{try{const t=performance.now(),r=await work(e.data[0],load,room,...e.data[1]);r.ms=performance.now()-t;postMessage(r,[r.parts])}catch(e){postMessage({error:e.message})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), w = new Worker(url);
    const end = <V>(f: (v: V) => void, v: V) => { w.terminate(); URL.revokeObjectURL(url); f(v); };
    w.onmessage = e => e.data.error ? end(no, Error(e.data.error)) : end(done, e.data);
    w.onerror = e => { e.preventDefault?.(); end(no, Error(e.message || 'worker refused')); };
    w.postMessage([bytes, [WORDS, CAP]]);
  });

  try {
    const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
    const netBytes = Uint8Array.from(atob(FACETS), c => c.charCodeAt(0));
    const growing = aside(grow, bytes).catch(() => grow(bytes, load, room, WORDS, CAP));
    const building = aside(build, netBytes).catch(() => build(netBytes, load, room));
    growing.catch(() => {}); building.catch(() => {});
    const x = await load<ParticlesModule>(bytes), alloc = <A = Float32Array>(n: number) => room<A>(x, n), f32 = (at: number, n: number) => new Float32Array(x.memory.buffer, at, n);

    const textAt = alloc<Uint8Array>(65536);
    const y = await load<FacetsModule>(netBytes), netTextAt = room<Uint8Array>(y, 65536);
    const read = (x: BloodModule, f: ParticlesModule['particles_shader'], at: At<Uint8Array>) => (id: number) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, f(id, at, 65536)));
    const program = (v: number, f: number, source = read(x, x.particles_shader, textAt)) => {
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
    const strands = program(0, 1), discs = program(2, 3), eyes = program(4, 5), sky = program(6, 7), down = program(6, 8), up = program(6, 9), grade = program(6, 10), net = program(0, 1, read(y, y.facets_shader, netTextAt));

    const [made, knit] = await Promise.all([growing, building]), [ns, nd] = made.n, [nv, solid, cut] = knit.n;
    for (const p of [strands, discs, eyes, sky, down, up, grade, net]) p.check();
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, made.parts!, gl.STATIC_DRAW);
    // The mix wears every third hair of the particle coat over the triangles, and nothing else of that bird.
    const words = new Uint32Array(made.parts!, 0, ns * WORDS), spots = new Float32Array(made.parts!, 0, ns * WORDS), hair: number[] = [];
    // Hair would hide the mark on the chest, so that spot stays bare.
    const marked = (o: number) => spots[o] < .14 && spots[o + 1] > -.25 && spots[o + 1] < .75 && spots[o + 2] > .45 && words[o + 8] >>> 24 === 0;
    for (let i = 0, seen = 0; i < ns; i++) if (words[i * WORDS + 7] >>> 24 === 0 && !marked(i * WORDS) && seen++ % 3 === 0) hair.push(i);
    const some = new Uint32Array(hair.length * WORDS);
    hair.forEach((k, i) => some.set(words.subarray(k * WORDS, (k + 1) * WORDS), i * WORDS));
    const hairs = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hairs); gl.bufferData(gl.ARRAY_BUFFER, some, gl.STATIC_DRAW);
    const held = { empty: 0, triangles: knit.parts!.byteLength, particles: made.parts!.byteLength, mix: knit.parts!.byteLength + some.byteLength };
    const verts = gl.createBuffer(), ids = gl.createBuffer(), mesh = gl.createVertexArray();
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, verts); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(knit.parts!, 0, nv * NET * 4), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ids); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(knit.parts!, nv * NET * 4), gl.STATIC_DRAW);
    { const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, NET * 4, off); };
      const u = (i: number, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, 1, gl.UNSIGNED_BYTE, NET * 4, off); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); u(2, 15); f(3, 3, gl.BYTE, true, 16); f(4, 1, gl.UNSIGNED_BYTE, true, 19);
      f(5, 3, gl.UNSIGNED_BYTE, true, 20); u(6, 23); f(7, 4, gl.UNSIGNED_BYTE, true, 24); f(8, 2, gl.UNSIGNED_SHORT, true, 28);
      f(9, 4, gl.UNSIGNED_BYTE, true, 32); f(10, 4, gl.UNSIGNED_BYTE, true, 36); }
    gl.bindVertexArray(null);
    made.parts = knit.parts = null;
    const layout = (base: number, vbo: WebGLBuffer) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      const u = (i: number, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, 1, gl.UNSIGNED_BYTE, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 2, gl.UNSIGNED_SHORT, true, 12); f(2, 4, gl.SHORT, true, 16); f(3, 2, gl.SHORT, true, 24);
      f(4, 3, gl.UNSIGNED_BYTE, true, 28); u(5, 31); f(6, 3, gl.BYTE, true, 32); u(7, 35);
      f(8, 4, gl.UNSIGNED_BYTE, true, 36); f(9, 4, gl.UNSIGNED_BYTE, true, 40);
      return a;
    };
    const coat = layout(0, vbo), hard = layout(ns * STRIDE, vbo), wisps = layout(0, hairs), none = gl.createVertexArray();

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
      x.particles_frame(uniAt, UNI, viewAt, VIEW); U.set(f32(uniAt, UNI));
    };
    const full = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    let mode: Kind = 'triangles', drawn = 0, facets = 0;
    const draw = (view: View, w: number, h: number) => {
      size(w, h); aim(view, w, h); drawn = facets = 0;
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
      if (mode === 'particles') {
        both(discs, hard, 4, nd);
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); both(strands, coat, bends * 2 + 2, ns); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        facets = 2 * (nd * 2 + ns * bends * 2);
      } else if (mode !== 'empty') {
        gl.bindVertexArray(mesh); use(net); gl.uniform1i(net.u('only'), alone);
        gl.uniform1f(net.u('now'), view.time ?? 0); gl.uniform1f(net.u('charge'), view.charge ?? 0);
        // Closed hulls first: they hide most of what the cut-out pieces would otherwise paint twice.
        const halves = (from: number, n: number) => { for (const side of [1, -1]) { gl.uniform1f(net.u('side'), side); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, from * 4); facets += n / 3; } };
        halves(0, solid);
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); halves(solid, cut);
        if (mode === 'mix') { both(strands, wisps, bends * 2 + 2, hair.length); facets += 2 * hair.length * bends * 2; }
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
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

    // Joints as the page wants them: names in the order `particles_joints` writes them.
    const NAMES = ['body', 'head', 'tail', 'foot', 'foot', 'shoulder', 'shoulder', 'elbow', 'elbow', 'wrist', 'wrist'];
    const jointAt = alloc(64 * 4), nj = x.particles_joints(jointAt, 64), joints = [...f32(jointAt, nj * 4)];
    const bones = (view: View, w: number, h: number): Joint[] => {
      aim(view, w, h);
      return NAMES.map((name, i) => {
        const [px, py, pz, parent] = joints.slice(i * 4, i * 4 + 4), row = (k: number) => U[k] * px + U[k + 4] * py + U[k + 8] * pz + U[k + 12], q = row(3);
        return { name, parent, x: (row(0) / q * .5 + .5) * w, y: (.5 - row(1) / q * .5) * h };
      });
    };
    const home = { yaw: 0, pitch: 0, far: 12, focus: [0, 0, 0] as Vec3 };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); Inspect.fail('The graphics driver reset. Reload the page to bring Hoozap back.'); });
    // For pictures and tests: draws one view at any size and hands it back.
    window.shot = (view: Partial<View> & { mode?: Kind }, w, h) => { Inspect.held = true; canvas.width = w; canvas.height = h; mode = view.mode || 'triangles'; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    window.counts = { particles: 2 * (ns + nd), triangles: 2 * (solid + cut) / 3, vertices: nv, hair: 2 * hair.length, held, ms: { particles: made.ms, triangles: knit.ms } };
    // Draws the current view over and over without waiting for the screen, and reads a pixel back each time so that
    // the graphics card has really finished. The best of several rounds is least disturbed by other programs.
    const pixel = new Uint8Array(4);
    const measure = async (view: View, w: number, h: number, rounds = 6) => {
      const was = mode, out = {} as Record<Kind, number>, held = Inspect.held; Inspect.held = true;
      canvas.width = w; canvas.height = h;
      const once = (m: Kind) => { mode = m; draw(view, w, h); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
      for (const m of ['empty', 'triangles', 'mix', 'particles'] as const) {
        once(m); once(m);
        let best = 1e9;
        for (let r = 0; r < rounds; r++) {
          await new Promise(r => setTimeout(r, 30));
          // As many pictures as fit into about 120 ms, so that slow clocks still give a fine figure.
          let n = 0; const t = performance.now(); do { once(m); n++; } while (performance.now() - t < 120);
          best = Math.min(best, (performance.now() - t) / n);
        }
        out[m] = best;
      }
      mode = was; Inspect.held = held; return out;
    };
    window.measure = (view, w, h, rounds) => measure({ ...home, part: -1, time: 0, ...view }, w, h, rounds);
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Inspect({
      title: 'Hoozap from triangles', inspiration: 'inspiration.png', home, near: 3.5, distant: 24, draw, bones,
      parts: ['Body', 'Head', 'Wings', 'Tail', 'Feet'].map((name, id) => ({ name, id })),
      toggles: [{ name: 'Charge', key: 'charge' }],
      stats: () => [['triangles on the card', Math.round(facets).toLocaleString('en')], ...(drawn ? [['particles', drawn.toLocaleString('en')] as Line] : []), ['MB of shape', (held[mode] / 1e6).toFixed(0)]],
    });
    // Which build is shown, and the speed test.
    const box = document.createElement('div'); box.className = 'glass tabs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Build'); document.getElementById('bar')!.prepend(box);
    const button = (label: string, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => act(b)); box.append(b); return b; };
    const kinds: HTMLButtonElement[] = ([['Triangles', 'triangles'], ['Particles', 'particles'], ['Mix', 'mix']] as const).map(([label, m]) => button(label, b => { mode = m; for (const k of kinds) k.setAttribute('aria-pressed', String(k === b)); }));
    kinds[0].setAttribute('aria-pressed', 'true');
    button('Speed test', async b => {
      if (b.disabled) return;
      b.disabled = true; b.textContent = 'Testing…';
      await new Promise(r => setTimeout(r, 60));
      const w = canvas.width, h = canvas.height, r = await measure({ ...home, part: -1, time: 0 }, w, h);
      const n = (k: Kind) => (r[k] - r.empty).toFixed(1).padStart(6) + ' ms';
      result.textContent = `Drawing the bird alone, ${w} x ${h}\nTriangles ${n('triangles')}\nMix       ${n('mix')}\nParticles ${n('particles')}\nBackdrop, eyes and film ${r.empty.toFixed(1)} ms more`;
      b.disabled = false; b.textContent = 'Speed test';
    });
    const result = document.createElement('pre'); result.id = 'result'; result.setAttribute('role', 'status'); document.querySelector('header')!.append(result);
    result.style.cssText = 'margin:8px 0 0;font:13px/1.5 ui-monospace,Menlo,monospace;color:var(--ink)';
  } catch (e) { console.error(e); Inspect.fail('Hoozap could not be drawn: ' + (e as Error).message); }
})();
