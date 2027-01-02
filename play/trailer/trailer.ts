/// <reference path="../flock.ts" />
/// <reference path="../letters.ts" />
// Plays the trailer in the one world. Who is where at which moment is in the `.blood` files beside this one; here it is brought to the picture.
// It is calculated while it plays, so it is as sharp as the screen and the same on every device. The first press plays it again with sound, and after the end every press plays it again.
// With #hold in the address nothing moves by itself, and `window.trailer.at(seconds)` goes to a moment.
(() => {
  // Mirrored in root.blood.
  const HEAD = 56, STRUCK = 28, EACH = 92, ALL = 44, LONGS = 3, LONG = 116, BODIES = HEAD + 2 * STRUCK, LONGER = BODIES + ALL * EACH, VIEW = LONGER + LONGS * LONG, OWN = 500, LYNX = 9;
  // Mirrored in clock.blood and camera.blood: when it ends, how many of its shots come before the journey, and when that begins.
  const LATE = 4, ENDS = 86 + LATE, TITLE = 77 + LATE, AT_HOME = 10, HOME_ENDS = 50 + LATE;
  /** Until when each biome is needed, by its number. The first is the forest. */
  const LEAVES = [0, ENDS, 55 + LATE, 59.5 + LATE, 63.5 + LATE, TITLE];
  /** Everybody in the journey, by seed and form, in the order in which they come. */
  const TRAVELLERS = [[0, 5], [0, 3], [2, 3], [0, 8], [0, 6], [3, 6], [0, 20], [0, 18], [4, 18], [0, 25], [0, 24], [2, 24], [0, 27], [0, 28]] as const;
  /** Moments with something in them that is drawn for the first time. They are drawn once behind the black before it begins, or the picture would stand still there. */
  const FIRSTS = [2.3, 37.8, 39.8, 41.6, 54.7, 60.1, 64.6, 68.4, 78.4];
  /** The forest's clock when it begins: chosen so that lightning crosses the sky as the animals come running, and when he strikes back. */
  const CLOCK = 297.34;
  const RED = [1, .05, .07] as const, hold = location.hash === '#hold';
  /** What the smallest of the three chicks tells when it has grown old, and when. */
  const SAID: readonly (readonly [at: number, until: number, text: string])[] = [
    [.35, 1.9, 'In our world, what you defeat,'], [2.7, 3.7, 'you become.'],
    [7.8, 12, 'Two taps. It means: I am here.'], [12.1, 13.8, 'I was the smallest of three.'],
    [14.7, 18.2, 'One morning, everyone who could fly, left.'], [19.2, 21, 'The forest was running dry.'],
    [22.5, 24.1, 'We could not fly yet.'], [24.8, 26.5, 'And something hungry knew it.'],
    [37.5, 39.6, 'So our parent became'], [44.1, 45.4, 'what had hunted us.'],
    [46.5, 48.4, 'We did not know those paws.'], [50, 51.4, 'But we knew the sound.'],
    [56.2, 57.2, 'So we walked.'], [57.9, 58.6, 'Through water.'], [61.6, 62.4, 'Through fire.'], [65.8, 66.5, 'Through ice.'], [69.6, 70.5, 'Through stone.'],
    [71.8, 73.2, 'And we were not alone.'], [75.6, 77.3, 'Something was waiting for us.'],
    [83.15, 84.3, 'Claws of Blood!'], [84.6, 86, 'The Great Migration.'], [86.8, 87.8, 'Will you answer?'],
  ];
  /** Arthur, the calm narrator among the voices of Spitblood (https://github.com/KorbiQWeidinger/spitblood), a little slower and lower than usual. */
  const NARRATOR: SoundSaid = {
    voice: new URL(`${BASE}voice.wasm?${MARK}`, location.href).href, style: [92, 1, 0, 1.06, .88, 1.3, 1, .16, .1, .3, .2, 0, 0, 0, .08, .5, 11, .7, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
    lines: SAID.map(([at, , text]) => [at, text]),
  };
  const cam: Forest.Camera = { x: 21, y: 12, z: -66, yaw: 0, pitch: 0, step };
  const seen = new Float32Array(4), dry = new Float32Array(2);
  let x: TrailerModule, id = 0n, v = new Float32Array(VIEW), many = 0, viewAt: At<Float32Array>, camAt: At<Float64Array>, birds: Flock;
  let time = 0, runs = false, shot = 0, shots = 1, clock = 0;
  let light: () => void, glow: () => void, over: () => void, turns: readonly [string, string];

  const again = () => { if (id) x.trailer_end(id); id = x.trailer_open(); time = 0; place = AT_HOME; grown = 0; sets(); };
  /** The forest slows down and hurries with the story. */
  const sets = () => { clock = CLOCK + x.trailer_story(time); if (window.voltwood) window.voltwood.clock = clock; };
  function step(dt: number, now: number) {
    clock = now; if (!runs) { shot++; return; }
    // While it is heard the picture follows the sound, or a slow device would fall behind it.
    const second = window.Sound?.film('trailer', time < ENDS ? time : null, NARRATOR) ?? null; if (second !== null) dt = Math.max(0, second - time);
    words(); if (time >= ENDS) return;
    time = x.trailer_go(id, dt); sets();
    // Whoever comes later is made ready one after the other.
    if (coming < TRAVELLERS.length && !making) { making = true; const [seed, form] = TRAVELLERS[coming++]; birds.ready(seed, form).catch(console.error).finally(() => { making = false; }); }
  }
  let coming = 0, making = false, turning = false, tried = 0;

  // ---- what the other biomes need before the camera gets there
  let pictures = 0, place = AT_HOME, grown = 0, looks = -1;
  const ahead = (growing: number) => {
    if (!runs || hold || place >= shots || ++pictures % 3) return false;
    grown = growing ? 0 : grown + 1; if (grown > 4) { grown = 0; place++; }
    if (place >= shots) return false; looks = place; return true;
  };

  const load = async (file: string) => { const m = (await WebAssembly.instantiate(await own(file), {})).instance.exports as unknown as BloodModule; m.__wasm_call_ctors?.(); return m; };
  const see = (w: number, h: number) => {
    const first = !runs && !hold && turning && shot % 2 && tried < FIRSTS.length ? FIRSTS[tried++] : 0;
    // Until it begins, every place at home it will be filmed from is looked at in turn, so that all of them have grown.
    const scout = looks >= 0 ? looks : !runs && !hold ? shot % AT_HOME : -1; looks = -1;
    if (first) { x.trailer_go(id, first - (FIRSTS[tried - 2] ?? 0)); many = x.trailer_see(id, w / h, h, viewAt, VIEW, camAt, 3); }
    // The journey is far away, and its lands have time until later: of it only the attacks are drawn.
    if (scout >= 0 && (!first || first > HOME_ENDS)) { shots = x.trailer_scout(scout, w / h, h, viewAt, 28, camAt, 3); many = 0; } else if (!first) many = x.trailer_see(id, w / h, h, viewAt, VIEW, camAt, 3);
    v = new Float32Array(x.memory.buffer, viewAt, VIEW).slice(); [cam.x, cam.y, cam.z] = new Float64Array(x.memory.buffer, camAt, 3);
    cam.yaw = Math.atan2(-v[24], v[26]); cam.pitch = Math.asin(Math.max(-1, Math.min(1, -v[25]))); dry.set(v.subarray(29, 31));
  };
  const lens = () => v.subarray(0, 16), body = (i: number) => v.subarray(BODIES + i * EACH, BODIES + (i + 1) * EACH);
  const everybody = (): InFlock[] => Array.from({ length: many }, (_, i) => {
    const b = body(i), [seed, form, whole, charge] = b.subarray(72, 76), who = b[87], long = Array.from({ length: v[50] }, (_, k) => LONGER + k * LONG).find(o => v[o] === i);
    // Whoever is hit comes apart in red, and whoever becomes somebody else does so in the blood of the beaten one.
    return { seed, form, numbers: b.subarray(0, 72), me: who < 6, whole: b[88] >= 0 && !turning ? b[88] : whole, tint: who === 4 || who >= 29 && whole < 1 ? RED : birds.tint(seed, form), burst: [b[76], b[77], b[78], b[79]] as const, charge, evolve: b[88] >= 0 && turning ? [b[88], b[89], b[90], v[48]] as const : undefined, body: long === undefined ? undefined : v.subarray(long + 1, long + 115) };
  }).filter(b => b.whole > .01 && b.burst[0] < 1 && !(b.evolve && b.evolve[0] <= 0));

  const open = async ({ gl, small, Q }: Forest.Ground) => {
    x = await load('trailer.wasm') as TrailerModule; const room = <A>(bytes: number) => { const p = x.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    viewAt = room(VIEW * 4); camAt = room(24); const TEXT = 65536, textAt = room<Uint8Array>(TEXT), text = (i: number) => { const n = x.trailer_shader(i, textAt, TEXT); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    if (small) Q.detail = .5;
    const programs = Programs(gl), program = (a: string, b: string) => { const p = programs.make(a, b); programs.made(p, true); return p; };
    const [owl, lynx] = await Promise.all([load('hoozap.wasm'), load('joltlynx.wasm')]); birds = Flock(gl, [[0, owl], [LYNX, lynx]], small, load, text(14), text(15)); turns = [text(OWN + 2), text(OWN + 3)];
    const none = gl.createVertexArray(), full = text(6), air = program(text(8), text(9)), shade = program(text(10), text(11)), dark = program(full, text(OWN)), giant = program(full, text(OWN + 1)), ribbons = program(text(OWN + 4), text(OWN + 5));
    // The plugs ask the game what to draw of their attacks. Here the trailer answers in its place.
    const asks = ['play_jolts', 'play_waters', 'play_fires', 'play_frosts', 'play_stones'], families = [3, 1, 2, 6, 8];
    const game = new Proxy(x as unknown as PlayModule, { get: (_, name) => { const which = asks.indexOf(String(name)); return which < 0 ? Reflect.get(x, name) : (_id: bigint, _flock: bigint, _others: bigint, _me: number, out: At<Float32Array>, n: number, whose: At<Uint32Array>, most: number) => x.trailer_fight(id, families[which], v[19] / v[23], out, n, whose, most); } });
    const draws = (family: number) => Plugs.of(family).attacks!({ gl, x: game, program, shader: n => text(Plugs.shader(family, n)), scene: f => family ? f.replace('void main(){', 'void bare_(){') + text(15) : f, room, dye: (seed, form) => birds.kin(seed, form), tint: (seed, form) => birds.tint(seed, form) });
    const strikes = draws(0), others = families.map(draws);
    const nothing = new Float32Array(0);
    light = () => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(shade.p); gl.uniformMatrix4fv(shade.u('lens'), false, lens()); gl.bindVertexArray(none);
      for (let i = 0; i < many; i++) { const b = body(i); if (b[86] < .01) continue; gl.uniform4fv(shade.u('spot'), b.subarray(80, 84)); gl.uniform4f(shade.u('lie'), b[84], b[85], b[86], 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.blendFunc(gl.ONE, gl.ONE); birds.light();
      const frame: PlugFrame = { id, flock: 0n, others: 0n, me: 0, lens: lens(), cam, clock: v[48], high: gl.drawingBufferHeight, strikes: Array.from({ length: v[49] }, (_, i) => ({ seed: 0, mine: true, shown: v.slice(HEAD + i * STRUCK, HEAD + (i + 1) * STRUCK) })), falls: [], targets: nothing };
      if (v[49]) strikes(frame); for (const draw of others) draw(frame);
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, lens()); gl.uniform1f(air.u('time'), v[48]); gl.bindVertexArray(none);
      const sparks = (kind: number, count: number, at: ArrayLike<number>, u: number, way: ArrayLike<number>, k: number, tint: readonly number[]) => { gl.uniform1i(air.u('kind'), kind); gl.uniform4f(air.u('at'), at[0], at[1], at[2], u); gl.uniform4f(air.u('way'), way[0], way[1], way[2], k); gl.uniform3f(air.u('tint'), tint[0], tint[1], tint[2]); gl.drawArrays(gl.TRIANGLES, 0, count * 6); };
      // Red: what the beaten one was goes over to him. In waves, so that it flows.
      if (v[39] >= 0) for (let i = 0; i < 4; i++) { const u = v[39] - i * .22; if (u > 0 && u < 1.5) sparks(3, 150, [v[36], v[37] + .25 * (i % 2), v[38]], u, v.subarray(40, 43), .7, RED); }
      // The last of it gathers in him and goes round him until he is the other one. A glow behind him, and when it bursts a ring and drops.
      if (v[47] >= 0) {
        const at = v.subarray(44, 47);
        if (v[54] > 0) sparks(7, 1, at, .8 + .3 * v[54], [0, 0, 0], .10 * v[54], RED);
        gl.useProgram(ribbons.p); gl.uniformMatrix4fv(ribbons.u('lens'), false, lens()); gl.uniform3fv(ribbons.u('at'), at); gl.uniform3f(ribbons.u('go'), v[52], v[48], v[53]); gl.uniform2f(ribbons.u('more'), v[55], v[47]); gl.drawArrays(gl.TRIANGLES, 0, (28 * 34 + 96 + 130) * 6);
      }
      gl.disable(gl.BLEND);
    };
    glow = () => {
      if (v[33] < .01) return; const m = lens(); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(giant.p); gl.uniform1i(giant.u('uDepth'), 4); gl.uniform2f(giant.u('size'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      // The third row of the lens says how near something is for each depth.
      gl.uniform2f(giant.u('deep'), m[2] * v[24] + m[6] * v[25] + m[10] * v[26], m[14]);
      gl.uniform3f(giant.u('right'), v[16] * v[19], v[17] * v[19], v[18] * v[19]); gl.uniform3f(giant.u('up'), v[20] * v[23], v[21] * v[23], v[22] * v[23]); gl.uniform3f(giant.u('back'), v[24], v[25], v[26]);
      gl.uniform3f(giant.u('eye'), cam.x - 21, cam.y - 9, cam.z + 72); gl.uniform2f(giant.u('edge'), v[32], v[33]); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE);
    };
    over = () => {
      const black = runs || hold ? v[28] : 1, flash = runs || hold ? v[31] * .22 : 0; if (black < .004 && flash < .004) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(dark.p); gl.uniform4f(dark.u('how'), flash, .45 * flash, .3 * flash, Math.max(black, flash * .5)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    };
    again(); await Promise.all([[0, 0], [24, 0], [13, 0], [5, 0], [0, LYNX]].map(([seed, form]) => birds.ready(seed, form)));
  };

  // ---- what is read: the lines of the narrator, and the name of the game
  const page = document.getElementById('words') as HTMLCanvasElement, ink = page.getContext('2d')!, claws = new Path2D(LETTERS.claws.path), blood = new Path2D(LETTERS.blood.path);
  const rises = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (time - a) / (b - a))); return k * k * (3 - 2 * k); };
  let blank = true, ended = false;
  /** Draws them over a picture of `w` by `h` points, `k` pixels to a point. */
  const write = (g: CanvasRenderingContext2D, w: number, h: number, k: number) => {
    g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const line = SAID.find(([at, until]) => time >= at - .1 && time < until + .5), named = time >= TITLE;
    if (named) {
      // Each word is cut into the black with one stroke.
      const wide = Math.min(w * .84, h * .85), unit = wide / LETTERS.wide * (1 + .035 * rises(TITLE, ENDS)), top = h * .41 - LETTERS.high * unit / 2;
      for (const [path, [x0, , x1], from] of [[claws, LETTERS.claws.box, TITLE + 1], [blood, LETTERS.blood.box, TITLE + 1.5]] as const) {
        const cut = rises(from, from + .22); if (!cut) continue;
        g.save(); g.translate(w / 2 - LETTERS.wide * unit / 2, top); g.scale(unit, unit); g.beginPath(); const edge = x0 + (x1 - x0 + 120) * cut; g.moveTo(x0 - 60, -40); g.lineTo(edge, -40); g.lineTo(edge - 120, LETTERS.high + 40); g.lineTo(x0 - 180, LETTERS.high + 40); g.clip();
        const paint = g.createLinearGradient(0, 0, 0, LETTERS.high); paint.addColorStop(0, '#d8101f'); paint.addColorStop(1, '#7d0713'); g.shadowColor = '#e0122088'; g.shadowBlur = 26 * k * (1 + 2 * (1 - rises(from, from + 1.2))); g.fillStyle = paint; g.fill(path); g.restore();
      }
      const shown = rises(TITLE + 3.5, TITLE + 4.5), size = Math.max(13, wide * .048); g.globalAlpha = shown; g.fillStyle = '#eee4dc'; g.font = `500 ${size}px Geist, system-ui, sans-serif`; (g as { letterSpacing?: string }).letterSpacing = `${size * (.30 + .10 * rises(TITLE + 3.5, ENDS))}px`;
      g.fillText('THE GREAT MIGRATION', w / 2 + size * .2, top + LETTERS.high * unit + size * 2.6); g.globalAlpha = 1; (g as { letterSpacing?: string }).letterSpacing = '0px';
    }
    // What is said of the name stands there already.
    if (!line || named && line[0] < TITLE + 5) return;
    const size = Math.min(26, Math.max(17, w * .021)); g.globalAlpha = Math.min(1, (time - line[0] + .1) / .25, (line[1] + .5 - time) / .3); g.font = `500 ${size}px Geist, system-ui, sans-serif`; g.shadowColor = '#000'; g.fillStyle = '#f4efe9';
    // Dark enough around it to be read on snow and sand.
    for (const soft of [1.1, .6, .2]) { g.shadowBlur = size * soft * k; g.fillText(line[2], w / 2, h - Math.max(34, h * .075)); } g.globalAlpha = 1; g.shadowBlur = 0;
  };
  const words = () => {
    const k = Math.min(2, devicePixelRatio), w = innerWidth, h = innerHeight, quiet = time < TITLE && !SAID.some(([at, until]) => time >= at - .1 && time < until + .5);
    if (page.width !== Math.round(w * k) || page.height !== Math.round(h * k)) { page.width = Math.round(w * k); page.height = Math.round(h * k); blank = true; ended = false; }
    if (quiet && blank || ended && time >= ENDS) return; ended = time >= ENDS; ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, page.width, page.height); blank = quiet; if (!quiet) write(ink, w, h, k);
  };

  window.Flyer = {
    cam, seen, dry, open, ahead, view(U, w, h) { see(w, h); U.set(v.subarray(0, 16), 0); U.set(v.subarray(16, 28), 20); },
    solid() { turning ||= birds.evolves([0, LYNX], turns); return birds.solid(everybody(), clock); }, light: () => light(), glow: () => glow(), over: () => over(), lines: () => [`trailer    ${time.toFixed(2)} s`, `next       ${place} of ${shots}`],
    ready() {
      // The forest's own music would play over it.
      window.Sound?.scene('film');
      // The name of the game too is drawn once where nobody sees it.
      const unseen = document.createElement('canvas'), k = Math.min(2, devicePixelRatio); unseen.width = innerWidth * k; unseen.height = innerHeight * k; time = TITLE + 2; write(unseen.getContext('2d')!, innerWidth, innerHeight, k); createImageBitmap(unseen).then(b => b.close());
      again(); runs = true;
      // Browsers allow sound only after a press. So the first one begins it again, to be heard, and after its end every one does.
      let pressed = false;
      const press = () => { if (!pressed && !window.Sound?.muted || time >= ENDS) again(); pressed = true; };
      document.getElementById('view')!.addEventListener('pointerdown', press); addEventListener('keydown', e => { if (!e.repeat && !(e.target as Element).closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) press(); });
    },
  };
  window.trailer = { at(to) { again(); if (to) time = x.trailer_go(id, to); sets(); words(); }, get time() { return time; }, ready: async () => { await Promise.all(TRAVELLERS.map(([seed, form]) => birds.ready(seed, form))); await birds.settled(); }, needs: biome => time < LEAVES[biome], write };
})();

interface Window { trailer?: {
  at(seconds: number): void; readonly time: number; /** Once every creature asked for so far has its full mesh. */ ready(): Promise<void>;
  /** Whether a biome is still to come, by its number. */ needs(biome: number): boolean; /** Draws what is read right now over a picture. */ write(g: CanvasRenderingContext2D, w: number, h: number, k: number): void;
} }
