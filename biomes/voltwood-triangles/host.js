// Carries Voltwood's carved triangles, uniforms and shaders to WebGL2. The shapes are made by the Blood module.
(async () => {
  const $ = id => document.getElementById(id), canvas = $('view'), note = $('note'), readout = $('stats');
  const fail = m => { note.textContent = m; note.style.opacity = 1; };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return fail('Voltwood needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return fail('Voltwood needs floating point render targets, which this device does not offer.');
  const module = await WebAssembly.compile(await (await fetch(BASE + 'voltwood.wasm?' + MARK)).arrayBuffer());
  const x = (await WebAssembly.instantiate(module, {})).exports;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();
  const alloc = n => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p; };
  const floats = (at, n) => new Float32Array(x.memory.buffer, at, n);
  const CORNER = 28, STRIDE = 32, VEINS = 2, WATER = 3, FALLS = 4;
  const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;

  // Carving takes a moment, so each shape has a worker of its own, which is then let go.
  const carve = id => new Promise((done, no) => {
    const code = `onmessage = async e => { try {
      const x = (await WebAssembly.instantiate(e.data[0], {})).exports; if (x.__wasm_call_ctors) x.__wasm_call_ctors();
      const V = 400000, I = 1200000, L = 30000, a = n => x.blood_alloc(n, 16) >>> 0, out = a(V * 28), index = a(I * 4), loose = a(L * 32), counts = a(64);
      if (!x.voltwood_carve(out, V * 7, index, I, loose, L * 8, counts, 10, e.data[1])) throw Error('shape ' + e.data[1] + ' does not fit');
      const n = [...new Uint32Array(x.memory.buffer, counts, 10)], b = x.memory.buffer, all = n.slice(3, 8).reduce((p, q) => p + q);
      const r = { n, out: b.slice(out, out + n[0] * 28), index: b.slice(index, index + (n[1] + n[2]) * 4), loose: b.slice(loose, loose + all * 32) };
      postMessage(r, [r.out, r.index, r.loose]);
    } catch (e) { postMessage({ error: String(e) }); } };`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), w = new Worker(url);
    w.onmessage = e => { w.terminate(); URL.revokeObjectURL(url); e.data.error ? no(Error(e.data.error)) : done(e.data); };
    w.onerror = e => no(Error(e.message)); w.postMessage([module, id]);
  });

  const textAt = alloc(65536);
  const source = id => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, x.voltwood_shader(id, textAt, 65536)));
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [t, id] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t); gl.shaderSource(s, source(id)); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('shader ' + id + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('link ' + v + ': ' + gl.getProgramInfoLog(p));
    const at = {};
    return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
  };

  try {
    const growing = Promise.all([0, 1, 2].map(carve));
    const solid = program(30, 31), leaves = program(30, 32), veins = program(4, 5), sky = program(6, 7), puffs = program(8, 9), water = program(10, 11), falls = program(12, 13),
      mist = program(14, 15), lay = program(6, 16), motes = program(17, 18), bolt = program(19, 18), down = program(6, 20), up = program(6, 21), grade = program(6, 22);
    const none = gl.createVertexArray(), drawn = { triangles: 0, particles: 0, calls: 0 };
    const strip = (corners, n) => { if (n) { gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, n); drawn.particles += n; drawn.calls++; } };
    const full = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); drawn.calls++; };
    for (const p of [solid, leaves, veins, sky, puffs, water, falls, mist, lay, motes, bolt, down, up, grade]) {
      gl.useProgram(p.p); for (const [n, i] of [['tex', 0], ['glow', 1], ['uGrain', 2], ['uSky', 3], ['uDepth', 4], ['uScene', 5]]) { const u = p.u(n); if (u) gl.uniform1i(u, i); }
    }
    const bind = (unit, tex, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, tex); gl.activeTexture(gl.TEXTURE0); };
    const grainAt = alloc(64 ** 3 * 4); x.voltwood_grain(grainAt, 64 ** 3 * 4);
    const grain = gl.createTexture(); bind(2, grain, gl.TEXTURE_3D); gl.activeTexture(gl.TEXTURE2);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.memory.buffer, grainAt, 64 ** 3 * 4));
    gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.activeTexture(gl.TEXTURE0);
    x.blood_free(grainAt, 64 ** 3 * 4);

    // A carved shape: corners and triangles, then its loose particles.
    let bytes = 0;
    const attr = (i, n, t, norm, stride, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, stride, off); gl.vertexAttribDivisor(i, div); };
    const settle = m => {
      const va = gl.createVertexArray(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.out, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.index, gl.STATIC_DRAW);
      attr(0, 3, gl.FLOAT, false, CORNER, 0, 0); attr(1, 4, gl.UNSIGNED_BYTE, true, CORNER, 12, 0); attr(2, 3, gl.BYTE, true, CORNER, 16, 0);
      gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_BYTE, CORNER, 19);
      attr(4, 4, gl.UNSIGNED_BYTE, true, CORNER, 20, 0); attr(5, 2, gl.SHORT, true, CORNER, 24, 0);
      gl.bindVertexArray(null);
      const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, m.loose, gl.STATIC_DRAW);
      const loose = []; let at = 0;
      for (let g = 0; g < 5; g++) {
        const n = m.n[3 + g], a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        attr(0, 3, gl.FLOAT, false, STRIDE, at, 1); attr(1, 3, gl.SHORT, true, STRIDE, at + 12, 1); attr(2, 1, gl.UNSIGNED_SHORT, true, STRIDE, at + 18, 1);
        attr(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, at + 20, 1); attr(4, 3, gl.BYTE, true, STRIDE, at + 24, 1);
        gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 1, gl.UNSIGNED_BYTE, STRIDE, at + 27); gl.vertexAttribDivisor(5, 1);
        attr(6, 4, gl.UNSIGNED_BYTE, true, STRIDE, at + 28, 1); gl.bindVertexArray(null);
        loose.push({ a, n }); at += n * STRIDE;
      }
      bytes += m.out.byteLength + m.index.byteLength + m.loose.byteLength;
      return { va, solid: m.n[1], leaves: m.n[2], loose };
    };
    const instances = usage => {
      const vbo = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (let i = 0; i < 2; i++) attr(i, 4, gl.FLOAT, false, 32, i * 16, 1);
      gl.bindVertexArray(null);
      return { va, vbo, n: 0, fill(at, n) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, floats(at, n * 8), usage); this.n = n; } };
    };
    const uniAt = alloc(96 * 4), uni = () => floats(uniAt, 48), use = p => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), uni()); };
    const target = (w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f, w, h };
    };

    // The sky is painted once, from thousands of puffs of cloud, each also a turn to either side to hide the seam.
    const heaven = target(2048, 860); gl.bindTexture(gl.TEXTURE_2D, heaven.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    const cloudAt = alloc(20000 * 32), cloud = instances(gl.STATIC_DRAW); cloud.fill(cloudAt, x.voltwood_clouds(cloudAt, 160000)); x.blood_free(cloudAt, 640000);
    x.voltwood_view(uniAt, 96, 0, 0, 0, 0, 0, 16, 9, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, heaven.f); gl.viewport(0, 0, heaven.w, heaven.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(puffs); gl.bindVertexArray(cloud.va); gl.bindBuffer(gl.ARRAY_BUFFER, cloud.vbo);
    for (let i = 0; i < cloud.n; i += 250) for (const s of [0, -2, 2]) {
      gl.uniform1f(puffs.u('uShift'), s); for (let k = 0; k < 2; k++) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, i * 32 + k * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(250, cloud.n - i));
    }
    gl.disable(gl.BLEND);

    const LEVELS = small ? 5 : 6;
    let T = null;
    const size = (w, h) => {
      if (T && T.w === w && T.h === h) return;
      if (T) { [...T.tex, T.mist].forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteTexture(T.depth); gl.deleteFramebuffer(T.both); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.d); gl.deleteFramebuffer(T.ms); }
      gl.activeTexture(gl.TEXTURE0);
      const tex = [target(w, h)]; for (let i = 1; i <= LEVELS; i++) tex.push(target(Math.max(1, w >> i), Math.max(1, h >> i)));
      const k = small ? 3 : 2, fog = target(Math.ceil(w / k), Math.ceil(h / k));
      const depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT32F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const both = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, both);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[0].t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0);
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT32F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      T = { w, h, tex, mist: fog, depth, both, c, d, ms };
    };

    const cam = Fly(canvas, { x: 1.2, y: 1.9, z: 12.6, yaw: -.06, pitch: .10, lowest: -13 });
    const shapes = (await growing).map(settle);
    // Which shape stands where: x, y, z, turn, size and its beat of lightning; ground has none.
    const PLACES = [[0, 0, 0, 0, 0, 1, -1], [1, -4.8, 1.0, -4.2, 2.2, .98, .3], [2, 8.6, .1, .4, -.35, 1, .7]];
    const stands = PLACES.map(([shape, X, Y, Z, turn, size, beat]) => ({ g: shapes[shape], X, Y, Z, c: Math.cos(turn), s: Math.sin(turn), size, beat }));
    const at = (p, s) => { gl.uniform3f(p.u('uOrigin'), s.X - cam.x, s.Y - cam.y, s.Z - cam.z); gl.uniform4f(p.u('uStand'), s.c, s.s, s.size, s.beat); };
    const loose = (p, group, corners) => { use(p); for (const s of stands) { const l = s.g.loose[group]; if (!l.n) continue; at(p, s); gl.uniform3f(p.u('uWorld'), s.X, 0, s.Z); gl.bindVertexArray(l.a); strip(corners, l.n); } };

    const mistAt = alloc(5000 * 32), fog = instances(gl.STREAM_DRAW), boltAt = alloc(1200 * 32), stroke = instances(gl.STATIC_DRAW);
    let struck = -1, clock = 0;
    const draw = (w, h) => {
      drawn.triangles = drawn.particles = drawn.calls = 0;
      size(w, h); x.voltwood_view(uniAt, 96, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, clock);
      bind(2, grain, gl.TEXTURE_3D); bind(3, heaven.t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      use(solid); gl.enable(gl.CULL_FACE);
      for (const s of stands) { at(solid, s); gl.bindVertexArray(s.g.va); gl.drawElements(gl.TRIANGLES, s.g.solid, gl.UNSIGNED_INT, 0); drawn.triangles += s.g.solid / 3; drawn.calls++; }
      gl.disable(gl.CULL_FACE); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); use(leaves);
      for (const s of stands) if (s.g.leaves) { at(leaves, s); gl.bindVertexArray(s.g.va); gl.drawElements(gl.TRIANGLES, s.g.leaves, gl.UNSIGNED_INT, s.g.solid * 4); drawn.triangles += s.g.leaves / 3; drawn.calls++; }
      loose(veins, VEINS, 4); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(none); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); use(sky); full();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.both);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.disable(gl.DEPTH_TEST); bind(4, T.depth);
      // Water mirrors a half-size copy of the picture so far.
      const c = T.tex[1]; gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.useProgram(lay.p); bind(0, T.tex[0].t); full();
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h); bind(5, c.t);
      use(water); gl.uniform2f(water.u('uSize'), w, h); loose(water, WATER, 4); bind(5, null);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      loose(falls, FALLS, 4);
      fog.fill(mistAt, x.voltwood_mist(mistAt, 40000, cam.x, cam.y, cam.z, clock, small ? 150 : 230));
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.mist.f); gl.viewport(0, 0, T.mist.w, T.mist.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use(mist); gl.uniform2f(mist.u('uScale'), w / T.mist.w, h / T.mist.h); gl.bindVertexArray(fog.va); strip(4, fog.n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.viewport(0, 0, w, h); gl.useProgram(lay.p); bind(0, T.mist.t); gl.bindVertexArray(none); full();
      gl.blendFunc(gl.ONE, gl.ONE);
      const U = uni(); if (U[40] !== struck) { struck = U[40]; stroke.fill(boltAt, x.voltwood_bolt(boltAt, 9600, struck)); }
      if (U[41] > 0 && U[41] < 2) { use(bolt); gl.bindVertexArray(stroke.va); strip(4, stroke.n); }
      use(motes); gl.bindVertexArray(none); strip(4, small ? 400 : 900); gl.disable(gl.BLEND);
      gl.useProgram(down.p);
      for (let i = 1; i <= LEVELS; i++) { const a = T.tex[i - 1], b = T.tex[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(down.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(down.u('first'), i === 1 ? 1 : 0); full(); }
      gl.useProgram(up.p); gl.enable(gl.BLEND);
      for (let i = LEVELS; i > 1; i--) { const a = T.tex[i], b = T.tex[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t); gl.uniform2f(up.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(up.u('gain'), .7); full(); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(grade.p); bind(0, T.tex[0].t); bind(1, T.tex[1].t);
      gl.uniform2f(grade.u('size'), w, h); gl.uniform1f(grade.u('time'), clock % 100); full(); bind(1, null); bind(4, null);
    };

    const Q = { scale: 1 };
    window.voltwood = { cam, Q, drawn, shapes, draw, set clock(v) { clock = v; }, get clock() { return clock; }, settle: async () => 0, stats: () => ({ ...drawn, mb: bytes / 1e6 }),
      shot(w, h) { canvas.width = w; canvas.height = h; draw(w, h); return canvas.toDataURL('image/png'); } };
    if (location.hash === '#hold') { note.remove(); window.voltwood.ready = true; return; }

    // Resolution is the only thing that gives way, and only if that makes frames shorter: a phone that saves
    // power holds a steady 30 frames a second, which fewer pixels cannot change.
    let ema = 0, trial = null, rest = 90, failed = 0, slow = 0;
    const judge = gap => {
      ema = ema ? ema + (Math.min(gap, 400) - ema) * .08 : gap;
      if (rest-- > 0) return;
      if (trial) {
        if (--trial.left > 0) return;
        if (ema > trial.was * .92) { Q.scale = trial.scale; rest = 1200 * ++failed * failed; } else failed = 0;
        trial = null; slow = 0; return;
      }
      slow = ema > 18.4 ? slow + 1 : Math.max(0, slow - 1);
      if (slow < 40 || Q.scale < .5) return;
      trial = { was: ema, left: 45, scale: Q.scale }; Q.scale *= .84;
    };
    let last = 0, gaps = [], work = 0, renewed = 0;
    const tick = now => {
      requestAnimationFrame(tick);
      const gap = last ? now - last : 16, dt = Math.min(.1, gap / 1000), start = performance.now(); last = now; clock += dt; cam.step(dt);
      const r = Math.min(small ? 2 : 3, devicePixelRatio || 1) * Q.scale, w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      draw(w, h); work += performance.now() - start; gaps.push(gap); judge(gap);
      if (now - renewed > 500) {
        const sum = gaps.reduce((a, b) => a + b, 0), n = gaps.length;
        readout.textContent = [`${(1000 * n / sum).toFixed(0)} fps`, `frame      ${(sum / n).toFixed(1)} ms, longest ${Math.max(...gaps).toFixed(1)} ms`, `cpu work   ${(work / n).toFixed(2)} ms`,
          `triangles  ${drawn.triangles.toLocaleString('en')}`, `particles  ${drawn.particles.toLocaleString('en')}`, `draw calls ${drawn.calls}`,
          `resolution ${w} x ${h} (${Math.round(r / (devicePixelRatio || 1) * 100)}%)`, `memory     ${(bytes / 1048576).toFixed(1)} MB graphics`].join('\n');
        gaps = []; work = 0; renewed = now;
      }
    };
    note.textContent = small ? 'Left thumb moves, pushed far it rushes. Right thumb looks. Look up and move to rise.' : 'Click, then look with the mouse. WASD moves, Space and C rise and sink, Shift rushes, the wheel sets the pace.';
    setTimeout(() => { note.style.opacity = 0; }, 9000);
    addEventListener('gamepadconnected', () => { note.textContent = 'Left stick moves, right stick looks. A and B rise and sink, the right bumper rushes.'; note.style.opacity = 1; setTimeout(() => { note.style.opacity = 0; }, 8000); });
    document.addEventListener('visibilitychange', () => { last = 0; gaps = []; work = 0; ema = 0; rest = 90; });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
    requestAnimationFrame(tick);
  } catch (e) { console.error(e); fail('Voltwood could not be drawn: ' + e.message); }
})();
