// Draws the bold Hoozap: one mesh, one small sky, straight to the screen. No textures and no passes after it.
(async () => {
  const canvas = document.getElementById('view');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  const WORDS = 8, CAP = 1500000, FRAME = 32;
  try {
    const x = (await WebAssembly.instantiate(Uint8Array.from(atob(WASM), c => c.charCodeAt(0)), {})).instance.exports;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    const alloc = n => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p; };
    const outAt = alloc(CAP * 4), countAt = alloc(12), textAt = alloc(65536), frameAt = alloc(FRAME * 4), viewAt = alloc(32);
    const t0 = performance.now();
    if (!x.bold_build(outAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
    const ms = performance.now() - t0, [nv, ni, nh] = new Uint32Array(x.memory.buffer, countAt, 3);

    const source = id => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, x.bold_shader(id, textAt, 65536)));
    const program = (v, f) => {
      const p = gl.createProgram(), at = {};
      for (const [t, id] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(t); gl.shaderSource(s, source(id)); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader ${id}: ${gl.getShaderInfoLog(s)}`);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const bird = program(0, 1), sky = program(2, 3), stretch = program(2, 4);

    const mesh = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt, nv * WORDS), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt + nv * WORDS * 4, ni + nh), gl.STATIC_DRAW);
    const f = (i, n, t, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); f(2, 3, gl.UNSIGNED_SHORT, true, 16); f(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); f(5, 2, gl.UNSIGNED_BYTE, true, 26); f(6, 2, gl.UNSIGNED_SHORT, true, 28);

    // How far the eyes are shut: a quick blink every few seconds, now and then two in a row.
    const chance = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const blink = t => {
      const n = Math.floor(t / 4.4), at = t - n * 4.4 - .4 - 3 * chance(n + 1);
      const one = d => d < 0 || d > .30 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17;
      const k = Math.max(one(at), chance(n + 50) > .72 ? one(at - .38) : 0); return k * k * (3 - 2 * k);
    };
    // Now and then a charge runs through the chest and crackles for a moment.
    const surge = t => {
      const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400);
      return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1);
    };
    // Small glances: the eyes jump, the head follows slowly and only part of the way.
    const target = n => chance(n * 3 + 1) < .42 ? [0, 0] : [(chance(n * 3 + 2) - .5) * 2, (chance(n * 3 + 3) - .45) * 1.1];
    const glance = (t, span) => {
      const n = Math.floor(t / 2.7), at = t - n * 2.7 - .9 * chance(n + 90), k = Math.min(1, Math.max(0, at / span)), e = k * k * (3 - 2 * k), a = target(n - 1), b = target(n);
      return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    };
    // Turns of the head to the right, up and to the side as one turn: its axis, as long as its angle.
    const turned = (yaw, up, side) => {
      const [a, b, c] = [yaw / 2, -up / 2, side / 2].map(Math.sin), [d, e, f] = [yaw / 2, -up / 2, side / 2].map(Math.cos);
      const v = [d * b * f + a * e * c, a * e * f - d * b * c, d * e * c - a * b * f], w = d * e * f + a * b * c, s = Math.hypot(...v), k = s < 1e-6 ? 2 : 2 * Math.atan2(s, w) / s;
      return v.map(n => n * k);
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let far = null;
    const backdrop = (w, h) => {
      if (far && far.w === w && far.h === h) return;
      if (far) { gl.deleteTexture(far.t); gl.deleteFramebuffer(far.f); }
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      far = { t, f, w, h };
    };
    const draw = (view, w, h) => {
      new Float32Array(x.memory.buffer, viewAt, 8).set([view.yaw, view.pitch, view.far, ...view.focus, w, h]);
      x.bold_frame(frameAt, FRAME, viewAt, 8);
      const U = new Float32Array(x.memory.buffer, frameAt, FRAME);
      backdrop(Math.max(1, w >> 1), Math.max(1, h >> 1));
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far.f); gl.viewport(0, 0, far.w, far.h);
      gl.useProgram(sky.p); gl.uniform4fv(sky.u('U'), U); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      // The bird first, so that the sky is only painted where it shows.
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(bird.p); gl.uniform4fv(bird.u('U'), U); gl.uniform1i(bird.u('only'), view.part ?? -1); gl.uniform1f(bird.u('pose'), view.pose ?? 0); gl.uniform3f(bird.u('pulse'), view.time ?? 0, view.charge ?? 0, view.blink ?? blink(view.time ?? 0));
      const alive = view.alive ?? 0, eyes = alive ? glance(view.time, .12) : view.eyes ?? [0, 0], neck = alive ? glance(view.time - .08, .85) : view.neck ?? [0, 0];
      gl.uniform1f(bird.u('surge'), view.surge ?? surge(view.time ?? 0)); gl.uniform1f(bird.u('life'), alive); gl.uniform1f(bird.u('fold'), view.fold ?? 0); gl.uniform3f(bird.u('turn'), ...turned(...(view.turn ?? [neck[0] * .16, neck[1] * .09, .40 * (view.pose ?? 0)]))); gl.uniform2f(bird.u('gaze'), eyes[0] * .085, eyes[1] * .07);
      gl.bindVertexArray(mesh); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(stretch.p); gl.bindTexture(gl.TEXTURE_2D, far.t); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // The shine is added last, over the sky and behind whatever stands in front of it.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      gl.useProgram(bird.p); gl.bindVertexArray(mesh); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4);
      gl.disable(gl.BLEND); gl.depthMask(true);
    };

    const home = { yaw: 0, pitch: 0, far: 12, focus: [0, 0, 0] };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); Inspect.fail('The graphics driver reset. Reload the page to bring Hoozap back.'); });
    // For pictures and tests: draws one view at any size and hands it back.
    window.shot = (view, w, h) => { Inspect.held = true; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, ...view }, w, h); return canvas.toDataURL('image/png'); };
    window.counts = { triangles: (ni + nh) / 3, vertices: nv, bytes: nv * WORDS * 4 + (ni + nh) * 4, ms };
    // Milliseconds for one finished picture: a pixel is read back each time, so the graphics card has really ended.
    window.measure = async (view, w, h, rounds = 6) => {
      const held = Inspect.held, pixel = new Uint8Array(4); let best = 1e9; Inspect.held = true; canvas.width = w; canvas.height = h;
      for (let r = 0; r < rounds; r++) {
        await new Promise(r => setTimeout(r, 30));
        let n = 0; const t = performance.now();
        do { draw({ ...home, part: -1, ...view }, w, h); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); n++; } while (performance.now() - t < 120);
        best = Math.min(best, (performance.now() - t) / n);
      }
      Inspect.held = held; return best;
    };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    // The light of a charge climbs as long as its sound does.
    let since = null;
    const rise = view => {
      if (!(view.charge > .1)) { since = null; return view.charge; }
      const k = Math.min(1, (view.time - (since ??= view.time)) / 2.1); return view.charge * (.15 + .85 * k * k);
    };
    // Sounds: the chest crackles, the charge builds up, and Hoozap answers a tap.
    let charged = false, sparked = false, down = null;
    const listen = view => {
      const c = view.charge > .1, s = surge(view.time) > 0;
      if (c && !charged) window.Sound?.play('hoozap.charge');
      if (s && !sparked) window.Sound?.play('hoozap.chest');
      charged = c; sparked = s;
    };
    canvas.addEventListener('pointerdown', e => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    canvas.addEventListener('pointerup', e => {
      if (down && e.isPrimary && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && e.timeStamp - down.t < 300) window.Sound?.play('hoozap.hello');
      down = null;
    });
    Inspect({
      title: 'Hoozap, bold and simple', inspiration: 'inspiration.png', home, near: 3.5, distant: 24, tidy: true,
      draw: (view, w, h) => { draw({ ...view, charge: rise(view), alive: still.matches ? 0 : 1 }, w, h); listen(view); },
      parts: [['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]].map(([name, id]) => ({ name, id })),
      toggles: [{ name: 'Image pose', key: 'pose' }, { name: 'Fold wings', key: 'fold' }, { name: 'Charge', key: 'charge' }],
      stats: () => [['triangles', ((ni + nh) / 3).toLocaleString('en')], ['MB of shape', (window.counts.bytes / 1e6).toFixed(1)]],
    });
    window.Sound?.scene('hoozap');
    window.Sound?.play('hoozap.hello', { wait: true });
  } catch (e) { console.error(e); Inspect.fail(`Hoozap could not be drawn: ${e.message}`); }
})();
