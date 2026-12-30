// Draws every Hoozap in the picture, whoever steers him: the player, the wild ones, and other players. Each one is a number,
// which decides how he looks, and the 72 numbers `drawn` in play/root.blood writes for him.
//
// He exists in three forms, see `Mesh` in creatures/hoozap/shape/kit.blood. The nearest get the fuller ones, as long as
// all together stay below a limit. Meshes are grown in a worker: until his own is there he is drawn in a simpler form, or
// appears a moment later. The picture never waits.

type InFlock = {
  seed: number;
  numbers: Float32Array;
  /** The one the camera follows, always in full. */
  me?: boolean;
  /** How much of him is there while he is born, 0 to 1, and the light on the edge of it. */
  whole?: number; tint?: readonly number[];
  /** How far an attack has taken him apart, 0 to 1, and the way he goes in his own axes. */
  burst?: readonly [number, number, number, number];
  /** How brightly he crackles beyond what he does by himself, 0 to 1. */
  charge?: number;
  /** Somebody else's: comes before the wild ones when the limit is tight. */
  player?: boolean;
};

type Flock = {
  /** Draws them into the picture and returns how many triangles that took. */
  solid(all: InFlock[], clock: number): number;
  /** Adds the shine of their feathers, for those `solid` has just drawn. */
  light(): void;
  /** Resolves once this Hoozap can be drawn in full. */
  ready(seed: number): Promise<void>;
  /** The 28 numbers that set him apart, as shape/looks.blood lists them. */
  kin(seed: number): Float32Array;
  /** The colour of his lightning, from 0 to 1. */
  tint(seed: number): [r: number, g: number, b: number];
  /** For pictures: draws all, the player too, in this form; -1 chooses again. */
  only(form: number): void;
  /** For pictures: waits for every mesh that was asked for. */
  settled(): Promise<void>;
};

const Flock = (gl: WebGL2RenderingContext, owl: HoozapModule, small: boolean): Flock => {
  const WORDS = 8, FORMS = 3, LONG_EARS = 2;
  /** Triangles for all but the player's own, and up to which distance in metres each form is used. */
  const LIMIT = small ? 60000 : 420000, REACH = small ? [0, 16] : [9, 42], SIZE = [98000, 25000, 9000];
  type Grown = { mesh: WebGLVertexArrayObject; buffers: WebGLBuffer[]; ni: number; nh: number; used: number };
  const grown = new Map<string, Grown>(), asked = new Map<string, Promise<void>>(), done = new Map<string, () => void>();
  /** How many meshes of each form are kept. */
  const KEEP = small ? [2, 6, 2] : [6, 16, 2];
  let picture = 0, only = -1;

  const text = owl.blood_alloc(65536, 16) >>> 0 as At<Uint8Array>, kinAt = owl.blood_alloc(112, 16) >>> 0 as At<Float32Array>;
  if (!text || !kinAt) throw Error('out of memory');
  const program = (born: boolean) => {
    const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
    for (const [i, t] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) {
      // Making the text may move the memory, so its buffer is only looked up afterwards.
      const n = owl.hoozap_shader(i, text, 65536), s = gl.createShader(t)!; const code = new TextDecoder().decode(new Uint8Array(owl.memory.buffer, text, n)); gl.shaderSource(s, born && i ? code.replace(/(#version.*\n)/, '$1#define BORN\n') : code); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link');
    return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
  };
  // While only a part of him is there, a shader that leaves out the rest and lights the edge.
  const full = program(false), half = program(true);

  const worker = new Worker(URL.createObjectURL(new Blob([`
    const CAP = 1500000; let x, out, count;
    const begin = (async () => {
      x = (await WebAssembly.instantiateStreaming(fetch(${JSON.stringify(new URL(`${BASE}hoozap.wasm?${MARK}`, location.href).href)}))).instance.exports; if (x.__wasm_call_ctors) x.__wasm_call_ctors();
      out = x.blood_alloc(CAP * 4, 16) >>> 0; count = x.blood_alloc(12, 16) >>> 0; if (!out || !count) throw Error('out of memory');
    })();
    onmessage = async e => {
      await begin; const { key, seed, form } = e.data;
      if (!x.hoozap_build_form(seed, form, out, CAP, count, 3)) throw Error('mesh buffer too small');
      const [nv, ni, nh] = new Uint32Array(x.memory.buffer, count, 3), end = out + nv * ${WORDS * 4};
      const corners = x.memory.buffer.slice(out, end), index = x.memory.buffer.slice(end, end + (ni + nh) * 4);
      // The first corner of a triangle decides, as in the forest: see WEBGL_provoking_vertex in biomes/voltwood/host.ts.
      const i = new Uint32Array(index); if (${!!gl.getExtension('WEBGL_provoking_vertex')}) for (let k = 0; k < i.length; k += 3) { const last = i[k + 2]; i[k + 2] = i[k + 1]; i[k + 1] = i[k]; i[k] = last; }
      postMessage({ key, form, ni, nh, corners, index }, [corners, index]);
    };`], { type: 'text/javascript' })));
  worker.onerror = e => console.error('flock', e.message);
  worker.onmessage = (e: MessageEvent<{ key: string; form: number; ni: number; nh: number; corners: ArrayBuffer; index: ArrayBuffer }>) => {
    const { key, form, ni, nh, corners, index } = e.data, mesh = gl.createVertexArray(), buffers = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const part = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    part(0, 3, gl.FLOAT, false, 0); part(1, 3, gl.BYTE, true, 12); part(2, 3, gl.UNSIGNED_SHORT, true, 16); part(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); part(5, 2, gl.UNSIGNED_BYTE, true, 26); part(6, 2, gl.UNSIGNED_SHORT, true, 28);
    gl.bindVertexArray(null); grown.set(key, { mesh, buffers, ni, nh, used: picture });
    // The ones not seen for longest make room, but never one from the last pictures.
    const same = [...grown].filter(([k, g]) => k.endsWith(`:${form}`) && g.used < picture - 2).sort((a, b) => a[1].used - b[1].used);
    let many = [...grown.keys()].filter(k => k.endsWith(`:${form}`)).length;
    for (const [k, g] of same) { if (many-- <= KEEP[form]) break; gl.deleteVertexArray(g.mesh); for (const b of g.buffers) gl.deleteBuffer(b); grown.delete(k); asked.delete(k); }
    done.get(key)?.(); done.delete(key);
  };

  /** In the distance nobody can tell one's feathers from another's, so all share a mesh and only the long ears have their own. */
  const shape = (seed: number, form: number) => form === 2 ? (owl.hoozap_kind(seed) === LONG_EARS ? 24 : 0) : seed;
  const grow = (seed: number, form: number) => {
    const s = shape(seed, form), key = `${s}:${form}`; let p = asked.get(key);
    if (!p) { p = new Promise(ok => done.set(key, ok)); asked.set(key, p); worker.postMessage({ key, seed: s, form }); }
    return p;
  };
  const find = (seed: number, form: number) => { const g = grown.get(`${shape(seed, form)}:${form}`); if (g) g.used = picture; else void grow(seed, form); return g; };
  void grow(0, 2);

  const kins = new Map<number, Float32Array>();
  const kin = (seed: number) => {
    let k = kins.get(seed);
    if (!k) { owl.hoozap_traits(seed, -1, kinAt, 28); k = new Float32Array(owl.memory.buffer, kinAt, 28).slice(); if (kins.size > 200) kins.clear(); kins.set(seed, k); }
    return k;
  };

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  /** Whether any of him can be in the picture: his middle in the lens, with room for his wings. */
  const visible = (m: Float32Array) => { const w = m[15], far = w + 4; return w > -1.5 && Math.abs(m[12]) < far && Math.abs(m[13]) < far; };
  /** Metres from the camera to him. A unit of his mesh is as long as the first column says before the lens takes it. */
  const metres = (m: Float32Array) => Math.hypot(m[16], m[17], m[18]) * .30;

  let last: { b: InFlock; g: Grown }[] = [], time = 0;
  const NONE = [0, 0, 0, 0] as const;
  const pose = (b: InFlock) => {
    const whole = b.whole ?? 1, bird = whole < 1 ? half : full; gl.useProgram(bird.p); if (whole < 1) gl.uniform4f(bird.u('born'), whole, b.tint![0], b.tint![1], b.tint![2]);
    gl.uniform4f(bird.u('burst'), ...(b.burst ?? NONE));
    const n = b.numbers, t = time + (b.me ? 0 : b.seed % 97 * 1.37);
    gl.uniform4fv(bird.u('U'), n.subarray(0, 32)); gl.uniform4fv(bird.u('rig'), n.subarray(32, 60)); gl.uniform3fv(bird.u('turn'), n.subarray(60, 63)); gl.uniform4fv(bird.u('feet'), n.subarray(64, 72)); gl.uniform4fv(bird.u('kin'), kin(b.seed));
    gl.uniform3f(bird.u('pulse'), t, b.charge ?? 0, blink(t)); gl.uniform1f(bird.u('surge'), Math.max(surge(t), b.charge ?? 0));
    gl.uniform1f(bird.u('scene'), .86); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
    gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35); gl.uniform2f(bird.u('gaze'), 0, 0);
  };
  return {
    kin, ready: seed => grow(seed, 0),
    tint(seed) {
      // The same as `zap` in creatures/hoozap/look/shaders.blood does with the cyan of his lightning.
      const k = kin(seed), [r, g, b] = [.10, .72, .92];
      return [0, 1, 2].map(i => Math.min(1, Math.max(0, r + (g - r) * k[20 + i] + (b - r) * k[24 + i]))) as [number, number, number];
    },
    only(form) { only = form; },
    async settled() { await Promise.all(asked.values()); },
    solid(all, clock) {
      picture++; time = clock % 1000; last = [];
      const near = all.filter(b => b.me || visible(b.numbers)).map(b => ({ b, d: b.me ? -1 : metres(b.numbers) })).sort((p, q) => (p.d - (p.b.player ? 30 : 0)) - (q.d - (q.b.player ? 30 : 0)));
      // Everyone gets the simplest form, and what is left of the limit goes to the nearest.
      let left = LIMIT - near.length * SIZE[2], sum = 0;
      for (const { b, d } of near) {
        let form = 2;
        if (b.me) form = 0; else for (let f = 0; f < 2; f++) if (d < REACH[f] && left >= SIZE[f] - SIZE[2]) { form = f; left -= SIZE[f] - SIZE[2]; break; }
        if (only >= 0) form = only;
        let g: Grown | undefined; for (let f = form; f < FORMS && !g; f++) g = find(b.seed, f);
        if (g) last.push({ b, g });
      }
      for (const { b, g } of last) { pose(b); gl.bindVertexArray(g.mesh); gl.drawElements(gl.TRIANGLES, g.ni, gl.UNSIGNED_INT, 0); sum += (g.ni + g.nh) / 3; }
      gl.bindVertexArray(null); return sum;
    },
    light() {
      for (const { b, g } of last) { if (!b.me && metres(b.numbers) > 40) continue; pose(b); gl.bindVertexArray(g.mesh); gl.drawElements(gl.TRIANGLES, g.nh, gl.UNSIGNED_INT, g.ni * 4); }
      gl.bindVertexArray(null);
    },
  };
};
