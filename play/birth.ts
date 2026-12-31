// How somebody comes into the world, and how they leave it when they are beaten, drawn at their place in it. A birth is only a place, a time, a number, a species and a
// colour; everything one sees follows from these in birth.blood. So a birth told over the network looks the same for all
// who are near: `Births.begin` with the same words draws anybody's.

/** Who comes: the species, and the colour of its light, 0 to 1. */
type Comer = { species: string; tint: [number, number, number] };
/** `at` is on the clock of [[Births]], in seconds. */
interface Birth extends Comer { seed: number; x: number; y: number; z: number; yaw: number; at: number }

type Paint = { p: WebGLProgram; u(n: string): WebGLUniformLocation | null };
type Painter = (vertex: number, fragment: number) => Paint;

const Births = (() => {
  /** How a species appears: the shaders of its particles and of its ribbons (`shader` and `entrance` in play/look.blood), how many
   *  of each, and its call. `sky: false` is for one who comes without lightning from the sky, `strike` what is heard at that
   *  moment instead of thunder, `lead: 0` when that sound begins with its blow. `gone` is the shader of its departure when it is beaten (`departure` in play/look.blood) and
   *  `dust` how many particles that has. */
  type Way = { sparks: number; count: number; threads: number; many: number; call: string; sky?: false; strike?: string; lead?: 0; gone: number; dust: number };
  // One line for each species; its shaders stand in creatures/<name>/moves/birth.blood and death.blood. `birth` in birth.blood keeps the time.
  const WAYS: Record<string, Way> = {
    hoozap: { sparks: 2, count: 1300, threads: 3, many: 44, call: 'hoozap.hello', gone: 300, dust: 500 },
    joltlynx: { sparks: 204, count: 1300, threads: 205, many: 40, call: 'lynx.pounce', sky: false, strike: 'lynx.landing', lead: 0, gone: 300, dust: 500 },
    slizzle: { sparks: 200, count: 1500, threads: 201, many: 28, call: 'snake.spit', sky: false, strike: 'snake.eruption', gone: 301, dust: 900 },
    puddrake: { sparks: 202, count: 1400, threads: 203, many: 36, call: 'dragon.drop-shot', sky: false, strike: 'dragon.ring-wave', gone: 302, dust: 800 },
  };
  const PIECES = 6000, LONG = 16, STRIKE = 2.4, WHOLE = 4.7, LEAD = .3, PARTS = 2.4;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;

  type Ribbons = { va: WebGLVertexArrayObject; vbo: WebGLBuffer; n: number };
  /** A birth on this page: what belongs to its place, and its numbers of this moment. */
  type Shown = Birth & { foot: number; vessels: Ribbons; bolt: Ribbons; light: number; whole: number; veins: number; swing: number; phase: number; told: number };
  let shown: Shown[] = [], ear = { x: 0, y: 0, z: 0 }, clock = 0, begin = (_b: Birth): Shown => { throw Error('not open yet'); }, look = (_b: Shown) => {}, forget = (_b: Shown) => {};
  /** Those who were beaten a moment ago, where they were; `at` is on the clock, `foot` the ground below. */
  let parted: (Omit<Birth, 'yaw'> & { foot: number })[] = [], part = (_b: Omit<Birth, 'yaw' | 'at'>) => {};
  let glow = (_lens: Float32Array, _high: number, _cam: { x: number; y: number; z: number }) => {};
  /** What the forest gets, see ARRIVAL in biomes/voltwood/shaders.blood. */
  const numbers = new Float32Array(8);

  const open = (gl: WebGL2RenderingContext, x: PlayModule, paint: Painter, room: <A>(bytes: number) => At<A>) => {
    const line = paint(0, 1), ways = new Map<string, { way: Way; spark: Paint; thread: Paint; dust: Paint }>(), made = new Map<number, Paint>(), none = gl.createVertexArray();
    const painted = (n: number) => { let p = made.get(n); if (!p) made.set(n, p = paint(n, 1)); return p; };
    const known = (species: string) => { let w = ways.get(species); if (!w) { const way = WAYS[species]; ways.set(species, w = { way, spark: painted(way.sparks), thread: painted(way.threads), dust: painted(way.gone) }); } return w; };
    // All of them now, so that nobody's first entrance makes the picture stop.
    for (const species in WAYS) known(species);
    const bed = room<Float32Array>(PIECES * 32), out = room<Float32Array>(16);
    const ribbons = (n: number): Ribbons => {
      const va = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, bed, n * 8), gl.STATIC_DRAW);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null); return { va, vbo, n };
    };
    look = b => { b.phase = x.play_birth(out, 4, clock - b.at, calm); [b.light, b.whole, b.veins, b.swing] = new Float32Array(x.memory.buffer, out, 4); };
    begin = b => {
      const foot = x.play_ground(b.x, b.y, b.z), vessels = ribbons(x.play_vessels(bed, PIECES * 8, b.x, foot, b.z, b.seed)), bolt = ribbons(x.play_stroke(bed, PIECES * 8, b.seed));
      const s: Shown = { ...b, foot, vessels, bolt, light: 0, whole: 0, veins: 0, swing: 1, phase: 0, told: 0 }; look(s); shown.push(s); return s;
    };
    part = b => { if (!calm && WAYS[b.species]) parted.push({ ...b, at: clock, foot: x.play_ground(b.x, b.y, b.z) }); };
    forget = b => { for (const r of [b.vessels, b.bolt]) { gl.deleteVertexArray(r.va); gl.deleteBuffer(r.vbo); } };
    glow = (lens, high, cam) => {
      if (!shown.length && !parted.length) return;
      gl.blendEquation(gl.MAX); gl.bindVertexArray(none);
      for (const b of parted) {
        const p = known(b.species).dust; gl.useProgram(p.p); gl.uniform1i(p.u('uDepth'), 4); gl.uniformMatrix4fv(p.u('lens'), false, lens); gl.uniform3fv(p.u('tint'), b.tint);
        gl.uniform4f(p.u('heart'), b.x - cam.x, b.y - cam.y, b.z - cam.z, high); gl.uniform4f(p.u('when'), clock - b.at, 0, Math.max(0, b.y - b.foot), b.seed % 997); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, WAYS[b.species].dust);
      }
      for (const b of shown) {
        const s = clock - b.at; if (s < 0) continue;
        const { way, spark, thread } = known(b.species), px = b.x - cam.x, py = b.y - cam.y, pz = b.z - cam.z;
        gl.useProgram(line.p); gl.uniform1i(line.u('uDepth'), 4); gl.uniformMatrix4fv(line.u('lens'), false, lens); gl.uniform3fv(line.u('tint'), b.tint);
        gl.uniform4f(line.u('beats'), s - STRIKE, b.veins, calm ? 0 : 1, s);
        gl.uniform4f(line.u('heart'), px, b.foot - cam.y, pz, high); gl.bindVertexArray(b.vessels.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.vessels.n);
        if (!calm && way.sky !== false && s > STRIKE && s < STRIKE + 1.2) { gl.uniform4f(line.u('heart'), px, py, pz, high); gl.bindVertexArray(b.bolt.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.bolt.n); }
        gl.bindVertexArray(none);
        for (const [p, n] of [[spark, way.count], [thread, calm ? 0 : way.many * LONG]] as const) {
          if (!n) continue;
          gl.useProgram(p.p); gl.uniform1i(p.u('uDepth'), 4); gl.uniformMatrix4fv(p.u('lens'), false, lens); gl.uniform3fv(p.u('tint'), b.tint);
          gl.uniform4f(p.u('heart'), px, py, pz, high); gl.uniform4f(p.u('when'), s, STRIKE, b.y - b.foot, b.seed % 997); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        }
      }
      gl.blendEquation(gl.FUNC_ADD); gl.bindVertexArray(null);
    };
  };

  return {
    numbers, open,
    glow: (lens: Float32Array, high: number, cam: { x: number; y: number; z: number }) => glow(lens, high, cam),
    /** Seconds since the page began. */
    get clock() { return clock; },
    begin: (b: Birth) => begin(b),
    /** Somebody was beaten there: the line's own departure is drawn at the place. */
    part: (b: Omit<Birth, 'yaw' | 'at'>) => part(b),
    /** Moves all births on. */
    step(dt: number) {
      clock += dt; parted = parted.filter(b => clock - b.at < PARTS); if (!shown.length) return;
      for (const b of shown) {
        look(b); const s = clock - b.at, near = Math.hypot(b.x - ear.x, b.y - ear.y, b.z - ear.z), metres = Math.max(25, near);
        // Thunder comes from the sky, far away; what a line has instead is heard from its place, and begins `LEAD` before the blow.
        const { strike, lead = LEAD } = WAYS[b.species];
        if (!b.told && s >= STRIKE - (strike ? lead : 0)) { b.told = 1; window.Sound?.play(strike ?? 'forest.thunder', { metres: strike ? Math.max(5, near) : metres, wait: true }); }
        if (b.told === 1 && s >= WHOLE - .5) { b.told = 2; if (metres < 60) window.Sound?.play(WAYS[b.species].call, { wait: true }); }
      }
      shown = shown.filter(b => { if (b.phase < 3) return true; forget(b); return false; });
    },
    /** Sets the forest's numbers for a camera: the brightest birth lights what stands around it. */
    feel(cam: { x: number; y: number; z: number }) {
      ear = cam; let b: Shown | null = null; for (const s of shown) if (s.light > (b?.light ?? .002)) b = s;
      if (b) numbers.set([b.x - cam.x, b.y - cam.y, b.z - cam.z, b.light, ...b.tint, 0]); else numbers.fill(0);
    },
    /** For pictures: only this birth, at a moment of it. */
    pose(b: Omit<Birth, 'at'>, s: number) { shown.forEach(forget); shown = []; const now = begin({ ...b, at: clock - s }); return now; },
  };
})();
