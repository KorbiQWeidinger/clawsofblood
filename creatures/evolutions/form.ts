// Draws forms of a creature, each by its own module and its own shaders, in one world that is measured in metres.
//
// Every form is a package that began as a copy of creatures/hoozap, so that all of them have the same doors behind their own
// name: `NAME_build(seed, …)`, `NAME_traits`, `NAME_shader`. This file is all a page needs to show them.

/** The modules of the forms on this page: in base64, put into it by bundle.blood, or loaded by the page itself. */
declare const FORMS: Record<string, string | ArrayBuffer>;

/** How a form stands: `Stance` in evolutions.blood, written as 48 numbers. */
type Stance = Float32Array;
const Stance = { size: 48, there: 0, heat: 1, metre: 2, lift: 3, charge: 4, blink: 5, head: 6, fold: 9, yaw: 10, lean: 11, rig: 12, feet: 40 } as const;

/** The camera, in metres. `lens` is the matrix, `U` what the shaders of a creature know as such. */
type Lens = { lens: Float32Array; eye: Vec3; right: Vec3; up: Vec3; back: Vec3; tan: number; aspect: number; high: number; raise: number };

const TAN = .21333;
/** The camera at `far` metres from `focus`, which is seen `raise` halves of the picture above its middle. A narrow picture steps back until the wings fit. */
const lensAt = (yaw: number, pitch: number, far: number, focus: Vec3, w: number, h: number, raise = 0): Lens => {
  const aspect = w / h, tan = TAN * Math.max(1, 1.5 / aspect), sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const back: Vec3 = [sy * cp, sp, cy * cp], right: Vec3 = [cy, 0, -sy], up: Vec3 = [-sy * sp, cp, -cy * sp], eye = focus.map((v, i) => v + back[i] * far) as Vec3;
  const near = Math.max(.05, far * .05), end = far + 40, a = (end + near) / (near - end), b = 2 * end * near / (near - end), lens = new Float32Array(16);
  const dot = (v: Vec3) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];
  for (let c = 0; c < 4; c++) {
    const x = c < 3 ? right[c] : -dot(right), y = c < 3 ? up[c] : -dot(up), z = c < 3 ? back[c] : -dot(back);
    lens[c * 4] = x / (tan * aspect); lens[c * 4 + 1] = y / tan - raise * z; lens[c * 4 + 2] = a * z + (c === 3 ? b : 0); lens[c * 4 + 3] = -z;
  }
  return { lens, eye, right, up, back, tan, aspect, high: h, raise };
};

type Program = { p: WebGLProgram; u(name: string): WebGLUniformLocation | null };
const programOf = (gl: WebGL2RenderingContext, vertex: string, fragment: string): Program => {
  const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
  for (const [t, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(t)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? '');
  return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
};
const bytesOf = (module: string | ArrayBuffer) => typeof module === 'string' ? Uint8Array.from(atob(module), c => c.charCodeAt(0)) : new Uint8Array(module);
/** Reads a text out of a module: `say` copies it to an address and returns its length. The call may move the memory, so it comes first. */
const reader = (x: BloodModule) => { const at = (x.blood_alloc(65536, 16) >>> 0) as At<Uint8Array>; return (say: (at: At<Uint8Array>, room: number) => number) => { const n = say(at, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, n)); }; };

/** `ni` and `nh` count the corners of the bird and of his shine. From `under` on come his long feathers and his skin, from `skin` on only his skin. */
type Shape = { indexBytes: 2 | 4; mesh: WebGLVertexArrayObject; ni: number; nh: number; nv: number; under: number; skin: number; ms: number; /** How far he reaches to the side, down and up, in units of his mesh. */ box: Vec3 };
/** `old`: he is the one who goes. `tall`: how much taller than his mesh he is drawn. `aura`: only his glow, blown up by this much. `detail`: 0 is all of him, 1 has a quarter of the triangles, 2 a tenth. */
type More = { old?: boolean; part?: number; surge?: number; tall?: number; aura?: number; detail?: number; /** The way a snake came, see creatures/slizzle/rig/spine.blood: more numbers behind its pose. */ way?: Float32Array };
type Form = {
  name: string;
  grow(seed: number, detail?: number): Shape;
  /** Size, markings and colours of one bird, the same numbers as for Hoozap: see `hoozap_traits`. */
  kin(seed: number): Float32Array;
  /** Draws him solid, or only the shine that is added at the end. */
  draw(l: Lens, s: Stance, seed: number, time: number, shine: boolean, more?: More): void;
  /** All joints of a body that has more of them than `rig` holds, two vec4 each, in metres from its feet. */
  joints(s: Stance, time: number, way?: Float32Array): Float32Array | null;
  /** The storm sky behind everything. */
  sky(l: Lens): void;
};

/** Later forms that grow from the package of the first of their line: that package, and which of its forms they are. The doors
 *  are the package's then: `NAME_build_form` takes ten times the form on top of `detail`, and the shaders get it as `stage`. */
const GROWN_FROM: Record<string, [from: string, stage: number]> = { scorchiss: ['slizzle', 1], infernaconda: ['slizzle', 2], wavern: ['puddrake', 1], tsunagon: ['puddrake', 2], ramolith: ['pebbleat', 1], fenrime: ['flurrup', 1], howlstice: ['flurrup', 2], scorpeak: ['scorpyst', 1] };
/** Which form of its line it is, counted from 0, if the line shares a package. */
const stageOf = (name: string) => GROWN_FROM[name]?.[1] ?? 0;
/** The module that holds a form. */
const moduleOf = (name: string) => GROWN_FROM[name]?.[0] ?? name;

/** Metres from the middle of the mesh down to the soles, in units of the mesh, by the name of the form. */
const SOLES: Record<string, number> = { hoozap: 1.36, hoovolt: 2.06, thunderhoo: 1.29, slizzle: 0, scorchiss: 0, infernaconda: 0, puddrake: 1.35, wavern: 1.65, tsunagon: 1.65, coralray: .62, magmole: 0, joltlynx: 1.5, preysicle: 2.15, pebbleat: 0, ramolith: 0, flurrup: 1.30, fenrime: 1.55, howlstice: 1.75, scorpyst: 0, scorpeak: 0 };

/** Forms whose shine also holds see-through cloud, flames or water. It is laid over the picture, where the shine of the others is only added. */
const VEILED = ['thunderhoo', 'slizzle', 'scorchiss', 'infernaconda', 'tsunagon', 'magmole', 'pebbleat', 'ramolith'];

// Two doors a creature may have on top of Hoozap's:
//   NAME_bones(stage, pose, 36, time, out, floats)  turns the pose, 28 numbers of `rig` and 8 of `feet`, into all of its joints and
//     returns how many vec4 it wrote. The shaders get them as `bones`. For bodies with more joints than fit into `rig`.
//   NAME_box(stage, out, 3)  how far it reaches to the side, down and up when it stands, if its mesh does not say so.

/** Optional inspection hooks. The normal renderer needs none of these. */
interface FormInspection {
  compactIndices: boolean;
  meshSeed: number;
  shaderOffset: number;
  formOffset: number;
  prepass: boolean;
  prepare(program: Program, transform: Float32Array, joints: Float32Array | null): void;
  edges(shape: Shape): boolean;
  submitted(indices: number): void;
}

/** Makes a form ready. `wrap` is put behind the two halves of its program, see wrap.blood. */
const Form = async (gl: WebGL2RenderingContext, name: string, wrap?: [string, string], inspect?: FormInspection): Promise<Form> => {
  const x = (await WebAssembly.instantiate(bytesOf(FORMS[moduleOf(name)]), {})).instance.exports as unknown as BloodModule & Record<string, (...a: number[]) => number>;
  x.__wasm_call_ctors?.();
  const [from, stage] = GROWN_FROM[name] ?? [name, 0];
  const WORDS = 8, CAP = 2500000, room = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
  const outAt = room<Uint32Array>(CAP * 4), countAt = room<Uint32Array>(12), kinAt = room<Float32Array>(112), read = reader(x);
  const text = (id: number) => read((at, n) => x[`${from}_shader`](id, at, n));
  const own = (half: 0 | 1) => { const t = text(half + (inspect?.shaderOffset ?? 0)); return wrap ? t.replace('void main(){', 'void body_(){') + wrap[half] : t; };
  // `mask` only marks how near his skin is.
  const bird = programOf(gl, own(0), own(1)), mask = programOf(gl, own(0), '#version 300 es\nprecision highp float;\nvoid main(){}'), sky = programOf(gl, text(2), text(3)), stretch = programOf(gl, text(2), text(4)), none = gl.createVertexArray();
  const BONES = 512, jointy = `${from}_bones` in x, poseAt = room<Float32Array>(144 * 4), bonesAt = room<Float32Array>(BONES * 4);
  const jointed = (s: Stance, time: number, way?: Float32Array) => {
    if (!jointy) return null;
    const long = 36 + (way?.length ?? 0), pose = new Float32Array(x.memory.buffer, poseAt, long); pose.set(s.subarray(Stance.rig, Stance.rig + 36)); if (way) pose.set(way, 36);
    const n = x[`${from}_bones`](stage, poseAt, long, time, bonesAt, BONES * 4); return new Float32Array(x.memory.buffer, bonesAt, n * 4).slice();
  };
  const grown = new Map<string, Shape>(), known = new Map<number, Float32Array>();
  const grow = (seed: number, detail = 0) => {
    const key = `${seed}:${detail}`; let it = grown.get(key); if (it) return it;
    const t0 = performance.now(); if (!x[`${from}_build_form`](seed, detail + 10 * stage + (inspect?.formOffset ?? 0), outAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
    const ms = performance.now() - t0, [nv, ni, nh] = new Uint32Array(x.memory.buffer, countAt, 3), mesh = gl.createVertexArray();
    const at = new Float32Array(x.memory.buffer, outAt, nv * WORDS), box: Vec3 = [0, 0, 0];
    for (let i = 0; i < at.length; i += WORDS) { box[0] = Math.max(box[0], Math.abs(at[i])); box[1] = Math.min(box[1], at[i + 1]); box[2] = Math.max(box[2], at[i + 1]); }
    if (`${from}_box` in x) { x[`${from}_box`](stage, kinAt, 3); box.splice(0, 3, ...new Float32Array(x.memory.buffer, kinAt, 3)); }
    // What lies on top is drawn first, so that what it hides needs no paint. Kinds up to 2 are skin, up to 5 long feathers and ears.
    const all = new Uint32Array(x.memory.buffer, outAt + nv * WORDS * 4, ni + nh).slice(), kinds = new Uint8Array(x.memory.buffer, outAt, nv * WORDS * 4), order = new Uint32Array(ni + nh), ends = [0, 0]; let n = 0;
    // The tip of a small feather, 11 to 13, lies over the roots of the next ones, so the tips come first.
    const turnOf = (v: number) => { const o = v * WORDS * 4, k = kinds[o + 24]; return k <= 2 ? 6 : k <= 5 ? 5 : k >= 11 && k <= 13 ? 3 - (kinds[o + 26] >> 6) : 4; };
    for (let turn = 0; turn < 7; turn++) {
      if (turn >= 5) ends[turn - 5] = n;
      for (let i = 0; i < ni; i += 3) if (turnOf(all[i]) === turn) { order[n++] = all[i]; order[n++] = all[i + 1]; order[n++] = all[i + 2]; }
    }
    order.set(all.subarray(ni), ni);
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt, nv * WORDS), gl.STATIC_DRAW);
    const indexBytes = inspect?.compactIndices && nv <= 65535 ? 2 : 4;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indexBytes === 2 ? new Uint16Array(order) : order, gl.STATIC_DRAW);
    const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
    f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); f(2, 3, gl.UNSIGNED_SHORT, true, 16); f(3, 2, gl.UNSIGNED_BYTE, true, 22);
    gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); f(5, 2, gl.UNSIGNED_BYTE, true, 26); f(6, 2, gl.UNSIGNED_SHORT, true, 28);
    gl.bindVertexArray(none); it = { indexBytes, mesh, ni, nh, nv, under: ends[0], skin: ends[1], ms, box }; grown.set(key, it); return it;
  };
  const kin = (seed: number) => { let k = known.get(seed); if (!k) { x[`${from}_traits`](seed, -1, kinAt, 28); known.set(seed, k = new Float32Array(x.memory.buffer, kinAt, 28).slice()); } return k; };
  const plain = (l: Lens) => { const U = new Float32Array(32); U.set(l.lens); U.set([...l.eye, l.tan * l.aspect, ...l.right, l.tan, ...l.up, l.high, ...l.back, .148 - Math.atan(l.raise * l.tan)], 16); return U; };
  // The same camera as he sees it, in units of his mesh and turned like him.
  const seen = (l: Lens, s: Stance, size: number, tall: number) => {
    const m = s[Stance.metre], a = s[Stance.yaw], b = s[Stance.lean], sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), high = SOLES[name] * size * m * tall + s[Stance.lift];
    const X: Vec3 = [ca, 0, -sa], Y: Vec3 = [sa * sb, cb, ca * sb], Z: Vec3 = [sa * cb, -sb, ca * cb], U = plain(l), L = l.lens;
    for (let r = 0; r < 4; r++) { [X, Y, Z].forEach((v, c) => { U[c * 4 + r] = m * (c === 1 ? tall : 1) * (L[r] * v[0] + L[4 + r] * v[1] + L[8 + r] * v[2]); }); U[12 + r] = L[12 + r] + L[4 + r] * high; }
    const into = (v: Vec3, o: number, k = 1) => [X, Y, Z].forEach((e, c) => { U[o + c] = (v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) * k; });
    into([l.eye[0], l.eye[1] - high, l.eye[2]], 16, 1 / m); U[17] /= tall; into(l.right, 20); into(l.up, 24); into(l.back, 28);
    return { U, up: [X[1], Y[1], Z[1]] as Vec3 };
  };
  const draw: Form['draw'] = (l, s, seed, time, shine, more = {}) => {
    if (s[Stance.there] <= 0) return;
    // What shines on him goes out while he is all light.
    if (shine && s[Stance.heat] >= 1 && !VEILED.includes(name)) return;
    const it = grow(inspect?.meshSeed ?? seed, more.detail), k = kin(seed), { U, up } = seen(l, s, k[0], more.tall ?? 1), rig = s.slice(Stance.rig, Stance.rig + 28); rig.set(up, 24); const joints = jointed(s, time, more.way);
    const indexType = it.indexBytes === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    const wear = ({ p, u }: Program) => {
    gl.useProgram(p); gl.uniform1i(u('stage'), stage); if (joints) gl.uniform4fv(u('bones'), joints); gl.uniform4fv(u('U'), U); gl.uniform4fv(u('kin'), k); gl.uniform3f(u('place'), 0, 0, 0); gl.uniform4f(u('burst'), 0, 0, 0, 0);
    gl.uniform1i(u('only'), more.part ?? -1); gl.uniform1f(u('pose'), 0); gl.uniform1f(u('life'), 1); gl.uniform1f(u('fold'), s[Stance.fold]);
    gl.uniform4fv(u('rig'), rig); gl.uniform4fv(u('feet'), s.subarray(Stance.feet, Stance.feet + 8)); gl.uniform3fv(u('turn'), s.subarray(Stance.head, Stance.head + 3)); gl.uniform2f(u('gaze'), 0, 0);
    gl.uniform3f(u('pulse'), time, s[Stance.charge], s[Stance.blink]); gl.uniform1f(u('surge'), more.surge ?? s[Stance.charge]); gl.uniform4f(u('evolve'), s[Stance.there], s[Stance.heat], more.old ? 1 : 0, time); gl.uniform1f(u('aura'), more.aura ?? 0); gl.uniform1f(u('soles'), SOLES[name]);
    };
    gl.bindVertexArray(it.mesh);
    // First his skin without any paint: whatever is behind it is never seen, and most of what a bird costs is paint.
    // Not if a snake is half through its portal: this pass does not know which half to leave out.
    const cut = jointy && rig.subarray(16, 19).some(v => v !== 0);
    if (inspect?.prepass !== false && !shine && !cut && !more.aura && s[Stance.there] >= 1 && (more.part ?? -1) < 0) {
      wear(mask); gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2);
      inspect?.submitted(it.ni - it.skin);
      gl.drawElements(gl.TRIANGLES, it.ni - it.skin, indexType, it.skin * it.indexBytes); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);
    }
    wear(bird);
    if (inspect) {
      inspect.prepare(bird, U, joints);
      if (!shine && inspect.edges(it)) return;
      inspect.submitted(shine ? it.nh : it.ni);
    }
    if (shine) { const veiled = VEILED.includes(name); if (veiled) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, it.nh, indexType, it.ni * it.indexBytes); if (veiled) gl.blendFunc(gl.ONE, gl.ONE); } else { const from = more.aura ? it.under : 0; gl.drawElements(gl.TRIANGLES, it.ni - from, indexType, from * it.indexBytes); }
  };
  let far: { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number } | null = null;
  return {
    name, grow, kin, draw, joints: jointed,
    // Drawn small and stretched. It lies behind everything that is there already.
    sky(l) {
      const [left, bottom, W, H] = gl.getParameter(gl.VIEWPORT) as Int32Array, w = Math.max(1, W >> 1), h = Math.max(1, H >> 1);
      if (far?.w !== w || far.h !== h) {
        if (far) { gl.deleteTexture(far.t); gl.deleteFramebuffer(far.f); }
        const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); far = { t, f, w, h };
      }
      gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      if (inspect) gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far.f); gl.viewport(0, 0, w, h); gl.useProgram(sky.p); gl.uniform4fv(sky.u('U'), plain(l)); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (inspect) gl.enable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(left, bottom, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.useProgram(stretch.p); gl.bindTexture(gl.TEXTURE_2D, far.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};

/** A form that stands in its rest pose, `metre` metres to a unit. */
const standing = (metre: number): Stance => { const s = new Float32Array(Stance.size); s[Stance.there] = 1; s[Stance.metre] = metre; return s; };
const contextOf = (canvas: HTMLCanvasElement) => canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null;
