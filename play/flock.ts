// Draws every Hoozap in the picture, whoever steers him: the player, the wild ones, and other players. Each one is a number,
// which decides how he looks, and the 72 numbers `drawn` in play/root.blood writes for him.
//
// Each mesh exists in three steps of detail, see `Mesh` in creatures/hoozap/shape/kit.blood. The nearest get the fuller ones,
// as long as all together stay below a limit. Meshes are grown in a worker: until his own is there he is drawn in a simpler
// one, or appears a moment later. The picture never waits.
//
// Hoovolt and Thunderhoo (play/forms.ts) have modules and shaders of their own. They are loaded only when somebody near has
// that form, and until all of it is ready he is drawn as the Hoozap he was. A graphics card gets a shader ready only when
// it first draws with it, which can take a second. So each is drawn once beforehand, one in a picture, on a single pixel.

type InFlock = {
  seed: number;
  numbers: Float32Array;
  /** Which of the forms in play/forms.ts, 0 when it is not said. */
  form?: number;
  /** While he evolves: how much of him is there, how far he is light, 1 if he is the old form, and the seconds. See creatures/evolutions/wrap.blood. */
  evolve?: readonly [number, number, number, number];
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
  /** Resolves once this Hoozap can be drawn in full, in this form. */
  ready(seed: number, form?: number): Promise<void>;
  /** Whether that is so already. If not, it is on its way. */
  has(seed: number, form: number): boolean;
  /** Gets the shaders ready with which one form becomes another: `wrap` stands behind both halves of their own. True once they are. */
  evolves(forms: readonly number[], wrap: readonly [string, string]): boolean;
  /** The 28 numbers that set him apart, as shape/looks.blood lists them. */
  kin(seed: number): Float32Array;
  /** The colour of his lightning, from 0 to 1. */
  tint(seed: number): [r: number, g: number, b: number];
  /** For pictures: draws all, the player too, in this detail; -1 chooses again. */
  only(detail: number): void;
  /** For pictures: waits for every mesh that was asked for. */
  settled(): Promise<void>;
};

type Paint = { p: WebGLProgram; u(name: string): WebGLUniformLocation | null };
/** Makes programs beside the game: `make` begins with it, and `made` says without waiting whether it is done, where the browser can tell. */
const Programs = (gl: WebGL2RenderingContext) => {
  const patient = gl.getExtension('KHR_parallel_shader_compile');
  return {
    make(...half: [vertex: string, fragment: string]): Paint {
      const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
      for (const [i, t] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) { const s = gl.createShader(t)!; gl.shaderSource(s, half[i]); gl.compileShader(s); gl.attachShader(p, s); }
      gl.linkProgram(p); return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
    },
    made({ p }: Paint, wait = false) {
      if (!wait && patient && !gl.getProgramParameter(p, patient.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(`shader: ${gl.getAttachedShaders(p)?.map(s => gl.getShaderInfoLog(s)).join(' ')} ${gl.getProgramInfoLog(p)}`); return true;
    },
  };
};

/** A module of one form. All of them have the same doors behind their own name. */
type Doors = BloodModule & Record<string, (...a: number[]) => number>;

const Flock = (gl: WebGL2RenderingContext, owl: HoozapModule, small: boolean, load: (file: string) => Promise<BloodModule>): Flock => {
  const WORDS = 8, DETAILS = 3, LONG_EARS = 2;
  /** Triangles for all but the player's own, and up to which distance in metres each detail is used. */
  const LIMIT = small ? 60000 : 420000, REACH = small ? [0, 16] : [9, 42], SIZE = [[98000, 25000, 9000], [105000, 27000, 10700], [128000, 39500, 15800]];
  type Grown = { mesh: WebGLVertexArrayObject; buffers: WebGLBuffer[]; ni: number; nh: number; /** From here on, up to `ni`, only his skin. */ skin: number; used: number };
  const grown = new Map<string, Grown>(), asked = new Map<string, Promise<void>>(), done = new Map<string, () => void>();
  /** How many meshes of each detail are kept. */
  const KEEP = small ? [2, 6, 6] : [6, 16, 6];
  let picture = 0, only = -1;

  // ---- the modules and shaders of his forms

  /** `full` draws all of him, `half` leaves out what is not there yet and lights the edge of it, `mask` only marks how near his skin is, and `turn` is for when he evolves. */
  type Use = 'full' | 'half' | 'mask' | 'turn';
  type Kind = { x: Doors; textAt: At<Uint8Array>; kinAt: At<Float32Array>; kins: Map<number, Float32Array>; sets: Partial<Record<Use, Paint>>; /** Being made, and made but not drawn with yet. */ made: Partial<Record<Use, Paint>>; asked: Set<Use> };
  const kinds: (Kind | undefined)[] = [], loading = new Map<number, Promise<void>>();
  const kindOf = (module: BloodModule): Kind => { const x = module as Doors, textAt = x.blood_alloc(65536, 16) >>> 0 as At<Uint8Array>, kinAt = x.blood_alloc(112, 16) >>> 0 as At<Float32Array>; if (!textAt || !kinAt) throw Error('out of memory'); return { x, textAt, kinAt, kins: new Map(), sets: {}, made: {}, asked: new Set() }; };
  const programs = Programs(gl); let wrap: readonly [string, string] = ['', ''];
  /** Begins to make a program, which the browser does beside the game. */
  const make = (form: number, set: Use): Paint => {
    const { x, textAt } = kinds[form]!, half = (i: 0 | 1) => {
      // Making the text may move the memory, so its buffer is only looked up afterwards.
      const n = x[`${Forms.ALL[form].key}_shader`](i, textAt, 65536); let code = new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n));
      if (set === 'half' && i) code = code.replace(/(#version.*\n)/, '$1#define BORN\n'); if (set === 'mask' && i) code = '#version 300 es\nprecision highp float;\nvoid main(){}'; if (set === 'turn') code = code.replace('void main(){', 'void body_(){') + wrap[i]; return code;
    };
    return programs.make(half(0), half(1));
  };
  const ask = (form: number, set: Use) => { const k = kinds[form]!; if (k.asked.has(set)) return; k.asked.add(set); k.made[set] = make(form, set); };
  const SETS: Use[] = ['full', 'half', 'mask'];
  /** Loads a form and has its shaders made. */
  const open = (form: number) => { let p = loading.get(form); if (!p) { p = load(`${Forms.ALL[form].key}.wasm`).then(m => { kinds[form] = kindOf(m); for (const s of SETS) ask(form, s); void grow(0, 2, form); }); loading.set(form, p); p.catch(e => { console.error('form', e); setTimeout(() => loading.delete(form), 5000); }); } return p; };
  const drawable = (form: number) => { const k = kinds[form]; if (!k) void open(form).catch(() => {}); return !!k && SETS.every(s => form === 0 && s === 'mask' || k.sets[s]); };
  // Hoozap himself is needed before anything can begin, so his are waited for.
  kinds[0] = kindOf(owl); loading.set(0, Promise.resolve()); for (const s of ['full', 'half'] as const) { const p = make(0, s); programs.made(p, true); kinds[0].sets[s] = p; kinds[0].asked.add(s); }
  /** One new program a picture is drawn with, first solid and then as light, on one pixel at the picture's corner. */
  let warming: { form: number; set: Use; paint: Paint } | null = null;
  const warm = (solid: boolean) => {
    if (solid) { warming = null; for (const [form, k] of kinds.entries()) if (k && !warming) for (const set of Object.keys(k.made) as Use[]) { const paint = k.made[set]!, g = grown.get(`${form}:0:2`); if (g && programs.made(paint)) { warming = { form, set, paint }; break; } } }
    if (!warming) return; const { form, set, paint } = warming, g = grown.get(`${form}:0:2`)!;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); wear(paint, { seed: 0, numbers: still, form, whole: 1, tint: [1, 1, 1], evolve: [1, 0, 0, 0] }, 0); gl.bindVertexArray(g.mesh);
    if (set === 'mask') { if (solid) marked(() => gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, 0)); } else shining(form, !solid, () => gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, 0));
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); if (!solid) { const k = kinds[form]!; k.sets[set] = paint; delete k.made[set]; }
  };
  const still = new Float32Array(72);

  const worker = new Worker(URL.createObjectURL(new Blob([`
    const CAP = 1500000, open = {};
    const begin = name => open[name] ??= (async () => {
      const x = (await WebAssembly.instantiateStreaming(fetch(${JSON.stringify(new URL(`${BASE}`, location.href).href)} + name + '.wasm?${MARK}'))).instance.exports; if (x.__wasm_call_ctors) x.__wasm_call_ctors();
      const out = x.blood_alloc(CAP * 4, 16) >>> 0, count = x.blood_alloc(12, 16) >>> 0; if (!out || !count) throw Error('out of memory'); return { x, out, count };
    })();
    // What lies on top is drawn first, so that what it hides needs no paint: small feathers from their tips on, long feathers, and last his skin. As in creatures/evolutions/form.ts.
    const sorted = (kinds, i, ni) => {
      const turn = v => { const o = v * ${WORDS * 4}, k = kinds[o + 24]; return k <= 2 ? 6 : k <= 5 ? 5 : k >= 11 && k <= 13 ? 3 - (kinds[o + 26] >> 6) : 4; };
      const to = new Uint32Array(i.length), turns = new Uint8Array(ni / 3), at = [0, 0, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < ni; k += 3) at[1 + (turns[k / 3] = turn(i[k]))] += 3; for (let k = 1; k < 8; k++) at[k] += at[k - 1]; const skin = at[6];
      for (let k = 0; k < ni; k += 3) { const n = at[turns[k / 3]]; to[n] = i[k]; to[n + 1] = i[k + 1]; to[n + 2] = i[k + 2]; at[turns[k / 3]] += 3; } to.set(i.subarray(ni), ni); i.set(to); return skin;
    };
    onmessage = async e => {
      const { key, seed, detail, name } = e.data, { x, out, count } = await begin(name);
      if (!x[name + '_build_form'](seed, detail, out, CAP, count, 3)) throw Error('mesh buffer too small');
      const [nv, ni, nh] = new Uint32Array(x.memory.buffer, count, 3), end = out + nv * ${WORDS * 4};
      const corners = x.memory.buffer.slice(out, end), index = x.memory.buffer.slice(end, end + (ni + nh) * 4), i = new Uint32Array(index), skin = name === 'hoozap' ? ni : sorted(new Uint8Array(corners), i, ni);
      // The first corner of a triangle decides, as in the forest: see WEBGL_provoking_vertex in biomes/voltwood/host.ts.
      if (${!!gl.getExtension('WEBGL_provoking_vertex')}) for (let k = 0; k < i.length; k += 3) { const last = i[k + 2]; i[k + 2] = i[k + 1]; i[k + 1] = i[k]; i[k] = last; }
      postMessage({ key, detail, ni, nh, skin, corners, index }, [corners, index]);
    };`], { type: 'text/javascript' })));
  worker.onerror = e => console.error('flock', e.message);
  worker.onmessage = (e: MessageEvent<{ key: string; detail: number; ni: number; nh: number; skin: number; corners: ArrayBuffer; index: ArrayBuffer }>) => {
    const { key, detail, ni, nh, skin, corners, index } = e.data, mesh = gl.createVertexArray(), buffers = [gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const part = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    part(0, 3, gl.FLOAT, false, 0); part(1, 3, gl.BYTE, true, 12); part(2, 3, gl.UNSIGNED_SHORT, true, 16); part(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); part(5, 2, gl.UNSIGNED_BYTE, true, 26); part(6, 2, gl.UNSIGNED_SHORT, true, 28);
    gl.bindVertexArray(null); grown.set(key, { mesh, buffers, ni, nh, skin, used: picture });
    // The ones not seen for longest make room, but never one from the last pictures, nor the simplest of each form.
    const same = [...grown].filter(([k, g]) => k.endsWith(`:${detail}`) && !k.endsWith(':0:2') && g.used < picture - 2).sort((a, b) => a[1].used - b[1].used);
    let many = [...grown.keys()].filter(k => k.endsWith(`:${detail}`)).length;
    for (const [k, g] of same) { if (many-- <= KEEP[detail]) break; gl.deleteVertexArray(g.mesh); for (const b of g.buffers) gl.deleteBuffer(b); grown.delete(k); asked.delete(k); }
    done.get(key)?.(); done.delete(key);
  };

  /** In the distance nobody can tell one's feathers from another's, so all share a mesh and only the long ears have their own. */
  const shape = (seed: number, detail: number) => detail === 2 ? (owl.hoozap_kind(seed) === LONG_EARS ? 24 : 0) : seed;
  const grow = (seed: number, detail: number, form: number) => {
    const s = shape(seed, detail), key = `${form}:${s}:${detail}`; let p = asked.get(key);
    if (!p) { p = new Promise(ok => done.set(key, ok)); asked.set(key, p); worker.postMessage({ key, seed: s, detail, name: Forms.ALL[form].key }); }
    return p;
  };
  const find = (seed: number, detail: number, form: number) => { const g = grown.get(`${form}:${shape(seed, detail)}:${detail}`); if (g) g.used = picture; else void grow(seed, detail, form); return g; };
  void grow(0, 2, 0);

  /** The numbers of one bird in a form. */
  const kinIn = (seed: number, form: number) => {
    const { x, kins, kinAt } = kinds[form]!; let k = kins.get(seed);
    if (!k) { x[`${Forms.ALL[form].key}_traits`](seed, -1, kinAt, 28); k = new Float32Array(x.memory.buffer, kinAt, 28).slice(); if (kins.size > 200) kins.clear(); kins.set(seed, k); }
    return k;
  }, kin = (seed: number) => kinIn(seed, 0);

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  /** Whether any of him can be in the picture: his middle in the lens, with room for his wings. */
  const visible = (m: Float32Array) => { const w = m[15], far = w + 4; return w > -1.5 && Math.abs(m[12]) < far && Math.abs(m[13]) < far; };
  /** Metres from the camera to him: `drawn` counts the eye in units of his mesh. */
  const metres = (b: InFlock) => Math.hypot(b.numbers[16], b.numbers[17], b.numbers[18]) * Forms.ALL[b.form ?? 0].unit;
  /** The same bird as a Hoozap, for as long as his form can't be drawn. */
  const plain = (b: InFlock): InFlock => {
    if (!b.form || drawable(b.form)) return b; const k = Forms.ALL[0].unit / Forms.ALL[b.form].unit, numbers = b.numbers.slice();
    for (let i = 0; i < 12; i++) numbers[i] *= k; for (let i = 16; i < 19; i++) numbers[i] /= k; return { ...b, numbers, form: 0 };
  };

  type Shown = { b: InFlock; g: Grown; form: number };
  let last: Shown[] = [], time = 0;
  const NONE = [0, 0, 0, 0] as const, SOLES = [1.36, 2.06, 1.29], CLOUDY = 2;
  const wear = (bird: Paint, b: InFlock, aura: number) => {
    const form = b.form ?? 0; gl.useProgram(bird.p); if (b.whole !== undefined) gl.uniform4f(bird.u('born'), b.whole, b.tint?.[0] ?? 1, b.tint?.[1] ?? 1, b.tint?.[2] ?? 1);
    if (b.evolve) { gl.uniform4f(bird.u('evolve'), ...b.evolve); gl.uniform1f(bird.u('soles'), SOLES[form]); gl.uniform1f(bird.u('aura'), aura); }
    gl.uniform4f(bird.u('burst'), ...(b.burst ?? NONE));
    const n = b.numbers, t = time + (b.me ? 0 : b.seed % 97 * 1.37);
    gl.uniform4fv(bird.u('U'), n.subarray(0, 32)); gl.uniform4fv(bird.u('rig'), n.subarray(32, 60)); gl.uniform3fv(bird.u('turn'), n.subarray(60, 63)); gl.uniform4fv(bird.u('feet'), n.subarray(64, 72)); gl.uniform4fv(bird.u('kin'), kinIn(b.seed, form));
    gl.uniform3f(bird.u('pulse'), t, b.charge ?? 0, blink(t)); gl.uniform1f(bird.u('surge'), Math.max(surge(t), b.charge ?? 0));
    gl.uniform1f(bird.u('scene'), .86); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
    gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), .35); gl.uniform2f(bird.u('gaze'), 0, 0);
  };
  const pose = ({ b, form }: Shown, aura = 0) => { const k = kinds[form]!.sets; wear(b.evolve ? k.turn! : (b.whole ?? 1) < 1 ? k.half! : k.full!, b, aura); };
  /** Marks only how near something is, without paint. */
  const marked = (draw: () => void) => { gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2); draw(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); };
  /** Shine is added to the picture. Thunderhoo's also holds see-through cloud, which is laid over it. */
  const shining = (form: number, shine: boolean, draw: () => void) => { const veil = shine && form === CLOUDY; if (veil) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); draw(); if (veil) gl.blendFunc(gl.ONE, gl.ONE); };
  return {
    kin, ready: async (seed, form = 0) => { await open(form); await grow(seed, 0, form); },
    has(seed, form) { const ok = drawable(form); return !!kinds[form] && !!find(seed, 0, form) && ok; },
    evolves(forms, by) { wrap = by; let ok = true; for (const f of forms) { if (!kinds[f]) { void open(f).catch(() => {}); ok = false; continue; } ask(f, 'turn'); ok &&= !!kinds[f].sets.turn; } return ok; },
    tint(seed) {
      // The same as `zap` in creatures/hoozap/look/shaders.blood does with the cyan of his lightning.
      const k = kin(seed), [r, g, b] = [.10, .72, .92];
      return [0, 1, 2].map(i => Math.min(1, Math.max(0, r + (g - r) * k[20 + i] + (b - r) * k[24 + i]))) as [number, number, number];
    },
    only(detail) { only = detail; },
    async settled() { await Promise.all(asked.values()); },
    solid(all, clock) {
      picture++; time = clock % 1000; last = [];
      const near = all.filter(b => b.me || visible(b.numbers)).map(plain).map(b => ({ b, d: b.me ? -1 : metres(b) })).sort((p, q) => (p.d - (p.b.player ? 30 : 0)) - (q.d - (q.b.player ? 30 : 0)));
      // Everyone gets the simplest detail, and what is left of the limit goes to the nearest.
      let left = LIMIT - near.reduce((n, { b }) => n + SIZE[b.form ?? 0][2], 0), sum = 0;
      for (const { b, d } of near) {
        const form = b.form ?? 0, size = SIZE[form], large = Forms.ALL[form].large; let detail = 2;
        if (b.me) detail = 0; else for (let f = 0; f < 2; f++) if (d < REACH[f] * large && left >= size[f] - size[2]) { detail = f; left -= size[f] - size[2]; break; }
        if (only >= 0) detail = only;
        let g: Grown | undefined; for (let f = detail; f < DETAILS && !g; f++) g = find(b.seed, f, form);
        if (g) last.push({ b, g, form });
      }
      for (const s of last) {
        const { b, g, form } = s, there = b.evolve ? b.evolve[0] : b.whole ?? 1; gl.bindVertexArray(g.mesh);
        // First his skin without any paint: whatever is behind it is never seen.
        if (g.skin < g.ni && there >= 1 && !b.burst?.[0]) { wear(kinds[form]!.sets.mask!, b, 0); marked(() => gl.drawElements(gl.TRIANGLES, g.ni - g.skin, gl.UNSIGNED_INT, g.skin * 4)); }
        pose(s); gl.drawElements(gl.TRIANGLES, g.ni, gl.UNSIGNED_INT, 0); sum += (g.ni + g.nh) / 3;
      }
      warm(true); gl.bindVertexArray(null); return sum;
    },
    light() {
      for (const s of last) {
        const { b, g, form } = s; if (!b.me && metres(b) > 40 * Forms.ALL[form].large) continue;
        // What shines on him goes out while he is all light, and he glows: his skin twice more, a little larger each time.
        const heat = b.evolve?.[1] ?? 0;
        if (heat < 1 || form === CLOUDY) { pose(s); gl.bindVertexArray(g.mesh); shining(form, true, () => gl.drawElements(gl.TRIANGLES, g.nh, gl.UNSIGNED_INT, g.ni * 4)); }
        const thin = heat > .02 ? find(b.seed, 1, form) : undefined; if (thin) for (const aura of [.07, .17]) { pose(s, aura); gl.bindVertexArray(thin.mesh); gl.drawElements(gl.TRIANGLES, thin.ni, gl.UNSIGNED_INT, 0); }
      }
      warm(false); gl.bindVertexArray(null);
    },
  };
};
