// The game page: Hoozap flying in Voltwood. The forest draws itself (biomes/voltwood/host.ts) and asks `Flyer`, made
// here, for the camera and for Hoozap. Everything that happens is calculated in Blood: play/root.blood moves him, his
// joints and the camera. This file hands over the controls and carries his mesh and numbers to the graphics card.

interface Window {
  /** For pictures and tests, with #hold in the address. */
  flight: {
    ready: boolean;
    start(x: number, y: number, z: number, yaw: number): void;
    fly(seconds: number, wish?: Partial<Asked>): Record<string, number>;
    picture(w: number, h: number, around?: { yaw: number; up: number; far: number; wide?: number }): Promise<string>;
  };
}

(() => {
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, hint = $('hint');
  const load = async <M extends BloodModule>(file: string) => {
    const x = (await WebAssembly.instantiate(await (await fetch(`${BASE}${file}?${MARK}`)).arrayBuffer(), {})).instance.exports as unknown as M;
    x.__wasm_call_ctors?.(); return x;
  };
  const room = <A>(m: BloodModule, bytes: number) => { const p = m.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
  const modules = Promise.all([load<PlayModule>('play.wasm'), load<HoozapModule>('hoozap.wasm')]);

  // Short words at the start and when another device is picked up. The menu has the whole list.
  const HINTS: Record<Device, string> = {
    keys: 'Space beats the wings, the arrow keys steer, Shift dives. Esc shows all controls.',
    touch: 'Left thumb steers. Hold the right thumb to beat the wings, pull it down to dive.',
    pad: 'Left stick steers, A beats the wings, B dives. Options shows all controls.',
  };
  let quiet = 0, started = false;
  const tell = (d: Device) => { if (!started) return; hint.textContent = HINTS[d]; hint.style.opacity = '1'; clearTimeout(quiet); quiet = setTimeout(() => { hint.style.opacity = '0'; }, 7000); };
  const controls = Controls(canvas, tell); Menu.begin(controls, { again: () => start(...HOME) });

  const HOME = [0, 17, 34, 0] as const, VIEW = 104, REACH = 44, LIFTS = 64, DUST = 220, STREAKS = 90;
  const cam = { x: 0, y: 17, z: 38, yaw: 0, pitch: 0, step: (dt: number, now: number) => { Menu.step(); const front = Menu.front(dt); move(Menu.isOpen || front || !started ? null : controls.asked(dt), dt, now, front); } };
  let x: PlayModule, id = 0n, start: (a: number, b: number, c: number, yaw: number) => void = () => {}, forest: Forest.Ground;
  const seen = new Float32Array(4);
  let v = new Float32Array(VIEW), drift = [0, 0], breeze = .4, beating = false, wood = [1e9, 1e9];
  let viewAt: At<Float32Array>, camAt: At<Float64Array>, woodAt: At<Float64Array>, liftAt: At<Float32Array>;
  const aspect = () => canvas.width / Math.max(1, canvas.height);
  const see = (high: number) => {
    if (!x.play_see(id, high, viewAt, VIEW, camAt, 5)) throw Error('the flight is gone');
    v.set(new Float32Array(x.memory.buffer, viewAt, VIEW)); const at = new Float64Array(x.memory.buffer, camAt, 5); [cam.x, cam.y, cam.z, cam.yaw, cam.pitch] = at;
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5); seen.set([bx - cam.x, by - cam.y, bz - cam.z, 1.9]);
  };
  // The other players, from the network to the picture.
  const OTHERS = 24, BODY = 64; let others = 0n, newsAt: At<Float64Array>, bodyAt: At<Float32Array>, looksAt: At<Uint32Array>, look = 0;
  let birds: { seed: number; numbers: Float32Array }[] = [];
  const meet = (dt: number, high: number) => {
    if (!Together.on && !birds.length) return;
    const at = new Float64Array(x.memory.buffer, camAt, 5); x.play_where(id, camAt, 5); const [a, b, c] = at;
    if (x.play_form(id, Menu.isOpen ? 1 : 0, looksAt, 3)) Together.fly({ x: a, y: b, z: c }, look, new Uint32Array(x.memory.buffer, looksAt, 3));
    const news = Together.news(); new Float64Array(x.memory.buffer, newsAt, news.length).set(news); x.play_others_step(others, newsAt, news.length, dt);
    const n = x.play_others_see(others, id, high, bodyAt, OTHERS * BODY, looksAt, OTHERS), all = new Float32Array(x.memory.buffer as ArrayBuffer, bodyAt, n * BODY).slice(), seeds = new Uint32Array(x.memory.buffer, looksAt, n);
    birds = Array.from(seeds, (seed, i) => ({ seed, numbers: all.subarray(i * BODY, (i + 1) * BODY) }));
  };
  const WOODS = 400;
  const move = (w: Asked | null, dt: number, now: number, front: ReturnType<typeof Menu.front> = null) => {
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5);
    // The trees and stones around him, whenever he has gone some way.
    if (Math.abs(bx - wood[0]) > 12 || Math.abs(bz - wood[1]) > 12) {
      wood = [bx, bz]; const all = forest.near(bx, bz, REACH).filter(p => Math.abs(p.x - bx) < REACH + 12 && Math.abs(p.z - bz) < REACH + 12).slice(0, WOODS);
      new Float64Array(x.memory.buffer, woodAt, all.length * 7).set(all.flatMap(p => [p.x, p.y, p.z, p.shape, p.turn, p.size, p.beat])); x.play_wood(id, woodAt, all.length * 7);
    }
    // While the menu shows him the camera is at his front.
    if (front) x.play_front(id, front.k, front.x, front.y, front.wide, front.high, dt, aspect());
    if (w) x.play_fly(id, w.turn, w.climb, w.flap, w.dive, w.lookX, w.lookY, dt, now, aspect());
    see(canvas.height); meet(dt, canvas.height);
    // Each wing beat is a gust for whatever hangs around him.
    if (v[103] > .5 && !beating) forest.push(bx, by - 1, bz, 1.6); beating = v[103] > .5 && v[100] < .9;
    breeze = window.voltwood?.wind() ?? breeze; drift = [(drift[0] + dt * breeze * 2.06) % 56, (drift[1] + dt * breeze * 1.22) % 56];
    Rings.set('stamina', { part: v[95], worn: v[96] > .5 });
  };

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  let solid = (_clock: number) => 0, light = (_clock: number) => {};
  const open = async (f: Forest.Ground) => {
    forest = f; const gl = f.gl; let owl: HoozapModule; [x, owl] = await modules;
    viewAt = room(x, VIEW * 4); camAt = room(x, 40); woodAt = room(x, WOODS * 56); liftAt = room(x, LIFTS * 24);
    others = x.play_others(); newsAt = room(x, 64 * 80); bodyAt = room(x, OTHERS * BODY * 4); looksAt = room(x, OTHERS * 4);
    // He costs about a hundred thousand triangles, so on a phone the forest gives up some of its own.
    if (f.small) f.Q.detail = .5;

    const TEXT = 65536, textX = room<Uint8Array>(x, TEXT), textO = room<Uint8Array>(owl, TEXT);
    const program = (vs: string, fs: string) => {
      const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
      for (const [t, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(t)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link');
      return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
    };
    // Making the text may move the memory, so its buffer is only looked up afterwards.
    const read = (m: BloodModule, at: number, n: number) => new TextDecoder().decode(new Uint8Array(m.memory.buffer, at, n));
    const own = (i: number) => { const n = x.play_shader(i, textX, TEXT); return read(x, textX, n); }, coat = (i: number) => { const n = owl.hoozap_shader(i, textO, TEXT); return read(owl, textO, n); };
    const air = program(own(0), own(1)), bird = program(coat(0), coat(1));

    // The bird's mesh, as creatures/hoozap/host.ts reads it.
    const buffer = (kind: number, data: ArrayBufferView<ArrayBuffer>) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, data, gl.STATIC_DRAW); };
    const seed = Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get('hoozap')) || 0));
    const CAP = 1500000, WORDS = 8, meshAt = room<Uint32Array>(owl, CAP * 4), countAt = room<Uint32Array>(owl, 12), kinAt = room<Float32Array>(owl, 112);
    if (!owl.hoozap_build(seed, meshAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
    const [nv, ni, nh] = new Uint32Array(owl.memory.buffer, countAt, 3);
    owl.hoozap_traits(seed, -1, kinAt, 28); const kin = new Float32Array(owl.memory.buffer, kinAt, 28).slice();
    const body = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(body);
    buffer(gl.ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt, nv * WORDS));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt + nv * WORDS * 4, ni + nh));
    const part = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    part(0, 3, gl.FLOAT, false, 0); part(1, 3, gl.BYTE, true, 12); part(2, 3, gl.UNSIGNED_SHORT, true, 16); part(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); part(5, 2, gl.UNSIGNED_BYTE, true, 26); part(6, 2, gl.UNSIGNED_SHORT, true, 28);
    const dust = gl.createVertexArray(), spots = gl.createBuffer(); gl.bindVertexArray(dust); gl.bindBuffer(gl.ARRAY_BUFFER, spots);
    for (const [i, n, off] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, off); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    start = (a, b, c, yaw) => { const old = id; id = x.play_start(a, b, c, yaw, aspect()); if (!id) { id = old; throw Error('no room for a flight'); } if (old) x.play_end(old); wood = [1e9, 1e9]; };
    start(...HOME); see(canvas.height);

    look = seed;
    // The other players wear their own colours. Until many Hoozaps can be drawn cheaply they borrow the shape of this one.
    const coats = new Map([[seed, kin]]), coatOf = (n: number) => { let k = coats.get(n); if (!k) { owl.hoozap_traits(n, -1, kinAt, 28); k = new Float32Array(owl.memory.buffer, kinAt, 28).slice(); if (coats.size > 60) coats.clear(); coats.set(n, k); } return k; };
    const pose = (n: Float32Array, k: Float32Array, t: number) => { gl.uniform4fv(bird.u('U'), n.subarray(0, 32)); gl.uniform4fv(bird.u('rig'), n.subarray(32, 60)); gl.uniform3fv(bird.u('turn'), n.subarray(60, 63)); gl.uniform4fv(bird.u('kin'), k); gl.uniform3f(bird.u('pulse'), t, 0, blink(t)); };
    const flock = (first: number, many: number, t: number) => { for (const [i, b] of birds.entries()) { pose(b.numbers, coatOf(b.seed), t + 1.7 * (i + 1)); gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, first * 4); } };
    solid = clock => {
      const t = clock % 1000;
      gl.useProgram(bird.p); gl.uniform1f(bird.u('scene'), .86); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
      gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35);
      gl.uniform1f(bird.u('surge'), 0); gl.uniform2f(bird.u('gaze'), 0, 0);
      gl.bindVertexArray(body); flock(0, ni, t); gl.uniform1f(bird.u('surge'), surge(t)); pose(v.subarray(16, 80), kin, t); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); return (ni + nh) / 3 * (1 + birds.length);
    };
    // Light is added after the sky: the shine of his feathers, dust in rising air, streaks in the wind.
    light = clock => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(bird.p); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4); flock(ni, nh, clock % 1000);
      const wrap = (a: number, b: number) => (a % b + b) % b;
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, v.subarray(0, 16)); gl.uniform4f(air.u('eye'), wrap(cam.x, 56), wrap(cam.y, 36), wrap(cam.z, 56), clock % 1000); gl.uniform4f(air.u('drift'), drift[0], drift[1], breeze, 0);
      const n = x.play_lifts(id, liftAt, LIFTS * 6); gl.uniform1i(air.u('kind'), 0);
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, liftAt, n * 6), gl.DYNAMIC_DRAW); gl.bindVertexArray(dust); gl.drawArraysInstanced(gl.TRIANGLES, 0, DUST * 6, n); }
      gl.uniform1i(air.u('kind'), 1); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, STREAKS * 6); gl.bindVertexArray(null); gl.disable(gl.BLEND);
    };
  };

  const sign = (a: number) => `${a < -.05 ? '−' : '+'}${Math.abs(a).toFixed(1)}`;
  window.Flyer = {
    cam, open, seen,
    view(U, w, h) { x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, 0, w / h); see(h); U.set(v.subarray(0, 16), 0); U.set(v.subarray(80, 92), 20); },
    solid: clock => solid(clock), light: clock => light(clock),
    lines: () => [`flight     ${Math.round(v[92] * 3.6)} km/h, ${v[99].toFixed(0)} m high`, `           ${sign(v[93])} m/s${v[94] > .8 ? ' in rising air' : ''}`],
    ready() { started = true; window.flight.ready = true; $('hud').hidden = false; tell(controls.device); void land(); },
  };
  // Together: right away when he has said yes before, next to his friend when he comes by an invite.
  const land = async () => {
    if (Together.invited && !Together.agreed) Menu.open('together');
    if (Together.agreed) void Together.join();
    if (Together.invited) { while (!Together.on) await new Promise(f => setTimeout(f, 200)); const at = await Together.landing(); if (at) start(at.x, at.y, at.z, at.yaw); }
    Together.enter();
  };
  let held = 0;
  window.flight = {
    ready: false,
    start(...a) { start(...a); },
    fly(seconds, w = {}) {
      for (let i = 0; i < Math.round(seconds * 60); i++) { held += 1 / 60; move({ turn: 0, climb: 0, flap: 0, dive: 0, lookX: 0, lookY: 0, ...w }, 1 / 60, held); }
      window.voltwood!.clock = held; x.play_where(id, camAt, 5); const [a, b, c, yaw] = new Float64Array(x.memory.buffer, camAt, 5);
      return { x: a, y: b, z: c, yaw, speed: v[92], rise: v[93], air: v[94], stamina: v[95], height: v[99], touched: v[101], swerve: v[102] };
    },
    async picture(w, h, a) {
      canvas.width = w; canvas.height = h; x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, held, w / h); if (a) x.play_turn_camera(id, a.yaw, a.up, a.far, a.wide ?? .35);
      else { const f = Menu.front(9); if (f) x.play_front(id, f.k, f.x, f.y, f.wide, f.high, 1, w / h); }
      see(h);
      const forest = window.voltwood!; await forest.settle(w, h); return forest.shot(w, h);
    },
  };
})();
