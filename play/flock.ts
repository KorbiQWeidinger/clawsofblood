// Draws every creature in the picture, whoever steers him: the player, the wild ones, and other players. Each one is a number,
// which decides how he looks, and the 72 numbers `drawn` in play/root.blood writes for him.
//
// Each mesh exists in three steps of detail, see `Mesh` in creatures/hoozap/shape/kit.blood. The nearest get the fuller ones,
// as long as all together stay below a limit. Meshes are grown in a worker: until his own is there he is drawn in a simpler
// one, or appears a moment later. The picture never waits.
//
// Hoovolt and Thunderhoo (play/forms.ts) have modules and shaders of their own. They are loaded only when somebody near has
// that form, and until all of it is ready he is drawn as the Hoozap he was. All snakes share one module and its shaders, which
// learn from `stage` which form it is; until theirs is there they can't be drawn at all. A graphics card gets a shader ready only when
// it first draws with it, which can take a second. So each is drawn once beforehand, one in a picture, on a single pixel.

type InFlock = {
  seed: number;
  numbers: Float32Array;
  /** Which of the forms in play/forms.ts, 0 when it is not said. */
  form?: number;
  /** For those who have more joints than `numbers` holds: what `play_limbs` in play/flames.blood says of them. */
  body?: Float32Array | undefined;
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
  kin(seed: number, form?: number): Float32Array;
  /** The colour of his lightning or his fire, from 0 to 1. */
  tint(seed: number, form?: number): [r: number, g: number, b: number];
  /** Which look he has, by its number, and how often one like that is met. */
  look(seed: number, form: number): { kind: number; met: number };
  /** For pictures: draws all, the player too, in this detail; -1 chooses again. */
  only(detail: number): void;
  /** For pictures: waits for every mesh that was asked for. */
  settled(): Promise<void>;
};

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

const Flock = (gl: WebGL2RenderingContext, owl: HoozapModule, small: boolean, load: (file: string) => Promise<BloodModule>, /** What lets somebody appear who has no shader for that, see `FADE_F` in flames.blood. */ fade: string, /** What brings colours into the forest's light, see `SCENE_F` there. */ graded: string): Flock => {
  const WORDS = 8, DETAILS = 3, LONG_EARS = 2, /** From this form on it is no owl. */ OWLS = 3;
  /** Triangles for all but the player's own, and up to which distance in metres each detail is used. */
  const LIMIT = small ? 60000 : 420000, REACH = small ? [0, 16] : [9, 42];
  type Grown = { mesh: WebGLVertexArrayObject; buffers: WebGLBuffer[]; ni: number; nh: number; /** From here on, up to `ni`, only his skin. */ skin: number; used: number };
  const grown = new Map<string, Grown>(), asked = new Map<string, Promise<void>>(), done = new Map<string, () => void>();
  /** How many meshes of each detail are kept. */
  const KEEP = small ? [2, 6, 6] : [6, 16, 6];
  let picture = 0, only = -1;

  // ---- the modules and shaders of his forms

  /** `full` draws all of him, `half` leaves out what is not there yet and lights the edge of it, `mask` only marks how near his skin is, and `turn` is for when he evolves. */
  type Use = 'full' | 'half' | 'mask' | 'turn';
  type Kind = { x: Doors; textAt: At<Uint8Array>; kinAt: At<Float32Array>; /** Where a pose goes in and its joints come out. */ poseAt: At<Float32Array>; bonesAt: At<Float32Array>; kins: Map<number, Float32Array>; sets: Partial<Record<Use, Paint>>; /** Being made, and made but not drawn with yet. */ made: Partial<Record<Use, Paint>>; asked: Set<Use> };
  const POSE = 108, BONES = 2048;
  const { base } = Forms;
  const kinds: (Kind | undefined)[] = [], loading = new Map<number, Promise<void>>();
  const kindOf = (module: BloodModule): Kind => { const x = module as Doors, textAt = x.blood_alloc(65536, 16) >>> 0 as At<Uint8Array>, kinAt = x.blood_alloc(112, 16) >>> 0 as At<Float32Array>; const poseAt = x.blood_alloc(POSE * 4, 16) >>> 0 as At<Float32Array>, bonesAt = x.blood_alloc(BONES * 4, 16) >>> 0 as At<Float32Array>; if (!textAt || !kinAt || !poseAt || !bonesAt) throw Error('out of memory'); return { x, textAt, kinAt, poseAt, bonesAt, kins: new Map(), sets: {}, made: {}, asked: new Set() }; };
  const programs = Programs(gl); let wrap: readonly [string, string] = ['', ''];
  /** Begins to make a program, which the browser does beside the game. */
  const make = (form: number, set: Use): Paint => {
    const { x, textAt } = kinds[form]!, half = (i: 0 | 1) => {
      // Making the text may move the memory, so its buffer is only looked up afterwards.
      const n = x[`${Forms.of(form).from}_shader`](i, textAt, 65536); let code = new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n));
      if (i && !code.includes('uniform float scene')) code = code.replace('void main(){', 'void bare_(){') + graded;
      if (set === 'half' && i) code = code.includes('BORN') ? code.replace(/(#version.*\n)/, '$1#define BORN\n') : code.replace('void main(){', 'void body_(){') + fade; if (set === 'mask' && i) code = '#version 300 es\nprecision highp float;\nvoid main(){}'; if (set === 'turn') code = code.replace('void main(){', 'void body_(){') + wrap[i]; return code;
    };
    return programs.make(half(0), half(1));
  };
  const ask = (form: number, set: Use) => { const k = kinds[form]!; if (k.asked.has(set)) return; k.asked.add(set); k.made[set] = make(form, set); };
  const SETS: Use[] = ['full', 'half', 'mask'];
  /** Loads a form and has its shaders made. */
  const open = (which: number) => { const form = base(which); let p = loading.get(form); if (!p) { p = load(`${Forms.of(form).from}.wasm`).then(m => { kinds[form] = kindOf(m); for (const s of SETS) ask(form, s); void grow(0, 2, form); }); loading.set(form, p); p.catch(e => { console.error('form', e); setTimeout(() => loading.delete(form), 5000); }); } return p; };
  const drawable = (which: number) => { const form = base(which), k = kinds[form]; if (!k) void open(form).catch(() => {}); return !!k && SETS.every(s => form === 0 && s === 'mask' || k.sets[s]); };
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
      const { key, seed, detail, name, stage } = e.data, { x, out, count } = await begin(name);
      if (!x[name + '_build_form'](seed, detail + 10 * stage, out, CAP, count, 3)) throw Error('mesh buffer too small');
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

  /** In the distance nobody can tell one's feathers from another's, so all share a mesh and only the long ears have their own. A snake's mesh is the same for all: only colours and size are its own. */
  const shape = (seed: number, detail: number, form: number) => form >= OWLS ? 0 : detail === 2 ? (owl.hoozap_kind(seed) === LONG_EARS ? 24 : 0) : seed;
  const grow = (seed: number, detail: number, form: number) => {
    const s = shape(seed, detail, form), key = `${form}:${s}:${detail}`; let p = asked.get(key);
    if (!p) { p = new Promise(ok => done.set(key, ok)); asked.set(key, p); worker.postMessage({ key, seed: s, detail, name: Forms.of(form).from, stage: Forms.of(form).stage }); }
    return p;
  };
  const find = (seed: number, detail: number, form: number) => { const g = grown.get(`${form}:${shape(seed, detail, form)}:${detail}`); if (g) g.used = picture; else void grow(seed, detail, form); return g; };
  void grow(0, 2, 0);

  /** The numbers of one bird in a form. */
  const kinIn = (seed: number, form: number) => {
    const { x, kins, kinAt } = kinds[base(form)]!; let k = kins.get(seed);
    if (!k) { x[`${Forms.of(form).from}_traits`](seed, -1, kinAt, 28); k = new Float32Array(x.memory.buffer, kinAt, 28).slice(); if (kins.size > 200) kins.clear(); kins.set(seed, k); }
    return k;
  }, STILL = new Float32Array(28), kin = (seed: number, form = 0) => { if (form < OWLS) return kinIn(seed, 0); if (kinds[base(form)]) return kinIn(seed, form); void open(form).catch(() => {}); return STILL; };

  // A quick blink every few seconds, and now and then a charge that crackles through the chest.
  const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };
  const surge = (t: number) => { const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400); return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1); };

  /** Whether any of him can be in the picture: his middle in the lens, with room for his wings. */
  const visible = (m: Float32Array) => { const w = m[15], far = w + 4; return w > -1.5 && Math.abs(m[12]) < far && Math.abs(m[13]) < far; };
  /** Metres from the camera to him: `drawn` counts the eye in units of his mesh. */
  const metres = (b: InFlock) => Math.hypot(b.numbers[16], b.numbers[17], b.numbers[18]) * Forms.of(b.form ?? 0).unit;
  /** The same bird as a Hoozap, for as long as his form can't be drawn. Nothing else can stand for a snake. */
  const plain = (b: InFlock): InFlock | null => {
    if (!b.form || drawable(b.form)) return b; if (b.form >= OWLS) return null; const k = Forms.of(0).unit / Forms.of(b.form).unit, numbers = b.numbers.slice();
    for (let i = 0; i < 12; i++) numbers[i] *= k; for (let i = 16; i < 19; i++) numbers[i] /= k; return { ...b, numbers, form: 0 };
  };

  type Shown = { b: InFlock; g: Grown; form: number; bones: Float32Array | null };
  let last: Shown[] = [], time = 0;
  const NONE = [0, 0, 0, 0] as const;
  /** All joints of somebody who has more of them than `numbers` holds, at this moment. Without `body` it rests. */
  const joints = (b: InFlock, form: number) => {
    const { x, poseAt, bonesAt } = kinds[base(form)]!, bones = `${Forms.of(form).from}_bones`; if (!(bones in x)) return null;
    const pose = new Float32Array(x.memory.buffer, poseAt, POSE); if (b.body) pose.set(b.body.subarray(0, POSE)); else { pose.fill(0); pose.set(b.numbers.subarray(32, 60)); pose.set(b.numbers.subarray(64, 72), 28); }
    const n = x[bones](Forms.of(form).stage, poseAt, b.body ? POSE : 36, time, bonesAt, BONES); return new Float32Array(x.memory.buffer, bonesAt, n * 4).slice();
  };
  /** Whether it is hidden, so that one sees through it. */
  const clear = (b: InFlock) => Forms.hidden(b) > .01;
  /** Whether it is half through its portal, so that both halves are drawn, each cut off where the other begins. */
  const split = (b: InFlock) => !!b.body?.[POSE];
  /** What a snake is drawn with: how it holds itself, and for its other half also the camera as seen from there. */
  const limbs = (bird: Paint, b: InFlock, bones: Float32Array | null, twin: boolean) => {
    if (!bones) return; gl.uniform4fv(bird.u('bones'), bones);
    // Once the joints are known, the last numbers of `rig` say where up is.
    if (!b.body) { const rig = b.numbers.slice(32, 60); rig.set([0, 1, 0], 24); gl.uniform4fv(bird.u('rig'), rig); return; }
    const pose = b.body, rig = pose.slice(0, 28); rig.set([0, 1, 0], 24);
    if (twin) {
      const U = b.numbers.slice(0, 32), by = pose.subarray(POSE + 1, POSE + 4); for (let r = 0; r < 4; r++) U[12 + r] += U[r] * by[0] + U[4 + r] * by[1] + U[8 + r] * by[2]; for (let k = 0; k < 3; k++) U[16 + k] -= by[k];
      gl.uniform4fv(bird.u('U'), U); rig.set(pose.subarray(POSE + 4, POSE + 8), 16);
    }
    gl.uniform4fv(bird.u('rig'), rig); gl.uniform4fv(bird.u('feet'), pose.subarray(28, 36));
  };
  const wear = (bird: Paint, b: InFlock, aura: number, bones: Float32Array | null = null, twin = false) => {
    const form = b.form ?? 0; gl.useProgram(bird.p); const born = there(b), light = b.tint ?? (born < 1 ? tint(b.seed, form) : [1, 1, 1]); gl.uniform4f(bird.u('born'), born, light[0], light[1], light[2]); gl.uniform1i(bird.u('stage'), Forms.of(form).stage);
    if (b.evolve) { gl.uniform4f(bird.u('evolve'), ...b.evolve); gl.uniform1f(bird.u('soles'), Forms.of(form).soles); gl.uniform1f(bird.u('aura'), aura); }
    gl.uniform4f(bird.u('burst'), ...(form < OWLS && b.burst || NONE));
    const n = b.numbers, t = time + (b.me ? 0 : b.seed % 97 * 1.37);
    gl.uniform4fv(bird.u('U'), n.subarray(0, 32)); gl.uniform4fv(bird.u('rig'), n.subarray(32, 60)); gl.uniform3fv(bird.u('turn'), n.subarray(60, 63)); gl.uniform4fv(bird.u('feet'), n.subarray(64, 72)); gl.uniform4fv(bird.u('kin'), kinIn(b.seed, form));
    gl.uniform3f(bird.u('pulse'), t, Math.max(b.charge ?? 0, b.body?.[POSE + 8] ?? 0), blink(t)); gl.uniform1f(bird.u('surge'), Math.max(surge(t), b.charge ?? 0));
    gl.uniform1f(bird.u('scene'), .86); gl.uniform3f(bird.u('place'), 0, 0, 0); gl.uniform1i(bird.u('only'), -1);
    gl.uniform1f(bird.u('pose'), 0); gl.uniform1f(bird.u('fold'), 0); gl.uniform1f(bird.u('life'), form < OWLS ? .35 : 1); gl.uniform2f(bird.u('gaze'), 0, 0); limbs(bird, b, bones, twin);
  };
  /** How much of him is there. An attack takes only an owl apart into light: anybody else goes as he came. */
  const there = (b: InFlock) => Math.min(b.whole ?? 1, (b.form ?? 0) < OWLS ? 1 : 1 - (b.burst?.[0] ?? 0));
  const pose = ({ b, form, bones }: Shown, aura = 0, twin = false) => { const k = kinds[base(form)]!.sets; wear(b.evolve ? k.turn! : there(b) < 1 ? k.half! : k.full!, b, aura, bones, twin); };
  /** Marks only how near something is, without paint. */
  const marked = (draw: () => void) => { gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2); draw(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); };
  /** Shine is added to the picture. Some also holds see-through cloud or flames, which are laid over it. */
  const shining = (form: number, shine: boolean, draw: () => void) => { const veil = shine && !!Forms.of(form).veil; if (veil) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); draw(); if (veil) gl.blendFunc(gl.ONE, gl.ONE); };
  const tint = (seed: number, form = 0): [number, number, number] => {
    const k = kin(seed, form); if (form >= OWLS) return [0, 1, 2].map(i => .45 * k[20 + i] + .55 * k[24 + i]) as [number, number, number];
    // The same as `zap` in creatures/hoozap/look/shaders.blood does with the cyan of his lightning.
    const [r, g, b] = [.10, .72, .92];
    return [0, 1, 2].map(i => Math.min(1, Math.max(0, r + (g - r) * k[20 + i] + (b - r) * k[24 + i]))) as [number, number, number];
  };
  return {
    kin, tint, ready: async (seed, form = 0) => { await open(form); await grow(seed, 0, form); },
    has(seed, form) { const ok = drawable(form); return !!kinds[base(form)] && !!find(seed, 0, form) && ok; },
    evolves(forms, by) { wrap = by; let ok = true; for (const f of forms.map(base)) { if (!kinds[f]) { void open(f).catch(() => {}); ok = false; continue; } ask(f, 'turn'); ok &&= !!kinds[f].sets.turn; } return ok; },
    look(seed, form) { const x = kinds[base(form)]?.x, from = Forms.of(form).from; return x ? { kind: x[`${from}_kind`](seed), met: x[`${from}_met`](seed) } : { kind: 0, met: 1 }; },
    only(detail) { only = detail; },
    async settled() { await Promise.all(asked.values()); },
    solid(all, clock) {
      picture++; time = clock % 1000; last = [];
      const near = all.filter(b => b.me || split(b) || visible(b.numbers)).map(plain).filter(b => b !== null).map(b => ({ b, d: b.me ? -1 : metres(b) })).sort((p, q) => (p.d - (p.b.player ? 30 : 0)) - (q.d - (q.b.player ? 30 : 0)));
      // Everyone gets the simplest detail, and what is left of the limit goes to the nearest.
      let left = LIMIT - near.reduce((n, { b }) => n + Forms.of(b.form ?? 0).sizes[2], 0), sum = 0;
      for (const { b, d } of near) {
        const form = b.form ?? 0, { sizes: size, large } = Forms.of(form); let detail = 2;
        if (b.me) detail = 0; else for (let f = 0; f < 2; f++) if (d < REACH[f] * large && left >= size[f] - size[2]) { detail = f; left -= size[f] - size[2]; break; }
        if (only >= 0) detail = only;
        let g: Grown | undefined; for (let f = detail; f < DETAILS && !g; f++) g = find(b.seed, f, form);
        if (g) last.push({ b, g, form, bones: joints(b, form) });
      }
      for (const s of last) {
        const { b, g, form, bones } = s, all = b.evolve ? b.evolve[0] >= 1 : there(b) >= 1 && !b.burst?.[0]; gl.bindVertexArray(g.mesh);
        // First his skin without any paint: whatever is behind it is never seen.
        if (g.skin < g.ni && all && !split(b) && !clear(b)) { wear(kinds[base(form)]!.sets.mask!, b, 0, bones); marked(() => gl.drawElements(gl.TRIANGLES, g.ni - g.skin, gl.UNSIGNED_INT, g.skin * 4)); }
        for (const twin of split(b) ? [false, true] : [false]) { pose(s, 0, twin); gl.drawElements(gl.TRIANGLES, g.ni, gl.UNSIGNED_INT, 0); sum += (g.ni + g.nh) / 3; }
      }
      warm(true); gl.bindVertexArray(null); return sum;
    },
    light() {
      for (const s of last) {
        const { b, g, form } = s; if (!b.me && metres(b) > 40 * Forms.of(form).large) continue;
        // What shines on him goes out while he is all light, and he glows: his skin twice more, a little larger each time.
        const heat = b.evolve?.[1] ?? 0;
        if (heat < 1 || Forms.of(form).veil) for (const twin of split(b) ? [false, true] : [false]) { pose(s, 0, twin); gl.bindVertexArray(g.mesh); shining(form, true, () => gl.drawElements(gl.TRIANGLES, g.nh, gl.UNSIGNED_INT, g.ni * 4)); }
        const thin = heat > .02 ? find(b.seed, 1, form) : undefined; if (thin) { gl.blendEquation(gl.MAX); for (const aura of [.07, .17]) { pose(s, aura); gl.bindVertexArray(thin.mesh); gl.drawElements(gl.TRIANGLES, thin.ni, gl.UNSIGNED_INT, 0); } gl.blendEquation(gl.FUNC_ADD); }
      }
      warm(false); gl.bindVertexArray(null);
    },
  };
};
