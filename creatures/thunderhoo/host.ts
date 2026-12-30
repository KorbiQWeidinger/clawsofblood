// Draws Thunderhoo: one mesh and one small sky, straight to the screen, as ../hoozap/host.ts draws Hoozap.
// The address keeps the number of the bird: ?thunderhoo=4821.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  const WORDS = 8, CAP = 2500000, FRAME = 32, TRAITS = 28, TEXT = 131072;
  try {
    const x = (await WebAssembly.instantiate(Uint8Array.from(atob(WASM), c => c.charCodeAt(0)), {})).instance.exports as unknown as ThunderhooModule;
    x.__wasm_call_ctors?.();
    const alloc = <A>(n: number) => { const p = (x.blood_alloc(n, 16) >>> 0) as At<A>; if (!p) throw Error('out of memory'); return p; };
    const outAt = alloc<Uint32Array>(CAP * 4), countAt = alloc<Uint32Array>(12), textAt = alloc<Uint8Array>(TEXT);
    const frameAt = alloc<Float32Array>(FRAME * 4), viewAt = alloc<Float32Array>(32), kinAt = alloc<Float32Array>(TRAITS * 4);
    // The call may move the memory, so it comes first.
    const source = (id: number) => { const n = x.thunderhoo_shader(id, textAt, TEXT); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    const program = (v: number, f: number) => {
      const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
      for (const [t, id] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
        const s = gl.createShader(t)!; gl.shaderSource(s, source(id)); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? '');
      return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const bird = program(0, 1), sky = program(2, 3), stretch = program(2, 4);
    const seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('thunderhoo') ?? '')?.[0] ?? 0);

    const none = gl.createVertexArray(), grown = new Map<number, Grown>();
    const grow = (seed: number) => {
      const old = grown.get(seed); if (old) return old;
      const t0 = performance.now();
      if (!x.thunderhoo_build(seed, outAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
      const ms = performance.now() - t0, [nv, ni, nh] = new Uint32Array(x.memory.buffer, countAt, 3), mesh = gl.createVertexArray(), buffers = [gl.createBuffer(), gl.createBuffer()];
      gl.bindVertexArray(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt, nv * WORDS), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt + nv * WORDS * 4, ni + nh), gl.STATIC_DRAW);
      const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); f(2, 3, gl.UNSIGNED_SHORT, true, 16); f(3, 2, gl.UNSIGNED_BYTE, true, 22);
      gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); f(5, 2, gl.UNSIGNED_BYTE, true, 26); f(6, 2, gl.UNSIGNED_SHORT, true, 28);
      gl.bindVertexArray(none);
      const it = { mesh, buffers, ni, nh, nv, ms, bytes: nv * WORDS * 4 + (ni + nh) * 4 }; grown.set(seed, it); return it;
    };
    const kin = (seed: number) => { x.thunderhoo_traits(seed, -1, kinAt, TRAITS); return new Float32Array(x.memory.buffer, kinAt, TRAITS).slice(); };

    // How far the eyes are shut: a slow blink every few seconds. He is calm.
    const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const blink = (t: number) => {
      const n = Math.floor(t / 6.2), at = t - n * 6.2 - .4 - 4.5 * chance(n + 1);
      const k = at < 0 || at > .5 ? 0 : at < .16 ? at / .16 : at < .24 ? 1 : 1 - (at - .24) / .26; return k * k * (3 - 2 * k);
    };
    // Slow glances: the eyes go first, the head follows part of the way.
    const target = (n: number) => chance(n * 3 + 1) < .5 ? [0, 0] : [(chance(n * 3 + 2) - .5) * 2, (chance(n * 3 + 3) - .45) * 1.1];
    const glance = (t: number, span: number) => {
      const n = Math.floor(t / 4.6), at = t - n * 4.6 - .9 * chance(n + 90), k = Math.min(1, Math.max(0, at / span)), e = k * k * (3 - 2 * k), a = target(n - 1), b = target(n);
      return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let far: { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number } | null = null;
    const backdrop = (w: number, h: number) => {
      if (far && far.w === w && far.h === h) return far;
      if (far) { gl.deleteTexture(far.t); gl.deleteFramebuffer(far.f); }
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return far = { t, f, w, h };
    };
    const draw = (view: Scene & { seed?: number }, w: number, h: number) => {
      new Float32Array(x.memory.buffer, viewAt, 8).set([view.yaw, view.pitch, view.far, ...view.focus, w, h]);
      x.thunderhoo_frame(frameAt, FRAME, viewAt, 8);
      const U = new Float32Array(x.memory.buffer, frameAt, FRAME).slice(), own = grow(view.seed ?? seed), far = backdrop(Math.max(1, w >> 1), Math.max(1, h >> 1));
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far.f); gl.viewport(0, 0, far.w, far.h);
      gl.useProgram(sky.p); gl.uniform4fv(sky.u('U'), U); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      // The bird first, so that the sky is only painted where it shows.
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const alive = view.alive ?? 0, time = view.time ?? 0, eyes = alive ? glance(time, .25) : view.eyes ?? [0, 0], neck = alive ? glance(time - .15, 1.7) : view.neck ?? [0, 0];
      gl.useProgram(bird.p); gl.uniform4fv(bird.u('U'), U); gl.uniform4f(bird.u('burst'), 0, 0, 0, 0); gl.uniform1i(bird.u('only'), view.part ?? -1); gl.uniform1f(bird.u('pose'), 0);
      gl.uniform4fv(bird.u('rig'), view.rig ?? new Float32Array(28)); gl.uniform4fv(bird.u('feet'), view.feet ?? new Float32Array(8)); gl.uniform1f(bird.u('fold'), view.fold ?? 0); gl.uniform1f(bird.u('life'), alive);
      gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform4fv(bird.u('kin'), kin(view.seed ?? seed));
      gl.uniform3f(bird.u('pulse'), time, view.charge ?? 0, view.blink ?? blink(time)); gl.uniform1f(bird.u('surge'), view.surge ?? 0);
      const [a, b, c] = view.turn ?? [neck[0] * .16, neck[1] * -.09, 0]; gl.uniform3f(bird.u('turn'), b, a, c); gl.uniform2f(bird.u('gaze'), eyes[0] * .085, eyes[1] * .07);
      gl.bindVertexArray(own.mesh); gl.drawElements(gl.TRIANGLES, own.ni, gl.UNSIGNED_INT, 0);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(stretch.p); gl.bindTexture(gl.TEXTURE_2D, far.t); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // The shine is added last, over the sky and behind whatever stands in front of it.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      gl.useProgram(bird.p); gl.bindVertexArray(own.mesh); gl.drawElements(gl.TRIANGLES, own.nh, gl.UNSIGNED_INT, own.ni * 4);
      gl.disable(gl.BLEND); gl.depthMask(true);
    };

    const home = { yaw: 0, pitch: 0, far: 12, focus: [0, 0, 0] as Vec3 };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); Inspect.fail('The graphics driver reset. Reload the page to bring Thunderhoo back.'); });
    // For pictures and tests: draws one view at any size and hands it back.
    window.shot = (view: Partial<Scene>, w, h) => { Inspect.held = true; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    const first = grow(seed); window.counts = { triangles: (first.ni + first.nh) / 3, vertices: first.nv, bytes: first.bytes, ms: first.ms };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Inspect({
      title: 'Thunderhoo', inspiration: 'inspiration.png', home, near: 3.5, distant: 24,
      draw: (view, w, h) => draw({ ...view, alive: still.matches ? 0 : 1 }, w, h),
      parts: ([['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).map(([name, id]) => ({ name, id })),
      toggles: [{ name: 'Fold wings', key: 'fold' }, { name: 'Charge', key: 'charge' }],
      stats: () => [['triangles', ((first.ni + first.nh) / 3).toLocaleString('en')], ['MB of shape', (first.bytes / 1e6).toFixed(1)]],
    });
  } catch (e) { console.error(e); Inspect.fail(`Thunderhoo could not be drawn: ${(e as Error).message}`); }
})();
