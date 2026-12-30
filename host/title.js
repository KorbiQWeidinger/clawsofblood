// The title screen and the spawn that follows it. All of its artwork and timing live in title.blood;
// this carries its particles and numbers to WebGL and tells the game when play may begin.
//
// title.phase is 'title', then 'spawn', then 'play'. title.hud and title.body run from 0 to 1 as the
// HUD and the player's creature should appear.
const Title = env => {
  const { gl, x, alloc, cam, canvas } = env;
  const me = { phase: 'play', hud: 1, body: 1, t: 0, s: -1, flash: 0, gain: 1 };
  me.sample = () => {}; me.present = () => {}; me.draw = () => {}; me.tick = () => {}; me.start = () => {};
  if (!x.wilds_title_cloud) return me;

  const F = 8, counts = new Uint32Array(6);
  let parts = null, prog = null, goals = null, goalOf = -1;
  const samples = [];
  const TT = 64, ttAt = alloc(TT * 4);
  const tt = () => new Float32Array(x.memory.buffer, ttAt, TT);

  const build = () => {
    const text = id => { const at = alloc(32768), n = x.wilds_title_shader(id, at, 32768), s = new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, n)); x.blood_free(at, 32768); return s; };
    const p = gl.createProgram();
    for (const [kind, id] of [[gl.VERTEX_SHADER, 0], [gl.FRAGMENT_SHADER, 1]]) {
      const s = gl.createShader(kind); gl.shaderSource(s, text(id)); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('title shader ' + id + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('title link: ' + gl.getProgramInfoLog(p));
    const at = {};
    prog = { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };

    const cap = 420000, out = alloc(cap * F * 4), cnt = alloc(24);
    if (!x.wilds_title_cloud(out, cap * F, cnt, 6, env.stateAt, env.NS)) throw Error('title cloud is too large');
    counts.set(new Uint32Array(x.memory.buffer, cnt, 6));
    const [veins, sparks, motes, stars, boltN, shapes] = counts;
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer, out, (veins + sparks + motes + stars + boltN * shapes) * F), gl.STATIC_DRAW);
    x.blood_free(out, cap * F * 4); x.blood_free(cnt, 24);
    goals = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, goals); gl.bufferData(gl.ARRAY_BUFFER, veins * 32, gl.DYNAMIC_DRAW);
    const layout = (first, withGoals) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, F * 4, first * F * 4 + i * 16); gl.vertexAttribDivisor(i, 1); }
      if (withGoals) {
        gl.bindBuffer(gl.ARRAY_BUFFER, goals);
        for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
      }
      return a;
    };
    let at0 = 0; const next = n => { const a = at0; at0 += n; return a; };
    parts = {
      veins: { va: layout(next(veins), true), n: veins }, sparks: { va: layout(next(sparks)), n: sparks },
      motes: { va: layout(next(motes)), n: motes }, stars: { va: layout(next(stars)), n: stars }, bolts: [],
    };
    for (let k = 0; k < shapes; k++) parts.bolts.push({ va: layout(next(boltN)), n: boltN });
    gl.bindVertexArray(null);
  };

  // A creature's particles in its rest pose arrive here once it has grown; the veins gather into them.
  me.sample = (id, nd, ns, buf) => {
    const n = nd + ns, take = Math.min(n, 120000), f = new Float32Array(buf), b = new Uint8Array(buf);
    const out = new Float32Array(take * 8);
    for (let i = 0; i < take; i++) {
      const j = Math.floor(i * n / take), o = j * 32;
      out[i * 8] = f[j * 8]; out[i * 8 + 1] = f[j * 8 + 1]; out[i * 8 + 2] = f[j * 8 + 2]; out[i * 8 + 3] = b[o + 29];
      out[i * 8 + 4] = b[o + 20] / 255; out[i * 8 + 5] = b[o + 21] / 255; out[i * 8 + 6] = b[o + 22] / 255; out[i * 8 + 7] = b[o + 28] / 255;
    }
    samples[id] = out; if (goalOf === id) goalOf = -1;
  };
  const kindNow = () => env.state()[32 + 1] | 0;
  const aim = () => {
    const id = kindNow(), from = samples[id]; if (!from || !parts) return false;
    if (goalOf === id) return true;
    const n = parts.veins.n, m = from.length / 8, all = new Float32Array(n * 8);
    // Neighbours along a vein go to scattered places on the body, so the whole of it fills in at once.
    for (let i = 0; i < n; i++) { const j = (Math.imul(i, 2654435761) >>> 0) % m; all.set(from.subarray(j * 8, j * 8 + 8), i * 8); }
    gl.bindBuffer(gl.ARRAY_BUFFER, goals); gl.bufferSubData(gl.ARRAY_BUFFER, 0, all);
    goalOf = id; return true;
  };

  let wanted = false, struck = -1, landed = false;
  const begin = () => {
    if (me.phase !== 'title' || !aim()) return;
    me.phase = 'spawn'; me.s = 0; wanted = false; landed = false;
    env.sound().wake(); env.sound().play(14, 1, .9);
  };
  me.start = () => { if (me.phase === 'title') { wanted = true; env.sound().wake(); begin(); } };

  me.present = (w, h) => {
    x.wilds_title_present(env.stateAt, env.NS, env.uniAt, env.NU * 4, env.shownAt, env.shownLen, env.eyeAt, 3, ttAt, TT, me.t, me.s, cam.yaw, cam.pitch, cam.reach, w, h);
    const e = new Float64Array(x.memory.buffer, env.eyeAt, 3); cam.x = e[0]; cam.y = e[1]; cam.z = e[2];
    const T = tt(); me.flash = T[10]; me.body = T[21]; me.hud = T[22]; me.over = T[23] > 0;
  };

  // Drawn with the other glowing things: light is added on top of the world.
  me.draw = () => {
    if (me.phase === 'play' || !parts) return;
    const T = tt();
    env.use(prog);
    gl.uniform4fv(prog.u('T[0]'), T.subarray(0, 24));
    gl.uniform1f(prog.u('uGain'), me.gain);
    const run = (part, mode) => { gl.uniform1i(prog.u('uMode'), mode); gl.bindVertexArray(part.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, part.n); };
    run(parts.stars, 3); run(parts.motes, 2);
    if (me.s >= 0) gl.uniformMatrix4fv(prog.u('uBone[0]'), false, env.shown().subarray(16, 16 + 512));
    run(parts.veins, 0);
    if (T[8] >= 0 && T[8] < 2.4 && me.s < 3) run(parts.sparks, 1);
    for (let k = 0; k < 4; k++) {
      const top = T.subarray(24 + k * 8, 28 + k * 8), foot = T.subarray(28 + k * 8, 32 + k * 8);
      if (top[3] < 0 || top[3] > 1.4) continue;
      gl.uniform4f(prog.u('uBolt[0]'), top[0], top[1], top[2], top[3]);
      gl.uniform4f(prog.u('uBolt[1]'), foot[0], foot[1], foot[2], k === 1 ? .55 : 1);
      run(parts.bolts[Math.min(parts.bolts.length - 1, foot[3] | 0)], 4);
    }
    gl.bindVertexArray(null);
  };

  // Enter, A, a controller's A button, a touch or a click begins the game.
  addEventListener('keydown', e => { if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyA' || e.code === 'Space')) me.start(); });
  canvas.addEventListener('touchstart', () => me.start(), { passive: true });
  canvas.addEventListener('mousedown', () => me.start());

  me.tick = dt => {
    if (me.phase === 'play') return;
    me.t += dt;
    if (me.phase === 'title') {
      for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.connected && g.buttons[0] && g.buttons[0].pressed) me.start();
      if (wanted) begin();
      // Thunder with each bolt, once sound is allowed.
      const lub = tt()[8];
      if (lub >= 0 && lub < struck) env.sound().play(14, .5, .8 + Math.random() * .25);
      struck = lub;
      return;
    }
    me.s += dt;
    if (me.s >= 3 && !landed) { landed = true; env.sound().play(6, .8, 1); env.sound().play(9, .9, .8); }
    if (me.over) { me.phase = 'play'; me.hud = 1; me.body = 1; x.wilds_title_done(env.stateAt, env.NS, me.t); if (me.onplay) me.onplay(); }
  };

  // For tests: show the title at time t, or the spawn s seconds in.
  me.show = (t, s = -1) => { me.t = t; me.s = s; me.phase = s >= 0 ? 'spawn' : 'title'; if (s >= 0) aim(); };

  try { build(); } catch (e) { console.error(e); return me; }
  if (location.hash !== '#hold') { me.phase = 'title'; me.hud = 0; me.body = 0; }
  return me;
};
