// The game page: Hoozap flying in Voltwood. The forest draws itself (biomes/voltwood/host.ts) and asks `Flyer`, made
// here, for the camera and for Hoozap. Everything that happens is calculated in Blood: play/root.blood moves him, his
// joints and the camera, and play/wild.blood steers the wild ones. This file hands over the controls, says who was caught,
// and carries the numbers to the graphics card. How a Hoozap is drawn is in flock.ts, what was won in collection.ts.

/** On a page that shares the game's files the forest stays empty, to try moves in. */
declare const WILD: boolean;

interface Window {
  /** For pictures and tests, with #hold in the address. */
  flight: {
    ready: boolean;
    start(x: number, y: number, z: number, yaw: number): void;
    fly(seconds: number, wish?: Partial<Asked>): Record<string, number>;
    picture(w: number, h: number, around?: { yaw: number; up: number; far: number; wide?: number }): Promise<string>;
    /** Puts a wild one `ahead` metres in front of him, `side` to the right and `up` above, flying the same way. */
    wild(seed: number, ahead: number, side: number, up: number): void;
    /** Draws all in one form, to compare them: see flock.ts. */
    form(form: number): void;
    /** The wild ones: number and metres from the camera. */
    wilds(): { seed: number; metres: number; numbers: Float32Array }[];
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
  const say = (words: string, then?: string) => { if (!started) return; hint.textContent = words; hint.style.opacity = '1'; clearTimeout(quiet); quiet = setTimeout(() => { if (then) say(then); else hint.style.opacity = '0'; }, 7000); };
  const CHASE = 'Sparks lead to wild Hoozaps. Touch one in the air to catch it.';
  const tell = (d: Device) => say(HINTS[d], WILD && !Collection.list().length ? CHASE : undefined);
  const controls = Controls(canvas, tell); Menu.begin(controls, { again: () => start(...HOME) });

  const HOME = [0, 17, 34, 0] as const, VIEW = 104, REACH = 44, LIFTS = 64, DUST = 220, STREAKS = 90, WILDS = 14, SHOWN = 72, SPARKS = 34, BURST = 150;
  const cam = { x: 0, y: 17, z: 38, yaw: 0, pitch: 0, step: (dt: number, now: number) => { Menu.step(); const front = Menu.front(dt); move(Menu.isOpen || front || !started ? null : controls.asked(dt), dt, now, front); } };
  let x: PlayModule, id = 0n, start: (a: number, b: number, c: number, yaw: number) => void = () => {}, forest: Forest.Ground;
  const seen = new Float32Array(4);
  let v = new Float32Array(VIEW), drift = [0, 0], breeze = .4, beating = false, wood = [1e9, 1e9];
  // The wild ones, and what is left of the last one caught: where, when and in which colour.
  let flock = 0n, wild: { seed: number; numbers: Float32Array; at: Float32Array; way: Float32Array }[] = [], caught: { at: number[]; since: number; tint: number[] } | null = null;
  let showAt: At<Float32Array>, seedAt: At<Uint32Array>, me = 0, birds: Flock, owl: HoozapModule;
  const HELD = location.hash === '#hold';
  let viewAt: At<Float32Array>, camAt: At<Float64Array>, woodAt: At<Float64Array>, liftAt: At<Float32Array>;
  const aspect = () => canvas.width / Math.max(1, canvas.height);
  const see = (high: number) => {
    if (!x.play_see(id, high, viewAt, VIEW, camAt, 5)) throw Error('the flight is gone');
    v.set(new Float32Array(x.memory.buffer, viewAt, VIEW)); const at = new Float64Array(x.memory.buffer, camAt, 5); [cam.x, cam.y, cam.z, cam.yaw, cam.pitch] = at;
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5); seen.set([bx - cam.x, by - cam.y, bz - cam.z, 1.9]);
    seeWild(high);
  };
  // The other players, from the network to the picture.
  const OTHERS = 24, BODY = 64; let others = 0n, newsAt: At<Float64Array>, bodyAt: At<Float32Array>, looksAt: At<Uint32Array>;
  let friends: InFlock[] = [];
  const meet = (dt: number, high: number) => {
    if (!Together.on && !friends.length) return;
    x.play_where(id, camAt, 5); const [a, b, c] = new Float64Array(x.memory.buffer, camAt, 5);
    if (x.play_form(id, Menu.isOpen ? 1 : 0, looksAt, 3)) Together.fly({ x: a, y: b, z: c }, me, new Uint32Array(x.memory.buffer, looksAt, 3));
    const news = Together.news(); new Float64Array(x.memory.buffer, newsAt, news.length).set(news); x.play_others_step(others, newsAt, news.length, dt);
    const n = x.play_others_see(others, id, high, bodyAt, OTHERS * BODY, looksAt, OTHERS), all = new Float32Array(x.memory.buffer as ArrayBuffer, bodyAt, n * BODY).slice();
    friends = Array.from(new Uint32Array(x.memory.buffer, looksAt, n), (seed, i) => ({ seed, numbers: all.subarray(i * BODY, (i + 1) * BODY), player: true }));
  };
  const WOODS = 400;
  /** Writes down what stands around a place, for Blood, and returns how many numbers that is. */
  const woods = (bx: number, bz: number) => {
    const all = forest.near(bx, bz, REACH).filter(p => Math.abs(p.x - bx) < REACH + 12 && Math.abs(p.z - bz) < REACH + 12).slice(0, WOODS);
    new Float64Array(x.memory.buffer, woodAt, all.length * 7).set(all.flatMap(p => [p.x, p.y, p.z, p.shape, p.turn, p.size, p.beat])); return all.length * 7;
  };
  const hunt = (dt: number, now: number) => {
    const won = x.play_wild_step(flock, id, dt, now, HELD ? 1.8e9 : Date.now() / 1000);
    // One of them at a time learns what stands around him, so that no picture has to wait for all.
    const who = x.play_wild_asks(flock, camAt, 5); if (who) { const [a, b] = new Float64Array(x.memory.buffer, camAt, 2); x.play_wild_wood(flock, who, woodAt, woods(a, b)); }
    if (!won) return;
    x.play_wild_spot(flock, camAt, 3); caught = { at: [...new Float64Array(x.memory.buffer, camAt, 3)], since: 0, tint: birds.tint(won) };
    if (!HELD) Collection.add(won);
    const all = Collection.list(), n = all.length + (all.includes(Collection.own()) ? 0 : 1);
    say(`${RARITIES[rarityOf(owl.hoozap_kind(won))]} Hoozap caught. You have ${n} now.`);
    forest.push(caught.at[0], caught.at[1], caught.at[2], 2.2);
  };
  const seeWild = (high: number) => {
    const n = x.play_wild_see(flock, id, high, showAt, WILDS * SHOWN, seedAt, WILDS), all = new Float32Array(x.memory.buffer, showAt, n * SHOWN).slice();
    wild = [...new Uint32Array(x.memory.buffer, seedAt, n)].map((seed, i) => ({ seed, numbers: all.subarray(i * SHOWN, i * SHOWN + 64), at: all.subarray(i * SHOWN + 64, i * SHOWN + 68), way: all.subarray(i * SHOWN + 68, i * SHOWN + 72) }));
  };
  const move = (w: Asked | null, dt: number, now: number, front: ReturnType<typeof Menu.front> = null) => {
    x.play_where(id, camAt, 5); const [bx, by, bz] = new Float64Array(x.memory.buffer, camAt, 5);
    // The trees and stones around him, whenever he has gone some way.
    if (Math.abs(bx - wood[0]) > 12 || Math.abs(bz - wood[1]) > 12) {
      wood = [bx, bz]; x.play_wood(id, woodAt, woods(bx, bz));
    }
    // While the menu shows him the camera is at his front.
    if (front) x.play_front(id, front.k, front.x, front.y, front.wide, front.high, dt, aspect());
    if (w) x.play_fly(id, w.turn, w.climb, w.flap, w.dive, w.lookX, w.lookY, dt, now, aspect());
    if (caught && (caught.since += dt) > 1.4) caught = null;
    if (w && WILD) hunt(dt, now);
    see(canvas.height); meet(dt, canvas.height);
    // Each wing beat is a gust for whatever hangs around him.
    if (v[103] > .5 && !beating) forest.push(bx, by - 1, bz, 1.6); beating = v[103] > .5 && v[100] < .9;
    breeze = window.voltwood?.wind() ?? breeze; drift = [(drift[0] + dt * breeze * 2.06) % 56, (drift[1] + dt * breeze * 1.22) % 56];
    Rings.set('stamina', { part: v[95], worn: v[96] > .5 });
  };

  let solid = (_clock: number) => 0, light = (_clock: number) => {};
  const open = async (f: Forest.Ground) => {
    forest = f; const gl = f.gl; [x, owl] = await modules;
    viewAt = room(x, VIEW * 4); camAt = room(x, 40); woodAt = room(x, WOODS * 56); liftAt = room(x, LIFTS * 24); showAt = room(x, WILDS * SHOWN * 4); seedAt = room(x, WILDS * 4);
    others = x.play_others(); newsAt = room(x, 64 * 80); bodyAt = room(x, OTHERS * BODY * 4); looksAt = room(x, OTHERS * 4);
    // He costs about a hundred thousand triangles, so on a phone the forest gives up some of its own.
    if (f.small) f.Q.detail = .5;

    const TEXT = 65536, textX = room<Uint8Array>(x, TEXT);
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
    const own = (i: number) => { const n = x.play_shader(i, textX, TEXT); return read(x, textX, n); };
    const air = program(own(0), own(1));

    // Which Hoozap the player is: the one worn, or for a visit the one in the address. A new look is put on once it has grown.
    const asked = Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get('hoozap')) || 0));
    Collection.open(x); birds = Flock(gl, owl, f.small);
    const dress = async (seed: number) => { await birds.ready(seed); if (seed === Collection.worn() || seed === asked) me = seed; };
    await dress(asked || Collection.worn());
    Collection.changed(() => { if (Collection.worn() !== worn) { worn = Collection.worn(); void dress(worn); } });
    let worn = Collection.worn();
    const won = Collection.list(), wonAt = room<Uint32Array>(x, won.length * 4 + 4); new Uint32Array(x.memory.buffer, wonAt, won.length).set(won);
    flock = x.play_wild_open(wonAt, HELD ? 0 : won.length); if (!flock) throw Error('no room for the wild ones');

    const none = gl.createVertexArray();
    const dust = gl.createVertexArray(), spots = gl.createBuffer(); gl.bindVertexArray(dust); gl.bindBuffer(gl.ARRAY_BUFFER, spots);
    for (const [i, n, off] of [[0, 4, 0], [1, 2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, off); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    start = (a, b, c, yaw) => { const old = id; id = x.play_start(a, b, c, yaw, aspect()); if (!id) { id = old; throw Error('no room for a flight'); } if (old) x.play_end(old); wood = [1e9, 1e9]; x.play_wild_clear(flock); };
    start(...HOME); see(canvas.height);

    solid = clock => birds.solid([{ seed: me, numbers: v.subarray(16, 80), me: true }, ...friends, ...wild], clock);
    // Light is added after the sky: the shine of his feathers, dust in rising air, streaks in the wind.
    light = clock => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      birds.light();
      const wrap = (a: number, b: number) => (a % b + b) % b;
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, v.subarray(0, 16)); gl.uniform4f(air.u('eye'), wrap(cam.x, 56), wrap(cam.y, 36), wrap(cam.z, 56), clock % 1000); gl.uniform4f(air.u('drift'), drift[0], drift[1], breeze, 0);
      const n = x.play_lifts(id, liftAt, LIFTS * 6); gl.uniform1i(air.u('kind'), 0);
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, liftAt, n * 6), gl.DYNAMIC_DRAW); gl.bindVertexArray(dust); gl.drawArraysInstanced(gl.TRIANGLES, 0, DUST * 6, n); }
      gl.uniform1i(air.u('kind'), 1); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, STREAKS * 6);
      // Every wild one leaves sparks in the colour of his lightning, so that a rare one is known from afar.
      gl.uniform1i(air.u('kind'), 2);
      for (const b of wild) { gl.uniform4fv(air.u('at'), b.at); gl.uniform4fv(air.u('way'), b.way); gl.uniform3f(air.u('tint'), ...birds.tint(b.seed)); gl.drawArrays(gl.TRIANGLES, 0, SPARKS * 6); }
      if (caught) {
        const [a, b, c] = caught.at; gl.uniform1i(air.u('kind'), 3); gl.uniform4f(air.u('at'), a - cam.x, b - cam.y, c - cam.z, caught.since); gl.uniform4f(air.u('way'), seen[0], seen[1], seen[2], 0);
        gl.uniform3f(air.u('tint'), caught.tint[0], caught.tint[1], caught.tint[2]); gl.drawArrays(gl.TRIANGLES, 0, BURST * 6);
      }
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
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
      const forest = window.voltwood!; await forest.settle(w, h); forest.draw(w, h); await birds.settled(); return forest.shot(w, h);
    },
    wild(seed, ahead, side, up) {
      x.play_where(id, camAt, 5); const [a, b, c, yaw] = new Float64Array(x.memory.buffer, camAt, 5), s = Math.sin(yaw), k = Math.cos(yaw);
      x.play_wild_put(flock, seed, a + s * ahead + k * side, b + up, c - k * ahead + s * side, yaw); see(canvas.height);
    },
    form: form => birds.only(form),
    wilds: () => wild.map(b => ({ seed: b.seed, metres: Math.hypot(b.at[0], b.at[1], b.at[2]), numbers: b.numbers })),
  };
})();
