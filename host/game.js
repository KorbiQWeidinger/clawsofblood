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
      if (d.sound) {
        const cap = d.rate * 40, at = x.blood_alloc(cap * 4, 16) >>> 0, n = x.wilds_sound(d.sound, at, cap, d.rate);
        const wave = new Float32Array(x.memory.buffer, at, n).slice(); x.blood_free(at, cap * 4);
        postMessage({ sound: d.sound, wave }, [wave.buffer]); return;
      }
      if ('creature' in d) {
        const CC = d.fine ? 1150000 : 640000, at = x.blood_alloc(CC * 32, 16) >>> 0;
        const ok = at && (d.fine ? x.wilds_creature_fine : x.wilds_creature)(at, CC * 8, cnt, 4, d.creature);
        const c = new Uint32Array(x.memory.buffer, cnt, 2), nd = ok ? c[0] : 0, ns = ok ? c[1] : 0;
        const buf = x.memory.buffer.slice(at, at + (nd + ns) * 32); if (at) x.blood_free(at, CC * 32);
        postMessage({ creature: d.creature, fine: d.fine, nd, ns, buf }, [buf]); return;
      }
      const ok = x.wilds_tile(out, CAP * 8, cnt, 4, d.tx, d.tz, d.level);
      const c = new Uint32Array(x.memory.buffer, cnt, 4), f = new Float32Array(x.memory.buffer, cnt, 4);
      const nd = ok ? c[0] : 0, ns = ok ? c[1] : 0;
      const buf = x.memory.buffer.slice(out, out + (nd + ns) * 32);
      postMessage({ key: d.key, nd, ns, lo: f[2], hi: f[3], buf }, [buf]);
    };`;
  const workers = [], idle = []; let arrive = () => {}, heard = () => {}, born = () => {};
  // Where workers cannot run, or never answer, the world is made a tile a frame on the main thread.
  let inline = null, answered = 0;
  const here = () => {
    const out = alloc(CAP * STRIDE), cnt = alloc(16);
    workers.length = 0; idle.length = 0;
    inline = d => {
      const ok = x.wilds_tile(out, CAP * WORDS, cnt, 4, d.tx, d.tz, d.level);
      const c = new Uint32Array(x.memory.buffer, cnt, 4), f = new Float32Array(x.memory.buffer, cnt, 4);
      const nd = ok ? c[0] : 0, ns = ok ? c[1] : 0;
      arrive({ key: d.key, nd, ns, lo: f[2], hi: f[3], buf: x.memory.buffer.slice(out, out + (nd + ns) * STRIDE) });
    };
  };
  try {
    const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    const n = Math.max(1, Math.min((navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches ? 2 : 4, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.onmessage = e => { if (inline) return; answered++; idle.push(w); if (e.data.ready) return; if (e.data.sound) heard(e.data); else if ('creature' in e.data) born(e.data); else arrive(e.data); };
      w.onerror = e => console.error('world worker', e.message);
      w.postMessage({ module });
      workers.push(w);
    }
    setTimeout(() => { if (!answered && !inline) here(); }, 4000);
  } catch (e) { here(); }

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
      sky = program(6, 7), sea = program(8, 9), down = program(6, 10), up = program(6, 11), grade = program(6, 12),
      bars = program(13, 14), bursts = program(15, 14), motes = program(16, 14);
    const none = gl.createVertexArray();
    let ui = null; // UI> <UI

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
      if (bytesLive < Q.keepBytes) return;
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

    // Phones and tablets start light: less grass, coarser land, fewer pixels, thinner creatures, less kept in memory.
    const small = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;
    const Q = small ? { split: .8, grass: .3, scale: .6, body: .45, fine: 1, keepBytes: 120e6 } : { split: 1.15, grass: 1, scale: 1, body: 1, fine: 1, keepBytes: 380e6 };
    const cam = { x: 0, y: 30, z: 0, yaw: 0.6, pitch: -0.12, reach: 5.5, free: false };
    const drawn = [];
    let stats = { tiles: 0, parts: 0, fps: 0 };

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

    // Most of a frame's cost is corners, so far grass is thinned (and widened to cover) and drawn as plain triangles.
    const world = (p, strand) => {
      use(p); gl.uniform4fv(p.u('uSpot[0]'), uni().subarray(64, 96));
      const uo = p.u('uOrigin'), uw = p.u('uWorld'), ut = p.u('uThin'), us = p.u('uStep');
      const base = Math.max(.2, Math.min(1, Q.grass));
      if (!strand) gl.uniform1f(ut, 1);
      for (const t of drawn) {
        const n = strand ? t.ns : t.nd; if (!n) continue;
        const s = TILE * 2 ** t.l, ox = t.tx * s, oz = t.tz * s;
        gl.uniform3f(uo, ox - cam.x, -cam.y, oz - cam.z);
        gl.uniform2f(uw, ((ox % 16384) + 16384) % 16384, ((oz % 16384) + 16384) % 16384);
        let count = n, corners = 4;
        if (strand) {
          const full = t.l ? s * .9 : 12, keep = base * Math.max(.4, Math.min(1, full / Math.max(t.d, 1)));
          count = Math.floor(n * keep); corners = t.l || t.d > 9 ? 3 : 5;
          gl.uniform1f(ut, Math.pow(1 / keep, .6)); gl.uniform1f(us, corners === 3 ? 1 : .5);
        }
        gl.bindVertexArray(strand ? t.vb : t.va);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, corners, count);
        stats.parts += count; stats.corners += count * corners;
      }
    };

    // The game itself lives in Blood as one array of numbers.
    const NS = x.wilds_state_size(), stateAt = alloc(NS * 8), MAXE = 24, SHOWN = 528, shownAt = alloc(MAXE * SHOWN * 4), eyeAt = alloc(24);
    const state = () => new Float64Array(x.memory.buffer, stateAt, NS);
    const shown = () => new Float32Array(x.memory.buffer, shownAt, MAXE * SHOWN);
    // The world is the same for everyone; which animal you wake as is not.
    x.wilds_begin(stateAt, NS, location.hash === '#hold' ? 20261229 : (Math.random() * 2 ** 31) | 0);
    // title: the title screen and the spawn own the camera and the clock until play begins.
    const title = Title({ gl, x, alloc, cam, canvas, use: p => use(p), uniAt, NU, stateAt, NS, shownAt, shownLen: MAXE * SHOWN, eyeAt, state, shown, sound: () => sound });

    // Creatures: grown once each, drawn many times with different joints.
    // A link from a friend (#at=x,z) starts you a few steps from where they stood.
    const at = /at=(-?\d+),(-?\d+)/.exec(location.hash);
    if (at) { const S = state(), ax = +at[1] + 3, az = +at[2] + 3; if (Math.abs(ax) < 1e6 && Math.abs(az) < 1e6) { S[34] = S[11] = ax; S[36] = S[12] = az; } }
    // Playing together: other players nearby are told where we are and shown where they are.
    const net = Net({ x, stateAt, NS, state, quiet: location.hash === '#hold', debug: location.hash === '#net' });
    // The test link (#all): every animal unlocked, starting as Hoozap.
    if (location.hash === '#all') {
      const S = state(); S[13] = 2 ** x.wilds_species() - 4;
      if (x.wilds_swap(stateAt, NS, 9)) for (let i = 0; i < 40; i++) x.wilds_step(stateAt, NS, 0, 0, 0, 0, 1 / 60);
      S[32 + 11] = 100;
    }
    // Each kind grows off the main thread and is missing from `kinds` until it arrives.
    const kinds = [], asked = new Set();
    const grown = (id, nd, ns, buf) => {
      if (!nd && !ns) { console.error('creature ' + id + ' did not grow'); return; }
      const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf), gl.STATIC_DRAW);
      kinds[id] = { nd, ns, va: layout(vbo, 0), vb: layout(vbo, nd * STRIDE) };
      title.sample(id, nd, ns, buf); // title
    };
    // The player's own animal may have a fine version on a computer. It is asked for once the plain one is
    // there, shown when it arrives, and only one is kept at a time.
    let fine = null; const askedFine = new Set();
    const refine = id => {
      if (small || askedFine.has(id) || !workers.length || inline) return; askedFine.add(id);
      const send = () => { if (idle.length) idle.pop().postMessage({ creature: id, fine: 1 }); else setTimeout(send, 80); };
      send();
    };
    born = d => {
      if (!d.fine) return grown(d.creature, d.nd, d.ns, d.buf);
      if (!d.nd && !d.ns) return;
      if (fine) { gl.deleteBuffer(fine.vbo); gl.deleteVertexArray(fine.va); gl.deleteVertexArray(fine.vb); askedFine.delete(fine.id); }
      const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(d.buf), gl.STATIC_DRAW);
      fine = { id: d.creature, vbo, nd: d.nd, ns: d.ns, va: layout(vbo, 0), vb: layout(vbo, d.nd * STRIDE) };
    };
    const growHere = id => {
      const CC = 640000, out = alloc(CC * STRIDE), cnt = alloc(16);
      const ok = x.wilds_creature(out, CC * WORDS, cnt, 4, id), [nd, ns] = new Uint32Array(x.memory.buffer, cnt, 2);
      if (ok) grown(id, nd, ns, x.memory.buffer.slice(out, out + (nd + ns) * STRIDE));
      x.blood_free(out, CC * STRIDE); x.blood_free(cnt, 16);
    };
    const grow = id => {
      if (asked.has(id)) return; asked.add(id);
      const send = () => { if (inline || !workers.length) setTimeout(() => growHere(id), 0); else if (idle.length) idle.pop().postMessage({ creature: id }); else setTimeout(send, 50); };
      send();
    };
    // The player's own kind first, then the rest.
    grow(state()[32 + 1] | 0);
    const creatures = (p, strand, only) => {
      use(p);
      const S = shown();
      for (let i = 0; i < MAXE; i++) {
        const at = i * SHOWN; if (!S[at] || (only && i)) continue;
        let k = kinds[S[at + 1] | 0]; const d = S[at + 9]; if (!k) { grow(S[at + 1] | 0); continue; }
        if (i === 0) { if (fine && fine.id === (S[at + 1] | 0)) k = fine; else refine(S[at + 1] | 0); }
        const keep = (i === 0 || d < 6 ? 1 : d < 14 ? .35 : d < 40 ? .12 : .03) * Math.max(.02, S[at + 2]) * title.body * Q.body * (k === fine ? Q.fine : 1); // title: the body gathers during the spawn
        const n = Math.floor((strand ? k.ns : k.nd) * keep); if (!n) continue;
        gl.uniformMatrix4fv(p.u('uBone[0]'), false, S.subarray(at + 16, at + 16 + 512));
        gl.uniform4f(p.u('uTint'), 3, 3, 3, S[at + 3] * .55);
        gl.uniform4f(p.u('uFx'), S[at + 4], S[at + 5], S[at + 6], S[at + 7]);
        gl.uniform1f(p.u('uThin'), Math.min(6, Math.pow(1 / keep, strand ? .6 : .5))); const one = strand && k === fine; if (strand) gl.uniform1f(p.u('uStep'), one ? 1 : .5); // the fine cloud's strands are short enough to draw as one piece
        gl.bindVertexArray(strand ? k.vb : k.va);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, strand && !one ? 6 : 4, n);
        stats.parts += n; stats.corners += n * (strand && !one ? 6 : 4);
      }
    };

    // Sparks thrown by blows, landings and levelling up.
    const sparks = [];
    const HUES = { 1: [.5, .45, .3], 3: [1, .75, .3], 4: [1, .2, .15], 5: [.7, .5, 1], 6: [.4, 1, .9], 7: [.6, .8, 1], 9: [.5, .45, .3], 11: [.6, .8, 1] };
    const spark = (kind, wx, wy, wz) => {
      const hue = HUES[kind]; if (!hue) return;
      const big = kind === 6 ? 3 : kind === 5 ? 2 : kind === 3 || kind === 4 ? 1 : 0;
      sparks.push({ wx, wy: wy + (big ? .5 : .05), wz, age: 0, hue, n: [14, 90, 260, 500][big], speed: [3, 9, 7, 12][big], life: [.35, .5, .9, 1.6][big], rise: [.2, .3, .6, .9][big], seed: Math.random() * 99 });
      if (sparks.length > 16) sparks.shift();
    };

    const bar = (x0, y0, w, h, fill, hue, seed, n, time, aspect) => {
      gl.uniform4f(bars.u('uBar'), x0, y0, w, h); gl.uniform4f(bars.u('uLook'), fill, time, seed, aspect);
      gl.uniform3fv(bars.u('uHue'), hue); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    };

    const plan = (w, h) => {
      frame++;
      if (title.phase !== 'play') title.present(w, h); // title
      else if (cam.free) x.wilds_view(uniAt, NU * 4, cam.x, cam.y, cam.z, cam.yaw, cam.pitch, w, h, cam.time || 0);
      else {
        x.wilds_present(stateAt, NS, uniAt, NU * 4, shownAt, MAXE * SHOWN, eyeAt, 3, cam.yaw, cam.pitch, cam.reach, w, h);
        const e = new Float64Array(x.memory.buffer, eyeAt, 3); cam.x = e[0]; cam.y = e[1]; cam.z = e[2];
      }
      frustum(uni());
      drawn.length = 0; stats.parts = 0; stats.corners = 0;
      const rs = TILE * 2 ** ROOT, rx = Math.floor(cam.x / rs), rz = Math.floor(cam.z / rs);
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) pick(ROOT, rx + i, rz + j);
      drawn.sort((a, b) => a.d - b.d);
      stats.tiles = drawn.length;
      pump(); if (frame % 120 === 0) sweep();
    };

    const draw = (w, h) => {
      size(w, h); plan(w, h);
      const U = uni(), time = U[35], aspect = w / h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (!cam.free && title.body > 0) { creatures(bodyDiscs, false); creatures(bodyStrands, true); }
      world(discs, false); world(strands, true);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(none);
      use(sea); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false); use(sky); full();
      // UI> the character screen darkens the world and then draws the player's animal again, lit, on top of it.
      if (ui && !cam.free && ui.stage(w, h)) {
        gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LESS); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        creatures(bodyDiscs, false, true); creatures(bodyStrands, true, true);
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.depthMask(false); gl.bindVertexArray(none);
      }
      // <UI
      // Glowing things: weather and sparks add their light on top.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      use(motes); gl.uniform1f(motes.u('uCount'), 5000 * Q.grass); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor(5000 * Q.grass));
      use(bursts);
      for (const s of sparks) {
        gl.uniform4f(bursts.u('uAt'), s.wx - cam.x, s.wy - cam.y, s.wz - cam.z, s.age);
        gl.uniform4f(bursts.u('uHow'), s.speed, s.life, s.rise, s.seed); gl.uniform3fv(bursts.u('uHue'), s.hue);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n);
      }
      title.draw(); // title
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.tex[0].f);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE0);
      // Bars of streaming motes: the player's, then one over each roused creature.
      if (!cam.free && title.hud > 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.tex[0].f); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        use(bars);
        const S = shown(), m = U;
        for (let i = 1; i < MAXE; i++) {
          const at = i * SHOWN; if (S[at] !== 1 || !S[at + 14] || S[at + 9] > 45) continue;
          const px = S[at + 10], py = S[at + 11], pz = S[at + 12];
          const cw = m[3] * px + m[7] * py + m[11] * pz + m[15]; if (cw < .5) continue;
          const cx = (m[0] * px + m[4] * py + m[8] * pz + m[12]) / cw, cy = (m[1] * px + m[5] * py + m[9] * pz + m[13]) / cw;
          const wd = Math.min(.22, 1.1 / cw);
          bar(cx - wd / 2, cy, wd, wd * .09, S[at + 8], [1, .25, .2], 10 + i, 120, time, aspect);
        }
        // UI> the player's own health and stamina, top right, and nothing else.
        gl.viewport(0, 0, w, h);
        if (ui) ui.hud(w, h, U);
        // <UI
        gl.disable(gl.BLEND);
      }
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
      gl.uniform1i(grade.u('tex'), 0); gl.uniform1i(grade.u('glow'), 1); gl.uniform2f(grade.u('size'), w, h); gl.uniform1f(grade.u('time'), time);
      gl.uniform1f(grade.u('hurt'), cam.free || title.phase !== 'play' ? 0 : Math.max(U[100] * .8, U[103], U[96] < .3 ? .35 + .15 * Math.sin(time * 6) : 0)); full();
    };

    // Hands: keyboard and mouse, or a controller.
    const keys = new Set(); let taps = 0, mouseHeld = 0;
    const BIT = { attack: 1, dodge: 2, sprint: 4, jump: 8 };
    const KEY = { KeyJ: 'attack', KeyF: 'attack', Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyQ: 'dodge', KeyK: 'dodge', ControlLeft: 'dodge', KeyE: 'dodge' };
    addEventListener('keydown', e => {
      if (e.repeat) return; keys.add(e.code);
      if (KEY[e.code]) { taps |= BIT[KEY[e.code]]; e.preventDefault(); }
      if (e.code.startsWith('Arrow')) e.preventDefault();
      sound.wake();
    });
    addEventListener('keyup', e => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); mouseHeld = 0; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    let dragged = 0, showStats = location.hash === '#stats';
    // For review: U unlocks every kind, so the wheel can be tried without beating each one first.
    addEventListener('keydown', e => { if (e.code === 'KeyU') state()[13] = 2 ** x.wilds_species() - 4; });
    addEventListener('keydown', e => { if (e.code === 'KeyP') { showStats = !showStats; $('stat').textContent = ''; e.preventDefault(); } });
    canvas.addEventListener('mousedown', e => {
      sound.wake(); canvas.focus();
      if (e.button === 2) { taps |= 2; return; }
      if (document.pointerLockElement !== canvas) {
        // Where the pointer cannot be captured, dragging looks around and a plain click strikes.
        try { const r = canvas.requestPointerLock?.(); if (r && r.catch) r.catch(() => {}); } catch (err) {}
        mouseHeld = 1; dragged = 0; return;
      }
      if (e.button === 0) taps |= 1;
    });
    addEventListener('mouseup', () => { if (mouseHeld && dragged < 6 && document.pointerLockElement !== canvas) taps |= 1; mouseHeld = 0; });
    addEventListener('mousemove', e => {
      dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (document.pointerLockElement !== canvas && !mouseHeld) return;
      cam.yaw -= e.movementX * .0032; cam.pitch = Math.max(-1.25, Math.min(.5, cam.pitch - e.movementY * .0026));
    });
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.reach = Math.max(2.2, Math.min(16, cam.reach * Math.exp(e.deltaY * .001))); }, { passive: false });
    // Touch: left half steers (pushed all the way, it runs), right half looks, a tap on the right strikes.
    // A quick flick up on the right jumps, and flies for as long as that thumb stays down; a flick down dodges.
    const touches = new Map(); let stick = [0, 0], touchHeld = 0;
    canvas.addEventListener('touchstart', e => { sound.wake(); for (const t of e.changedTouches) touches.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, left: t.clientX < innerWidth / 2, at: performance.now(), t0: e.timeStamp }); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        const o = touches.get(t.identifier); if (!o) continue;
        if (o.left) stick = [Math.max(-1, Math.min(1, (t.clientX - o.x0) / 60)), Math.max(-1, Math.min(1, (o.y0 - t.clientY) / 60))];
        else if (o.flick === 8) {}
        else if (!o.flick && e.timeStamp - o.t0 < 200 && Math.abs(t.clientY - o.y0) > 34 && Math.abs(t.clientY - o.y0) > 1.5 * Math.abs(t.clientX - o.x0)) { o.flick = t.clientY < o.y0 ? 8 : 2; taps |= o.flick; if (o.flick === 8) touchHeld |= 8; }
        else { cam.yaw -= (t.clientX - o.x) * .006; cam.pitch = Math.max(-1.25, Math.min(.5, cam.pitch - (t.clientY - o.y) * .005)); }
        o.x = t.clientX; o.y = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const lift = e => { for (const t of e.changedTouches) { const o = touches.get(t.identifier); if (!o) continue; if (o.flick === 8) touchHeld &= ~8; if (o.left) stick = [0, 0]; else if (performance.now() - o.at < 220 && Math.hypot(o.x - o.x0, o.y - o.y0) < 12) taps |= 1; touches.delete(t.identifier); } };
    canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
    let padHeld = 0;
    const hands = dt => {
      let mx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + stick[0], mz = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0) + stick[1];
      let held = touchHeld | (Math.hypot(stick[0], stick[1]) > .97 ? 4 : 0);
      for (const [code, name] of Object.entries(KEY)) if (keys.has(code)) held |= BIT[name];
      const turn = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), tilt = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
      cam.yaw -= turn * dt * 2.2; cam.pitch = Math.max(-1.25, Math.min(.5, cam.pitch + tilt * dt * 1.4));
      for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
        if (!g || !g.connected) continue;
        const dead = v => Math.abs(v) < .15 ? 0 : v, b = i => g.buttons[i] && g.buttons[i].pressed;
        mx += dead(g.axes[0] || 0); mz -= dead(g.axes[1] || 0);
        cam.yaw -= dead(g.axes[2] || 0) * dt * 3; cam.pitch = Math.max(-1.25, Math.min(.5, cam.pitch - dead(g.axes[3] || 0) * dt * 2));
        let now = (b(2) || b(7) ? 1 : 0) | (b(1) || b(5) ? 2 : 0) | (b(10) || b(6) ? 4 : 0) | (b(0) ? 8 : 0);
        held |= now; if (now) sound.wake();
        break;
      }
      return [Math.max(-1, Math.min(1, mx)), Math.max(-1, Math.min(1, mz)), held];
    };

    // Sound: every wave is synthesised by Blood, then handed to the browser to play.
    const sound = (() => {
      let ctx = null, bank = {}, wind = null, tune = null, master = null;
      const make = id => {
        const rate = ctx.sampleRate, cap = rate * 40, at = alloc(cap * 4);
        const n = x.wilds_sound(id, at, cap, rate);
        if (!n) { x.blood_free(at, cap * 4); return null; }
        const b = ctx.createBuffer(1, n, rate); b.copyToChannel(new Float32Array(x.memory.buffer, at, n), 0);
        x.blood_free(at, cap * 4); return b;
      };
      const begin = (b, gain) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = gain; s.connect(g).connect(master); s.start(); return g; };
      // Long pieces are made off the main thread when there is a worker to make them.
      const loops = {};
      heard = m => { const b = ctx.createBuffer(1, m.wave.length, ctx.sampleRate); b.copyToChannel(m.wave, 0); loops[m.sound](b); };
      const loop = (id, gain, got) => {
        loops[id] = b => got(begin(b, gain));
        const send = () => { if (idle.length) idle.pop().postMessage({ sound: id, rate: ctx.sampleRate }); else setTimeout(send, 100); };
        if (workers.length) send(); else setTimeout(() => { const b = make(id); if (b) loops[id](b); }, 200);
      };
      return {
        wake() {
          if (ctx || !x.wilds_sound) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
          try {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            master = ctx.createGain(); master.gain.value = .8; master.connect(ctx.destination);
            for (let id = 1; id <= 11; id++) bank[id] = make(id);
            bank[14] = make(14);
            loop(12, 0, g => wind = g); loop(13, .34, g => tune = g);
          } catch (e) { console.error('sound', e); ctx = null; }
        },
        play(id, gain = 1, rate = 1, pan = 0) {
          if (!ctx || !bank[id]) return;
          const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank[id]; s.playbackRate.value = rate; g.gain.value = gain;
          if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g).connect(p).connect(master); } else s.connect(g).connect(master);
          s.start();
        },
        air(level) { if (wind) wind.gain.setTargetAtTime(level, ctx.currentTime, .5); },
      };
    })();

    const events = () => {
      const S = state(), n = S[4] | 0, base = 32 + MAXE * 30, px = S[32 + 2], pz = S[32 + 4];
      const rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
      for (let i = 0; i < n; i++) {
        const k = S[base + i * 4], ex = S[base + i * 4 + 1], ey = S[base + i * 4 + 2], ez = S[base + i * 4 + 3];
        const d = Math.hypot(ex - px, ez - pz), gain = 1 / (1 + d * .12), pan = d > .5 ? ((ex - px) * rx + (ez - pz) * rz) / d * Math.min(1, d / 6) : 0;
        if (ui && ui.event(k, ex, ey, ez)) continue; // UI> a change of creature has its own sparks and sound <UI
        // A change of creature (12) borrows the level-up sparks and the dodge's rush of air for now.
        spark(k === 12 ? 6 : k, ex, ey, ez);
        sound.play(k === 12 ? 7 : k, gain * (k === 1 ? .35 : 1), .92 + Math.random() * .16, pan);
      }
    };

    // UI> the heads-up display and the menus live in host/ui.js.
    if (typeof WildsUI === 'function') ui = WildsUI({ gl, x, alloc, canvas, cam, sound, sparks, uni, state, stateAt, NS, kinds, draw, grow });
    // <UI
    // For tests and screenshots: place the camera, wait for the world, take a still.
    window.wilds = {
      title, ui, net,
      sound, cam, Q, tiles, state, shown, kinds, stats: () => ({ ...stats, live, mb: bytesLive / 1e6, queue: queue.length }),
      height: (a, b) => x.wilds_height(a, b),
      swap: k => x.wilds_swap(stateAt, NS, k), grow, small,
      step: (n, mx, mz, buttons) => { for (let i = 0; i < n; i++) x.wilds_step(stateAt, NS, mx, mz, cam.yaw, i ? buttons & ~3 : buttons, 1 / 60); },
      settle: async (w, h) => { for (let i = 0; i < 8000; i++) { plan(w, h); if (!queue.length && idle.length === workers.length && i > 3) return i; await new Promise(r => setTimeout(r, 4)); } return -1; },
      shot(w, h) { canvas.width = w; canvas.height = h; draw(w, h); return canvas.toDataURL('image/png'); },
    };
    if (location.hash === '#hold') { note.remove(); window.wilds.held = true; window.wilds.ready = true; return; }

    // title: the hint waits until play begins.
    const hint = () => {
      $('help').textContent = small ? 'Left thumb moves, pushed far it runs. Right thumb looks, tap strikes, double tap is your special move, flick up jumps or flies, flick down dodges. Hold the bars top right to change animal, tap them for your animal.' : 'Click to take control. WASD move, mouse looks, Shift runs, Space jumps, left click strikes, right click or Q dodges. Hold Tab to change animal, C shows your animal. A controller works too.';
      setTimeout(() => { $('help').style.transition = 'opacity 2s'; $('help').style.opacity = 0; }, 14000);
    };
    if (title.phase === 'play') hint(); else title.onplay = hint;
    let ema = 16, trial = null, rest = 0, failed = 0, calm = 0, drops = 0; const top = { ...Q };
    let last = 0, lag = 0, slow = 0, quick = 0, seen = 0, flashWas = 0, shownFps = 0, frames = 0, since = 0;
    const tick = now => {
      requestAnimationFrame(tick);
      const gap = Math.min(250, now - last), dt = Math.min(.1, gap / 1000); last = now;
      let [mx, mz, held] = hands(dt);
      // title: the game stands still until the spawn has landed.
      title.tick(dt);
      // UI> the menus take the hands while they are open, and hush the world (button bit 16).
      if (ui) { const g = ui.frame(dt, mx, mz, held | (taps & 15)); mx = g[0]; mz = g[1]; if (g[2] !== (held | (taps & 15))) { held = g[2]; taps = 0; } }
      // <UI
      if (title.phase !== 'play') { taps = 0; lag = 0; } else { lag += dt; net.tick(performance.now()); }
      while (lag >= 1 / 60) {
        x.wilds_step(stateAt, NS, mx, mz, cam.yaw, held | (taps & 15), 1 / 60); taps = 0; lag -= 1 / 60;
        events();
      }
      for (const s of sparks) s.age += dt;
      while (sparks.length && sparks[0].age > 2) sparks.shift();
      // Trade grass and land detail, then resolution, for a steady frame rate. Each step down is a trial:
      // if frames do not get shorter, something else sets the pace (a browser's frame cap, a hidden tab),
      // so the step is taken back and the ladder rests.
      ema += (Math.min(gap, 100) - ema) * .05;
      if (++seen > 240) {
        if (trial) {
          if (--trial.left <= 0) {
            if (ema > trial.was * .93) { Q.grass = trial.grass; Q.split = trial.split; Q.scale = trial.scale; Q.fine = trial.fine; rest = Math.min(3600, 300 * ++failed * failed); }
            else { failed = 0; calm = 3600 * ++drops; } // a step that helped is not undone again soon
            trial = null; slow = 0;
          }
        } else if (rest > 0) rest--;
        else {
          // The smoothed gap is judged, not each frame: a screen that alternates 17 and 33 ms is slow too.
          slow = ema > 18.2 ? slow + 1 : Math.max(0, slow - 1); quick = ema < 17.5 && --calm < 0 ? quick + 1 : 0;
          if (slow > 20) {
            trial = { was: ema, left: 90, grass: Q.grass, split: Q.split, scale: Q.scale, fine: Q.fine };
            if (Q.grass > .55) Q.grass *= .8; else if (Q.split > .85) Q.split *= .9; else if (Q.grass > .3) Q.grass *= .8; else if (Q.fine > .5) Q.fine *= .75; else if (Q.scale > .6) Q.scale *= .85; else trial = null;
            slow = 0;
          }
          if (quick > 600) { if (Q.split < top.split) Q.split = Math.min(top.split, Q.split * 1.07); else if (Q.grass < top.grass) Q.grass = Math.min(top.grass, Q.grass * 1.1); else if (Q.fine < 1) Q.fine = Math.min(1, Q.fine * 1.15); else if (Q.scale < top.scale) Q.scale = Math.min(top.scale, Q.scale * 1.08); quick = 0; }
        }
      }
      const r = Math.min(2, devicePixelRatio || 1) * Q.scale;
      const w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      draw(w, h);
      const U = uni();
      sound.air(.05 + .22 * U[39]);
      if (U[51] > .5 && flashWas <= .5) sound.play(14, .7, .8 + Math.random() * .3);
      flashWas = U[51];
      frames++; since += gap;
      if (since > 500) { shownFps = Math.round(frames * 1000 / since); frames = 0; since = 0; stats.fps = shownFps;
        if (showStats) $('stat').textContent = `Lv ${U[99] | 0}   ${shownFps} fps\n${(stats.parts / 1e6).toFixed(2)}M particles  ${stats.tiles} tiles  ${(stats.corners / 1e6).toFixed(1)}M corners\nquality ${Math.round(Q.scale * 100)}/${Math.round(Q.grass * 100)}/${Math.round(Q.split * 100)}/${Math.round(Q.fine * 100)}`; }
      if (frame === 3) { note.style.opacity = 0; window.wilds.ready = true; }
    };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
    requestAnimationFrame(tick);
  } catch (e) { console.error(e); fail('The world could not be drawn: ' + e.message); }
})();
