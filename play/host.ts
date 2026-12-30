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
    /** Flies towards the next nest from `far` metres away. The next egg there hatches in `wait` seconds. */
    nest(far: number, wait: number): { x: number; y: number; z: number; yaw: number };
    /** Lets time pass for the wild ones and the eggs while he and the camera stay. */
    wait(seconds: number): void;
    /** The wild ones: number and metres from the camera. */
    wilds(): { seed: number; level: number; size: number; metres: number; numbers: Float32Array }[];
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

  const HOME = [0, 17, 34, 0] as const, VIEW = 104, REACH = 44, WILDS = 14, SHOWN = 76, EGGS = 24, SPARKS = 34, BURST = 150;
  const cam = { x: 0, y: 17, z: 38, yaw: 0, pitch: 0, step: (dt: number, now: number) => { Menu.step(); const front = Menu.front(dt); move(Menu.isOpen || front || !started ? null : controls.asked(dt), dt, now, front); } };
  let x: PlayModule, id = 0n, start: (a: number, b: number, c: number, yaw: number) => void = () => {}, forest: Forest.Ground;
  const seen = new Float32Array(4);
  let v = new Float32Array(VIEW), beating = false, wood = [1e9, 1e9];
  // The wild ones, and what is left of the last one caught: where, when and in which colour.
  let flock = 0n, wild: { seed: number; numbers: Float32Array; at: Float32Array; way: Float32Array; level: number }[] = [], eggs: { seed: number; at: Float32Array; turn: number; age: number }[] = [], caught: { at: number[]; since: number; tint: number[] } | null = null;
  // How far the clock of the nests is set ahead: only for pictures, and to try out hatching with ?hatch in the address.
  let ahead = 0, turns = 0, nested = [1e9, 1e9]; const HATCH = new URLSearchParams(location.search).has('hatch'), tag = $('tag');
  let showAt: At<Float32Array>, seedAt: At<Uint32Array>, eggAt: At<Float32Array>, me = 0, birds: Flock, owl: HoozapModule;
  const HELD = location.hash === '#hold';
  let viewAt: At<Float32Array>, camAt: At<Float64Array>, woodAt: At<Float64Array>;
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
  const clock = (now: number) => (HELD ? 1.8e9 + now : Date.now() / 1000) + ahead;
  // Where nests are is found out square by square, the nearest first, because looking at a new piece of land takes a while.
  const PLOT = 64; let plots: [number, number][] = [];
  const survey = (a: number, b: number) => {
    const all = forest.near(a + PLOT / 2, b + PLOT / 2, 1).slice(0, WOODS); if (!all.length) return;
    new Float64Array(x.memory.buffer, woodAt, all.length * 7).set(all.flatMap(p => [p.x, p.y, p.z, p.shape, p.turn, p.size, p.beat])); x.play_wild_nests(flock, woodAt, all.length * 7);
  };
  /** Tells the wild ones of all nests up to `now` metres around a place, and of those up to 340 one by one in the next pictures. */
  const roosts = (bx: number, bz: number, now: number) => {
    nested = [bx, bz]; plots = []; const far = (p: [number, number]) => Math.hypot(p[0] + PLOT / 2 - bx, p[1] + PLOT / 2 - bz);
    for (let i = Math.floor((bx - 340) / PLOT); i * PLOT < bx + 340; i++) for (let j = Math.floor((bz - 340) / PLOT); j * PLOT < bz + 340; j++) if (x.play_wild_nesting(i * PLOT, j * PLOT, PLOT)) plots.push([i * PLOT, j * PLOT]);
    plots.sort((p, q) => far(q) - far(p)); while (plots.length && far(plots[plots.length - 1]) < now) survey(...plots.pop()!);
  };
  const nextEgg = (now: number) => { if (!x.play_wild_nest(flock, id, clock(now), camAt, 5)) return null; const [a, b, c, yaw, wait] = new Float64Array(x.memory.buffer, camAt, 5); return { x: a, y: b, z: c, yaw, wait }; };
  const hunt = (dt: number, now: number) => {
    x.play_where(id, camAt, 5); const [px, , pz] = new Float64Array(x.memory.buffer, camAt, 3); if (Math.hypot(px - nested[0], pz - nested[1]) > 40) roosts(px, pz, HELD ? 400 : nested[0] > 1e8 ? 150 : 0); else if (plots.length && ++turns % 3 === 0) survey(...plots.pop()!);
    // To try it out the clock of the nests jumps ahead, so that nobody has to wait long for an egg.
    if (HATCH) { const e = nextEgg(now); if (e && e.wait > 12 && e.wait < 745) ahead += e.wait - 8; }
    const won = x.play_wild_step(flock, id, dt, now, clock(now));
    // One of them at a time learns what stands around him, so that no picture has to wait for all.
    const who = x.play_wild_asks(flock, camAt, 5); if (who) { const [a, b] = new Float64Array(x.memory.buffer, camAt, 2); x.play_wild_wood(flock, who, woodAt, woods(a, b)); }
    if (!won) return;
    x.play_wild_spot(flock, camAt, 4); const [a, b, c, level] = new Float64Array(x.memory.buffer, camAt, 4); caught = { at: [a, b, c], since: 0, tint: birds.tint(won) };
    if (!HELD) Collection.add(won);
    const all = Collection.list(), n = all.length + (all.includes(Collection.own()) ? 0 : 1);
    say(`${RARITIES[rarityOf(owl.hoozap_kind(won))]} Hoozap, level ${level}, caught. You have ${n} now.`);
    forest.push(caught.at[0], caught.at[1], caught.at[2], 2.2);
  };
  // The level of the nearest wild one stands above his head.
  let told = '';
  const label = () => {
    let best: typeof wild[number] | null = null, near = 45;
    for (const b of wild) { const d = Math.hypot(b.at[0], b.at[1], b.at[2]), w = b.numbers[15]; if (w > 1 && d < near && Math.abs(b.numbers[12]) < w && Math.abs(b.numbers[13]) < w) { near = d; best = b; } }
    let now = ''; if (best) { const n = best.numbers, w = n[15], up = 1.15 * best.at[3] / (n[23] * w); now = `${((n[12] / w * .5 + .5) * innerWidth).toFixed(1)}px,${((.5 - (n[13] / w + up) * .5) * innerHeight).toFixed(1)}px|Level ${best.level}`; }
    if (now === told) return; told = now; tag.hidden = !now; if (now) { const [at, text] = now.split('|'); tag.style.transform = `translate(${at}) translate(-50%,-100%)`; if (tag.textContent !== text) tag.textContent = text; }
  };
  const seeWild = (high: number) => {
    const n = x.play_wild_see(flock, id, high, showAt, WILDS * SHOWN, seedAt, WILDS), all = new Float32Array(x.memory.buffer, showAt, n * SHOWN).slice();
    wild = [...new Uint32Array(x.memory.buffer, seedAt, n)].map((seed, i) => ({ seed, numbers: all.subarray(i * SHOWN, i * SHOWN + 64), at: all.subarray(i * SHOWN + 64, i * SHOWN + 68), way: all.subarray(i * SHOWN + 68, i * SHOWN + 72), level: all[i * SHOWN + 72] }));
    const m = x.play_wild_eggs(flock, id, eggAt, EGGS * 6, seedAt, EGGS), laid = new Float32Array(x.memory.buffer, eggAt, m * 6).slice();
    eggs = [...new Uint32Array(x.memory.buffer, seedAt, m)].map((seed, i) => ({ seed, at: laid.subarray(i * 6, i * 6 + 4), turn: laid[i * 6 + 4], age: laid[i * 6 + 5] }));
    label();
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
    Rings.set('stamina', { part: v[95], worn: v[96] > .5 });
  };

  let solid = (_clock: number) => 0, light = (_clock: number) => {};
  const open = async (f: Forest.Ground) => {
    forest = f; const gl = f.gl; [x, owl] = await modules;
    viewAt = room(x, VIEW * 4); camAt = room(x, 40); woodAt = room(x, WOODS * 56); showAt = room(x, WILDS * SHOWN * 4); seedAt = room(x, Math.max(WILDS, EGGS) * 4); eggAt = room(x, EGGS * 24);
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
    // The egg: its shell and paint come from creatures/hoozap/egg.blood.
    const egg = (() => {
      const N = 32000, textO = room<Uint8Array>(owl, TEXT), make = (i: number) => { const n = owl.hoozap_shader(i, textO, TEXT); return read(owl, textO, n); }, p = program(make(5), make(6));
      const at = room<Float32Array>(owl, N * 4), n = owl.hoozap_egg(at, N); if (!n) throw Error('the egg does not fit');
      const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(owl.memory.buffer as ArrayBuffer, at, n * 9), gl.STATIC_DRAW); owl.blood_free(at, N * 4);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null);
      return { p, va, n };
    })();

    start = (a, b, c, yaw) => { const old = id; id = x.play_start(a, b, c, yaw, aspect()); if (!id) { id = old; throw Error('no room for a flight'); } if (old) x.play_end(old); wood = [1e9, 1e9]; x.play_wild_clear(flock); nested = [1e9, 1e9]; };
    start(...HOME); see(canvas.height);
    if (HATCH) { roosts(HOME[0], HOME[2], 150); const e = nextEgg(0); if (e) start(e.x + Math.sin(e.yaw) * 40, e.y + 6, e.z - Math.cos(e.yaw) * 40, e.yaw + Math.PI); }

    solid = clock => {
      if (eggs.length) {
        gl.useProgram(egg.p.p); gl.bindVertexArray(egg.va); gl.uniformMatrix4fv(egg.p.u('lens'), false, v.subarray(0, 16)); gl.uniform1f(egg.p.u('clock'), clock % 1000);
        for (const e of eggs) { gl.uniform4fv(egg.p.u('at'), e.at); gl.uniform2f(egg.p.u('egg'), e.turn, e.age); gl.uniform3f(egg.p.u('tint'), ...birds.tint(e.seed)); gl.drawArrays(gl.TRIANGLES, 0, egg.n); }
        gl.bindVertexArray(null);
      }
      return eggs.length * egg.n / 3 + birds.solid([{ seed: me, numbers: v.subarray(16, 80), me: true }, ...friends, ...wild], clock);
    };
    // Light is added after the sky: the shine of their feathers and their sparks.
    light = clock => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      birds.light();
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, v.subarray(0, 16)); gl.uniform1f(air.u('time'), clock % 1000); gl.bindVertexArray(none);
      // Every wild one leaves sparks in the colour of his lightning, so that a rare one is known from afar.
      gl.uniform1i(air.u('kind'), 2);
      for (const b of wild) { gl.uniform4fv(air.u('at'), b.at); gl.uniform4fv(air.u('way'), b.way); gl.uniform3f(air.u('tint'), ...birds.tint(b.seed)); gl.drawArrays(gl.TRIANGLES, 0, SPARKS * 6); }
      // The light that breaks out of an egg goes over to the young one.
      for (const e of eggs) if (e.age > 0 && e.age < 1.6) {
        gl.uniform1i(air.u('kind'), 3); gl.uniform4f(air.u('at'), e.at[0], e.at[1], e.at[2], e.age); gl.uniform4f(air.u('way'), e.at[0], e.at[1] + .3, e.at[2], .3); gl.uniform3f(air.u('tint'), ...birds.tint(e.seed)); gl.drawArrays(gl.TRIANGLES, 0, BURST * 6);
      }
      if (caught) {
        const [a, b, c] = caught.at; gl.uniform1i(air.u('kind'), 3); gl.uniform4f(air.u('at'), a - cam.x, b - cam.y, c - cam.z, caught.since); gl.uniform4f(air.u('way'), seen[0], seen[1], seen[2], 2.4);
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
    nest(far, wait) {
      x.play_where(id, camAt, 5); const [a, , c] = new Float64Array(x.memory.buffer, camAt, 3); roosts(a, c, 400);
      const e = nextEgg(held); if (!e) throw Error('no nest near'); ahead += e.wait - wait;
      start(e.x + Math.sin(e.yaw) * far, e.y + 3, e.z - Math.cos(e.yaw) * far, e.yaw + Math.PI); see(canvas.height); return e;
    },
    wait(seconds) { for (let i = 0; i < Math.round(seconds * 60); i++) { held += 1 / 60; hunt(1 / 60, held); } window.voltwood!.clock = held; },
    form: form => birds.only(form),
    wilds: () => wild.map(b => ({ seed: b.seed, level: b.level, size: b.at[3], metres: Math.hypot(b.at[0], b.at[1], b.at[2]), numbers: b.numbers })),
  };
})();
