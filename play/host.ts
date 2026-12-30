// The game page: Hoozap flying in Voltwood. The forest draws itself (biomes/voltwood/host.ts) and asks `Flyer`, made
// here, for the camera and for Hoozap. Everything that happens is calculated in Blood: play/root.blood moves him, his
// joints and the camera. This file hands over the controls and carries his mesh and numbers to the graphics card.

interface Window {
  /** For pictures and tests, with #hold in the address. */
  flight: {
    ready: boolean;
    start(x: number, y: number, z: number, yaw: number): void;
    fly(seconds: number, wish?: Partial<Asked>): Record<string, number>;
    /** A moment on the way in: stage 0 is the title, 1 the journey, 2 the birth at a place. */
    title(w: number, h: number, stage: number, t: number, at?: [number, number, number, number]): Promise<string>;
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
  let quiet = 0, started = false, clock = 0;
  const tell = (d: Device) => { if (!started) return; hint.textContent = HINTS[d]; hint.style.opacity = '1'; clearTimeout(quiet); quiet = setTimeout(() => { hint.style.opacity = '0'; }, 7000); };
  const controls = Controls(canvas, tell); Menu.begin(controls);

  // The page for trying his moves is this one too, but without the title.
  const TRY = BASE !== './', shown = () => { started = true; $('hud').hidden = false; tell(controls.device); };
  // How he leaves the place he was born at: up and ahead, where spawn.blood has found the way free.
  const LEAVE: Asked = { turn: 0, climb: .7, flap: 1, dive: 0, lookX: 0, lookY: 0 };
  const HOME = [0, 17, 34, 0] as const, VIEW = 104, REACH = 44;
  const cam = { x: 0, y: 17, z: 38, yaw: 0, pitch: 0, step: (dt: number, now: number) => { if (Title.step(dt)) return; Menu.step(); const front = Menu.front(dt); move(Menu.isOpen || front || !started ? null : controls.asked(dt), dt, now, front); } };
  let x: PlayModule, id = 0n, start: (a: number, b: number, c: number, yaw: number) => void = () => {}, forest: Forest.Ground;
  const seen = new Float32Array(4);
  let v = new Float32Array(VIEW), beating = false, wood = [1e9, 1e9];
  let viewAt: At<Float32Array>, camAt: At<Float64Array>, woodAt: At<Float64Array>;
  const aspect = () => canvas.width / Math.max(1, canvas.height);
  const see = (high: number) => {
    if (!x.play_see(id, high, viewAt, VIEW, camAt, 5)) throw Error('the flight is gone');
    v.set(new Float32Array(x.memory.buffer, viewAt, VIEW)); const at = new Float64Array(x.memory.buffer, camAt, 5); [cam.x, cam.y, cam.z, cam.yaw, cam.pitch] = at;
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5); seen.set([bx - cam.x, by - cam.y, bz - cam.z, 1.9]);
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
    see(canvas.height);
    // Each wing beat is a gust for whatever hangs around him.
    if (v[103] > .5 && !beating) forest.push(bx, by - 1, bz, 1.6); beating = v[103] > .5 && v[100] < .9;
    Rings.set('stamina', { part: v[95], worn: v[96] > .5 });
  };

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  let solid = (_clock: number) => 0, light = () => {};
  const open = async (f: Forest.Ground) => {
    forest = f; const gl = f.gl; let owl: HoozapModule; [x, owl] = await modules;
    viewAt = room(x, VIEW * 4); camAt = room(x, 40); woodAt = room(x, WOODS * 56);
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
    const bird = program(coat(0), coat(1)), half = program(coat(0), coat(1).replace(/(#version.*\n)/, '$1#define BORN\n'));

    // The bird's mesh, as creatures/hoozap/host.ts reads it.
    const buffer = (kind: number, data: ArrayBufferView<ArrayBuffer>) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, data, gl.STATIC_DRAW); };
    const seed = Collection.worn();
    const CAP = 1500000, WORDS = 8, meshAt = room<Uint32Array>(owl, CAP * 4), countAt = room<Uint32Array>(owl, 12), kinAt = room<Float32Array>(owl, 112);
    if (!owl.hoozap_build(seed, meshAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
    const [nv, ni, nh] = new Uint32Array(owl.memory.buffer, countAt, 3);
    owl.hoozap_traits(seed, -1, kinAt, 28); const kin = new Float32Array(owl.memory.buffer, kinAt, 28).slice();
    const body = gl.createVertexArray(); gl.bindVertexArray(body);
    buffer(gl.ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt, nv * WORDS));
    buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(owl.memory.buffer as ArrayBuffer, meshAt + nv * WORDS * 4, ni + nh));
    const part = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    part(0, 3, gl.FLOAT, false, 0); part(1, 3, gl.BYTE, true, 12); part(2, 3, gl.UNSIGNED_SHORT, true, 16); part(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); part(5, 2, gl.UNSIGNED_BYTE, true, 26); part(6, 2, gl.UNSIGNED_SHORT, true, 28);
    gl.bindVertexArray(null);

    start = (a, b, c, yaw) => { const old = id; id = x.play_start(a, b, c, yaw, aspect()); if (!id) { id = old; throw Error('no room for a flight'); } if (old) x.play_end(old); wood = [1e9, 1e9]; };
    start(...HOME); see(canvas.height);
    // The title, and how he comes into the world, are in title.ts, in the colour of his lightning: the same steps as `core`
    // in creatures/hoozap/look/shaders.blood, brought to full strength.
    const plain = [.05, .55, 1], gold = [1, .62, .14], shine = plain.map((_, k) => {
      const own = plain[0] + (plain[1] - plain[0]) * kin[20 + k] + (plain[2] - plain[0]) * kin[24 + k];
      return Math.max(0, own + (gold[k] - own) * kin[19]);
    }), full = Math.max(...shine), tint = shine.map(v => v / full) as [number, number, number];
    const paint: Painter = (a, b) => program(own(a), own(b)), space = <A>(bytes: number) => room<A>(x, bytes);
    Births.open(gl, x, paint, space);
    await Title.open(gl, x, paint, space, {
      start, aspect, pad: () => controls.pad(),
      title(t, dt, calm) { x.play_title(id, t, dt, aspect(), calm); see(canvas.height); },
      born(phase, swing, dt) {
        x.play_swing(id, swing); if (!phase) { x.play_hang(id, dt, aspect()); see(canvas.height); return; }
        clock += dt; move(phase === 1 ? LEAVE : controls.asked(dt), dt, clock);
      },
      arrived() { x.play_swing(id, 0); shown(); },
    }, { species: 'hoozap', tint });
    if (TRY) Title.skip();

    // While only a part of him is there, a shader that leaves out the rest and lights the edge.
    const coated = () => { const k = Title.whole, p = k < 1 ? half : bird; gl.useProgram(p.p); if (k < 1) gl.uniform4f(p.u('born'), k, ...Title.tint); return p; };
    solid = clock => {
      if (Title.hidden) return 0;
      const t = clock % 1000, bird = coated();
      gl.uniform4fv(bird.u('U'), v.subarray(16, 48)); gl.uniform1f(bird.u('scene'), .86);
      gl.uniform4fv(bird.u('rig'), v.subarray(48, 76)); gl.uniform4fv(bird.u('kin'), kin); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
      gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35);
      gl.uniform3f(bird.u('pulse'), t, 0, blink(t)); gl.uniform1f(bird.u('surge'), surge(t)); gl.uniform3fv(bird.u('turn'), v.subarray(76, 79)); gl.uniform2f(bird.u('gaze'), 0, 0);
      gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); return (ni + nh) / 3;
    };
    // Light is added after the sky: the shine of his feathers.
    light = () => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (!Title.hidden) { coated(); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4); }
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
    };
  };

  const sign = (a: number) => `${a < -.05 ? '−' : '+'}${Math.abs(a).toFixed(1)}`;
  window.Flyer = {
    cam, open, seen,
    arrival: Births.numbers, glow() { const lens = v.subarray(0, 16); Births.glow(lens, v[91], cam); Title.glow(lens, v.subarray(80, 92)); },
    view(U, w, h) { if (Title.over) x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, 0, w / h); see(h); Births.feel(cam); U.set(v.subarray(0, 16), 0); U.set(v.subarray(80, 92), 20); },
    solid: clock => solid(clock), light: () => light(),
    lines: () => [`flight     ${Math.round(v[92] * 3.6)} km/h, ${v[99].toFixed(0)} m high`, `           ${sign(v[93])} m/s${v[94] > .8 ? ' in rising air' : ''}`],
    ready() { window.flight.ready = true; if (TRY) shown(); else Title.grown(); },
  };
  let held = 0;
  window.flight = {
    ready: false,
    start(...a) { Title.skip(); start(...a); },
    fly(seconds, w = {}) {
      Title.skip();
      for (let i = 0; i < Math.round(seconds * 60); i++) { held += 1 / 60; move({ turn: 0, climb: 0, flap: 0, dive: 0, lookX: 0, lookY: 0, ...w }, 1 / 60, held); }
      window.voltwood!.clock = held; x.play_where(id, camAt, 5); const [a, b, c, yaw] = new Float64Array(x.memory.buffer, camAt, 5);
      return { x: a, y: b, z: c, yaw, speed: v[92], rise: v[93], air: v[94], stamina: v[95], height: v[99], touched: v[101], swerve: v[102] };
    },
    async title(w, h, stage, t, at) {
      canvas.width = w; canvas.height = h;
      Title.pose(stage, t, at ?? [-52.08, 13.39, -256.22, 2.45]); see(h);
      const forest = window.voltwood!; await forest.settle(w, h); return forest.shot(w, h);
    },
    async picture(w, h, a) {
      Title.skip();
      canvas.width = w; canvas.height = h; x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, held, w / h); if (a) x.play_turn_camera(id, a.yaw, a.up, a.far, a.wide ?? .35);
      else { const f = Menu.front(9); if (f) x.play_front(id, f.k, f.x, f.y, f.wide, f.high, 1, w / h); }
      see(h);
      const forest = window.voltwood!; await forest.settle(w, h); return forest.shot(w, h);
    },
  };
})();
