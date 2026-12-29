// Carries Blood's particles, uniforms and shaders to WebGL2, and the player's hands to Blood.
// All artwork and every rule of the game live in the Blood module.
(async () => {
  const $ = id => document.getElementById(id), note = $('note'), canvas = $('view');
  const fail = m => { note.textContent = m; note.style.opacity = 1; };
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return fail('This game needs WebGL 2, which this browser does not offer.');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return fail('This game needs floating point render targets, which this device does not offer.');
  gl.getExtension('OES_texture_float_linear');
  await new Promise(r => setTimeout(r, 30));

  const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
  const module = await WebAssembly.compile(bytes);
  const x = (await WebAssembly.instantiate(module, {})).exports;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();
  const alloc = n => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p; };
  const WORDS = 8, STRIDE = 32, TILE = 32, ROOT = 6, CAP = 420000;

  // The world is made off the main thread, so walking never waits for it.
  const workerSource = `
    let x, out, cnt; const CAP = ${CAP};
    onmessage = async e => {
      const d = e.data;
      if (d.module) {
        x = (await WebAssembly.instantiate(d.module, {})).exports;
        if (x.__wasm_call_ctors) x.__wasm_call_ctors();
        out = x.blood_alloc(CAP * 32, 16) >>> 0; cnt = x.blood_alloc(16, 16) >>> 0;
        postMessage({ ready: 1 }); return;
      }
      const ok = x.wilds_tile(out, CAP * 8, cnt, 4, d.tx, d.tz, d.level);
      const c = new Uint32Array(x.memory.buffer, cnt, 4), f = new Float32Array(x.memory.buffer, cnt, 4);
      const nd = ok ? c[0] : 0, ns = ok ? c[1] : 0;
      const buf = x.memory.buffer.slice(out, out + (nd + ns) * 32);
      postMessage({ key: d.key, nd, ns, lo: f[2], hi: f[3], buf }, [buf]);
    };`;
  const workers = [], idle = []; let arrive = () => {};
  let inline = null;
  try {
    const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.onmessage = e => { if (e.data.ready) { idle.push(w); return; } idle.push(w); arrive(e.data); };
      w.onerror = e => console.error('world worker', e.message);
      w.postMessage({ module });
      workers.push(w);
    }
  } catch (e) {
    // No workers here: make one tile a frame on the main thread instead.
    const out = alloc(CAP * STRIDE), cnt = alloc(16);
    inline = d => {
      const ok = x.wilds_tile(out, CAP * WORDS, cnt, 4, d.tx, d.tz, d.level);
      const c = new Uint32Array(x.memory.buffer, cnt, 4), f = new Float32Array(x.memory.buffer, cnt, 4);
      const nd = ok ? c[0] : 0, ns = ok ? c[1] : 0;
      arrive({ key: d.key, nd, ns, lo: f[2], hi: f[3], buf: x.memory.buffer.slice(out, out + (nd + ns) * STRIDE) });
    };
  }

  // Shaders.
  const textAt = alloc(65536);
  const source = id => new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, x.wilds_shader(id, textAt, 65536)));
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
    const discs = program(0, 1), strands = program(2, 3), bodyDiscs = program(4, 1), bodyStrands = program(5, 3),
      sky = program(6, 7), sea = program(8, 9), down = program(6, 10), up = program(6, 11), grade = program(6, 12);
    const none = gl.createVertexArray();

    const layout = (vbo, base) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const f = (i, n, t, norm, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, base + off); gl.vertexAttribDivisor(i, 1); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.SHORT, true, 12); f(2, 1, gl.UNSIGNED_SHORT, true, 18);
      f(3, 4, gl.UNSIGNED_BYTE, true, 20); f(4, 3, gl.BYTE, true, 24);
      gl.enableVertexAttribArray(5); gl.vertexAttribIPointer(5, 1, gl.UNSIGNED_BYTE, STRIDE, base + 27); gl.vertexAttribDivisor(5, 1);
      f(6, 4, gl.UNSIGNED_BYTE, true, 28);
      return a;
    };

    // Tiles: a quadtree around the camera. Near ones are fine, far ones coarse.
    const tiles = new Map(), queue = [];
    let frame = 0, live = 0, bytesLive = 0;
    const keyOf = (l, tx, tz) => l + '/' + tx + '/' + tz;
    const want = (l, tx, tz, d) => {
      const k = keyOf(l, tx, tz);
      let t = tiles.get(k);
      if (!t) { t = { k, l, tx, tz, state: 0, seen: frame, d }; tiles.set(k, t); queue.push(t); }
      t.seen = frame; t.d = d;
      return t;
    };
    arrive = m => {
      const t = tiles.get(m.key); if (!t) return;
      t.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t.vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(m.buf), gl.STATIC_DRAW);
      t.nd = m.nd; t.ns = m.ns; t.lo = m.lo; t.hi = m.hi; t.bytes = m.buf.byteLength;
      t.va = layout(t.vbo, 0); t.vb = layout(t.vbo, m.nd * STRIDE);
      t.state = 2; t.born = performance.now(); live++; bytesLive += t.bytes;
    };
    const pump = () => {
      if (!queue.length) return;
      queue.sort((a, b) => (b.l - a.l) * 1e7 + a.d - b.d);
      const send = t => { t.state = 1; return { key: t.k, tx: t.tx, tz: t.tz, level: t.l }; };
      const next = () => { while (queue.length) { const t = queue.shift(); if (frame - t.seen < 30) return t; tiles.delete(t.k); } return null; };
      if (inline) { const t = next(); if (t) inline(send(t)); return; }
      while (idle.length) { const t = next(); if (!t) break; idle.pop().postMessage(send(t)); }
    };
    const sweep = () => {
      if (bytesLive < 380e6) return;
      for (const t of tiles.values()) if (t.state === 2 && frame - t.seen > 240 && t.l < ROOT) {
        gl.deleteBuffer(t.vbo); gl.deleteVertexArray(t.va); gl.deleteVertexArray(t.vb);
        live--; bytesLive -= t.bytes; tiles.delete(t.k);
        if (bytesLive < 300e6) break;
      }
    };

    // Targets.
    const LEVELS = 6;
    let T = null;
    const size = (w, h) => {
      if (T && T.w === w && T.h === h) return;
      if (T) { T.tex.forEach(t => { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.d); gl.deleteFramebuffer(T.ms); }
      const target = (w, h) => {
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
      const max = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] || 0, n = Math.min(4, max);
      const c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT32F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      T = { w, h, tex, c, d, ms, n };
    };

    const NU = 32, uniAt = alloc(NU * 16);
    const uni = () => new Float32Array(x.memory.buffer, uniAt, NU * 4);
    const use = p => { gl.useProgram(p.p); gl.uniform4fv(p.u('U'), uni()); };
    const full = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

    // What the camera can see, as six planes, for skipping tiles behind it.
    const planes = new Float32Array(24);
    const frustum = m => {
      const r = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], a = r(3);
      [r(0), r(1), r(2)].forEach((b, i) => { for (let s = 0; s < 2; s++) for (let k = 0; k < 4; k++) planes[(i * 2 + s) * 4 + k] = a[k] + (s ? -b[k] : b[k]); });
    };
    const visible = (x0, y0, z0, x1, y1, z1) => {
      for (let i = 0; i < 6; i++) {
        const a = planes[i * 4], b = planes[i * 4 + 1], c = planes[i * 4 + 2], d = planes[i * 4 + 3];
        if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + d < 0) return false;
      }
      return true;
    };

    const Q = { split: 1.15, grass: 1, scale: 1 };
    const cam = { x: 0, y: 30, z: 0, yaw: 0.6, pitch: -0.12 };
    const drawn = [];
    let stats = { tiles: 0, parts: 0 };

    const pick = (l, tx, tz) => {
      const s = TILE * 2 ** l, x0 = tx * s - cam.x, z0 = tz * s - cam.z;
      const dx = Math.max(x0, 0, -(x0 + s)), dz = Math.max(z0, 0, -(z0 + s));
      const t = want(l, tx, tz, Math.hypot(dx, dz));
      if (t.state !== 2) return false;
      const dy = Math.max(t.lo - cam.y, 0, cam.y - t.hi), d = Math.hypot(dx, dy, dz);
      t.d = d;
      if (l > 0 && d < s * Q.split) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => {
          const cx0 = (tx * 2 + i) * s / 2 - cam.x, cz0 = (tz * 2 + j) * s / 2 - cam.z;
          return want(l - 1, tx * 2 + i, tz * 2 + j, Math.hypot(Math.max(cx0, 0, -(cx0 + s / 2)), Math.max(cz0, 0, -(cz0 + s / 2))));
        });
        if (kids.every(k => k.state === 2)) { for (const k of kids) pick(k.l, k.tx, k.tz); return true; }
      }
      if (visible(x0, t.lo - cam.y - 2, z0, x0 + s, t.hi - cam.y + 14, z0 + s)) drawn.push(t);
      return true;
    };

    const spots = new Float32Array(32);
    const world = (p, strand) => {
      use(p); gl.uniform4fv(p.u('uSpot[0]'), spots);
      const uo = p.u('uOrigin'), uw = p.u('uWorld'), ut = p.u('uThin');
      for (const t of drawn) {
        const n = strand ? t.ns : t.nd; if (!n) continue;
        const s = TILE * 2 ** t.l, ox = t.tx * s, oz = t.tz * s;
        gl.uniform3f(uo, ox - cam.x, -cam.y, oz - cam.z);
        gl.uniform2f(uw, ((ox % 16384) + 16384) % 16384, ((oz % 16384) + 16384) % 16384);
        let count = n;
        if (strand) { const keep = Math.max(.25, Math.min(1, Q.grass)); count = Math.floor(n * keep); gl.uniform1f(ut, Math.pow(1 / keep, .6)); }
        gl.bindVertexArray(strand ? t.vb : t.va);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strand ? 6 : 4, count);
        stats.parts += count;
      }
    };

    const draw = (w, h, time) => {
      size(w, h); frame++;
      x.wilds_view(uniAt, NU * 4, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, time);
      frustum(uni());
      drawn.length = 0; stats.parts = 0;
      const rs = TILE * 2 ** ROOT, rx = Math.floor(cam.x / rs), rz = Math.floor(cam.z / rs);
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) pick(ROOT, rx + i, rz + j);
      drawn.sort((a, b) => a.d - b.d);
      stats.tiles = drawn.length;
      pump(); if (frame % 120 === 0) sweep();

      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      world(discs, false); world(strands, true);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(none);
      use(sea); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false); use(sky); full();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.tex[0].f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0);
      // Bloom.
      gl.useProgram(down.p);
      for (let i = 1; i <= LEVELS; i++) {
        const a = T.tex[i - 1], b = T.tex[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t);
        gl.uniform2f(down.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(down.u('first'), i === 1 ? 1 : 0); full();
      }
      gl.useProgram(up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = LEVELS; i > 1; i--) {
        const a = T.tex[i], b = T.tex[i - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t);
        gl.uniform2f(up.u('px'), 1 / a.w, 1 / a.h); gl.uniform1f(up.u('gain'), .6); full();
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(grade.p);
      gl.bindTexture(gl.TEXTURE_2D, T.tex[0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.tex[1].t); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(grade.u('tex'), 0); gl.uniform1i(grade.u('glow'), 1); gl.uniform2f(grade.u('size'), w, h); gl.uniform1f(grade.u('time'), time); gl.uniform1f(grade.u('hurt'), 0); full();
    };

    // For tests and screenshots: place the camera, wait for the world, take a still.
    window.wilds = {
      cam, Q, tiles, stats: () => ({ ...stats, live, mb: bytesLive / 1e6, queue: queue.length }),
      height: (a, b) => x.wilds_height(a, b),
      settle: async (w, h) => { for (let i = 0; i < 4000; i++) { draw(w, h, 0); if (!queue.length && idle.length === workers.length && i > 3) return i; await new Promise(r => setTimeout(r, 4)); } return -1; },
      shot(w, h, t = 0) { canvas.width = w; canvas.height = h; draw(w, h, t); return canvas.toDataURL('image/png'); },
    };
    if (location.hash === '#hold') { note.remove(); window.wilds.held = true; window.wilds.ready = true; return; }

    let last = 0, time = 0;
    const tick = now => {
      requestAnimationFrame(tick);
      const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
      const r = Math.min(2, devicePixelRatio || 1) * Q.scale;
      const w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      draw(w, h, time);
      if (frame === 2) { note.style.opacity = 0; window.wilds.ready = true; }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
    requestAnimationFrame(tick);
  } catch (e) { console.error(e); fail('The world could not be drawn: ' + e.message); }
})();
