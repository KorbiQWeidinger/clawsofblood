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
  const controls = Controls(canvas, tell), menu = Menu(controls, { again: () => start(...HOME) });

  const HOME = [0, 17, 34, 0] as const, VIEW = 156, REACH = 44, LIFTS = 64, DUST = 220, STREAKS = 90;
  const cam = { x: 0, y: 17, z: 38, yaw: 0, pitch: 0, step: (dt: number, now: number) => { menu.step(); move(menu.isOpen || !started ? null : controls.asked(dt), dt, now); } };
  let x: PlayModule, id = 0n, start: (a: number, b: number, c: number, yaw: number) => void = () => {}, forest: Forest.Ground;
  const seen = new Float32Array(4);
  let v = new Float32Array(VIEW), drift = [0, 0], breeze = .4, beating = false, wood = [1e9, 1e9], seat = '';
  let viewAt: At<Float32Array>, camAt: At<Float64Array>, woodAt: At<Float64Array>, liftAt: At<Float32Array>;
  const aspect = () => canvas.width / Math.max(1, canvas.height);
  const see = (high: number) => {
    if (!x.play_see(id, high, viewAt, VIEW, camAt, 5)) throw Error('the flight is gone');
    v.set(new Float32Array(x.memory.buffer, viewAt, VIEW)); const at = new Float64Array(x.memory.buffer, camAt, 5); [cam.x, cam.y, cam.z, cam.yaw, cam.pitch] = at;
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5); seen.set([bx - cam.x, by - cam.y, bz - cam.z, 1.9]);
  };
  const WOODS = 400;
  const move = (w: Asked | null, dt: number, now: number) => {
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5);
    // The trees and stones around him, whenever he has gone some way.
    if (Math.abs(bx - wood[0]) > 12 || Math.abs(bz - wood[1]) > 12) {
      wood = [bx, bz]; const all = forest.near(bx, bz, REACH).filter(p => Math.abs(p.x - bx) < REACH + 12 && Math.abs(p.z - bz) < REACH + 12).slice(0, WOODS);
      new Float64Array(x.memory.buffer, woodAt, all.length * 7).set(all.flatMap(p => [p.x, p.y, p.z, p.shape, p.turn, p.size, p.beat])); x.play_wood(id, woodAt, all.length * 7);
    }
    if (w?.attack) x.play_attack(id, w.attack);
    if (w) x.play_fly(id, w.turn, w.climb, w.flap, w.dive, w.lookX, w.lookY, dt, now, aspect());
    see(canvas.height);
    // Each wing beat is a gust for whatever hangs around him.
    if (v[103] > .5 && !beating) forest.push(bx, by - 1, bz, 1.6); beating = v[103] > .5 && v[100] < .9;
    breeze = window.voltwood?.wind() ?? breeze; drift = [(drift[0] + dt * breeze * 2.06) % 56, (drift[1] + dt * breeze * 1.22) % 56];
    const left = `${(v[95] * 100).toFixed(1)} 200`; if (left !== seat) { seat = left; bar.style.strokeDasharray = left; bar.style.opacity = v[95] > .005 ? '1' : '0'; }
    $('stamina').classList.toggle('worn', v[96] > .5);
  };
  const bar = document.querySelector('#stamina .left') as SVGPathElement;

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  const burst = () => [v[115], v[120], v[121], v[122]] as const; // how far he has come apart, and the way he goes in his own axes
  // Beside each crystal: what a hit took from it, or that it was missed.
  const practise = new URLSearchParams(location.search).has('practise'), words: HTMLElement[] = [], places: [number, number][] = [];
  const say = (targets: Float32Array) => {
    for (let i = 0; i < targets.length / 8; i++) {
      const t = targets.subarray(i * 8, i * 8 + 8), hit = t[5] < t[6], age = Math.min(t[5], t[6]);
      const word = words[i] ??= document.body.appendChild(Object.assign(document.createElement('span'), { className: 'struck' }));
      const at = [0, 1, 3].map(r => v[r] * t[0] + v[4 + r] * t[1] + v[8 + r] * t[2] + v[12 + r]);
      word.hidden = age > 1.1; if (word.hidden) continue;
      word.textContent = hit ? '−25' : 'Miss'; word.style.opacity = String(Math.min(1, (1.1 - age) * 2.5));
      // He soon flies past it. Then the word stays where it was last seen, inside the picture.
      const inside = (k: number) => Math.min(88, Math.max(12, k * 100)); if (at[2] > 3) places[i] = [inside(at[0] / at[2] * .5 + .5), inside(.5 - at[1] / at[2] * .5) - 6];
      const [left, top] = places[i] ?? [50, 35]; word.style.left = `${left}%`; word.style.top = `${top - age * 5}%`;
    }
  };
  let solid = (_clock: number) => 0, light = (_clock: number) => {};
  const open = async (f: Forest.Ground) => {
    forest = f; const gl = f.gl; let owl: HoozapModule; [x, owl] = await modules;
    viewAt = room(x, VIEW * 4); camAt = room(x, 40); woodAt = room(x, WOODS * 56); liftAt = room(x, LIFTS * 24);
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
    const air = program(own(0), own(1)), bird = program(coat(0), coat(1)), strike = Bolt(gl, program(own(2), own(3)).p);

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

    start = (a, b, c, yaw) => { const old = id; id = x.play_start(a, b, c, yaw, aspect()); if (!id) { id = old; throw Error('no room for a flight'); } if (old) x.play_end(old); if (practise) x.play_practise(id); wood = [1e9, 1e9]; };
    start(...HOME); see(canvas.height);

    solid = clock => {
      if (burst()[0] >= 1) return 0;
      const t = clock % 1000;
      gl.useProgram(bird.p); gl.uniform4fv(bird.u('U'), v.subarray(16, 48)); gl.uniform1f(bird.u('scene'), .86); gl.uniform4f(bird.u('burst'), ...burst());
      gl.uniform4fv(bird.u('rig'), v.subarray(48, 76)); gl.uniform4fv(bird.u('kin'), kin); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
      gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35);
      gl.uniform3f(bird.u('pulse'), t, 0, blink(t)); gl.uniform1f(bird.u('surge'), surge(t)); gl.uniform3fv(bird.u('turn'), v.subarray(76, 79)); gl.uniform2f(bird.u('gaze'), 0, 0);
      gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); return (ni + nh) / 3;
    };
    // Light is added after the sky: the shine of his feathers, dust in rising air, streaks in the wind.
    light = clock => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      if (burst()[0] < 1) { gl.useProgram(bird.p); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4); }
      const wrap = (a: number, b: number) => (a % b + b) % b;
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, v.subarray(0, 16)); gl.uniform4f(air.u('eye'), wrap(cam.x, 56), wrap(cam.y, 36), wrap(cam.z, 56), clock % 1000); gl.uniform4f(air.u('drift'), drift[0], drift[1], breeze, 0);
      const n = x.play_lifts(id, liftAt, LIFTS * 6); gl.uniform1i(air.u('kind'), 0);
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, liftAt, n * 6), gl.DYNAMIC_DRAW); gl.bindVertexArray(dust); gl.drawArraysInstanced(gl.TRIANGLES, 0, DUST * 6, n); }
      gl.uniform1i(air.u('kind'), 1); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, STREAKS * 6); gl.bindVertexArray(null);
      // An attack and the crystals. Their places are counted from him, here they are needed from the camera.
      const from = (a: Float32Array, o: number) => { for (let k = 0; k < 3; k++) a[o + k] += seen[k]; }, shown = v.slice(104, 120), targets = v.slice(124, 124 + v[123] * 8);
      from(shown, 0); from(shown, 3); for (let i = 0; i < targets.length; i += 8) from(targets, i);
      strike({ lens: v.subarray(0, 16), eye: [0, 0, 0], unit: 1, shown, targets, kin, clock: clock % 1000, high: canvas.height, level: .5 }); say(targets);
      gl.disable(gl.BLEND);
    };
  };

  const sign = (a: number) => `${a < -.05 ? '−' : '+'}${Math.abs(a).toFixed(1)}`;
  window.Flyer = {
    cam, open, seen,
    view(U, w, h) { x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, 0, w / h); see(h); U.set(v.subarray(0, 16), 0); U.set(v.subarray(80, 92), 20); },
    solid: clock => solid(clock), light: clock => light(clock),
    lines: () => [`flight     ${Math.round(v[92] * 3.6)} km/h, ${v[99].toFixed(0)} m high`, `           ${sign(v[93])} m/s${v[94] > .8 ? ' in rising air' : ''}`],
    ready() { started = true; window.flight.ready = true; $('open').hidden = false; $('stamina').style.opacity = '1'; tell(controls.device); },
  };
  let held = 0;
  window.flight = {
    ready: false,
    start(...a) { start(...a); },
    fly(seconds, w = {}) {
      for (let i = 0; i < Math.round(seconds * 60); i++) { held += 1 / 60; move({ turn: 0, climb: 0, flap: 0, dive: 0, lookX: 0, lookY: 0, attack: 0, ...w, ...(i ? { attack: 0 } : {}) }, 1 / 60, held); }
      window.voltwood!.clock = held; x.play_where(id, camAt, 5); const [a, b, c, yaw] = new Float64Array(x.memory.buffer, camAt, 5);
      return { x: a, y: b, z: c, yaw, speed: v[92], rise: v[93], air: v[94], stamina: v[95], height: v[99], touched: v[101], swerve: v[102], attacking: v[113], crystals: v[123], crystalX: v[124], crystalY: v[125], crystalZ: v[126] };
    },
    async picture(w, h, a) {
      canvas.width = w; canvas.height = h; x.play_fly(id, 0, 0, 0, 0, 0, 0, 0, held, w / h); if (a) x.play_turn_camera(id, a.yaw, a.up, a.far, a.wide ?? .35); see(h);
      const forest = window.voltwood!; await forest.settle(w, h); return forest.shot(w, h);
    },
  };
})();
