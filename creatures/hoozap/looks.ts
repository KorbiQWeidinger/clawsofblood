// The looks of a creature as a menu shows them: small pictures drawn by its own shaders, and the choice by rarity that the game's
// menu and his own page share. Which look a number has is decided in shape/looks.blood.

/** What a page needs to know about a number: its look and the numbers for the shaders, see `hoozap_traits`. */
type Known = { kind: number; traits: number[] };

/** The names shown to players, by the number of the look in shape/looks.blood. */
const LOOK_NAMES = ['Blue', 'Violet', 'Long ears', 'Black and red', 'Twin bolts', 'White and gold'];
const RARITIES = ['Common', 'Rare', 'Epic', 'Legendary'];
/** The rarity of a look: one in 20 is rare, one in 100 epic, one in 1,000 legendary. Mirrored in `ONE_IN` in shape/looks.blood. */
const rarityOf = (kind: number) => kind === 0 ? 0 : kind < 3 ? 1 : kind < 5 ? 2 : 3;

/** Draws small pictures with a module and a graphics context of its own, in a worker, so that nothing on the page waits for it. `from` is the package of the creature, which its doors are named after, `stage` which of the package's forms is drawn. It is seen whole, or with `near` only its face, if its package has a camera for that (`_frame`). */
const Faces = (module: Promise<ArrayBuffer>, from = 'hoozap', stage = 0, near = false) => {
  // Runs in a worker, so it can only use what is inside it.
  const craft = async (bytes: ArrayBuffer, canvas: OffscreenCanvas | HTMLCanvasElement, from: string, stage: number, near: boolean) => {
    const x = (await WebAssembly.instantiate(bytes, {})).instance.exports as unknown as BloodModule & Record<string, (...a: number[]) => number>; x.__wasm_call_ctors?.();
    const room = <A>(n: number) => { const p = x.blood_alloc(n, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    const CAP = 1500000, WORDS = 8, kinAt = room<Float32Array>(112);
    const traits = (seed: number) => { x[`${from}_traits`](seed, -1, kinAt, 28); return new Float32Array(x.memory.buffer, kinAt, 28).slice(); };
    const know = (seeds: number[]): Known[] => seeds.map(s => ({ kind: x[`${from}_kind`](s), traits: [...traits(s)] }));
    let ready: ((seed: number) => void) | null = null;
    const open = () => {
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null; if (!gl) throw Error('no WebGL 2 for the faces');
      const meshAt = room<Uint32Array>(CAP * 4), countAt = room<Uint32Array>(12), textAt = room<Uint8Array>(65536), frameAt = room<Float32Array>(128), viewAt = room<Float32Array>(32), p = gl.createProgram();
      for (const [i, t] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) {
        const n = x[`${from}_shader`](i, textAt, 65536), s = gl.createShader(t)!; gl.shaderSource(s, new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n))); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.transformFeedbackVaryings(p, ['vP'], gl.SEPARATE_ATTRIBS); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link'); gl.useProgram(p);
      const u = (n: string) => gl.getUniformLocation(p, n), size = canvas.width;
      if (near) { new Float32Array(x.memory.buffer, viewAt, 8).set([0, 0, 4.7, 0, 1.12, 0, size, size]); x[`${from}_frame`](frameAt, 32, viewAt, 8); gl.uniform4fv(u('U'), new Float32Array(x.memory.buffer, frameAt, 32)); }
      if (`${from}_bones` in x) {
        gl.uniform4fv(u('rig'), [...Array(25).fill(0), 1, 0, 0]);
        const poseAt = room<Float32Array>(144), bonesAt = room<Float32Array>(8192); new Float32Array(x.memory.buffer, poseAt, 36).fill(0); const n = x[`${from}_bones`](stage, poseAt, 36, .6, bonesAt, 2048); gl.uniform4fv(u('bones'), new Float32Array(x.memory.buffer, bonesAt, n * 4));
      }
      // Wings lie close to the body, or a whole owl would be small in its drop.
      if (!near) gl.uniform1f(u('fold'), 1);
      gl.uniform1f(u('life'), 1); gl.uniform1i(u('stage'), stage); gl.uniform1i(u('only'), -1); gl.uniform3f(u('pulse'), .2, 0, 0);
      const [mesh, index] = [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, mesh); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      const part = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
      part(0, 3, gl.FLOAT, false, 0); part(1, 3, gl.BYTE, true, 12); part(2, 3, gl.UNSIGNED_SHORT, true, 16); part(3, 2, gl.UNSIGNED_BYTE, true, 22);
      gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); part(5, 2, gl.UNSIGNED_BYTE, true, 26); part(6, 2, gl.UNSIGNED_SHORT, true, 28);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.viewport(0, 0, size, size);
      // It is seen a little from the side, and whole: its own shader first says where every corner of it stands, and the camera
      // steps back until all of them are in a circle as wide as the picture, because a drop is round. So this fits creatures of any size and shape.
      const yaw = .5, pitch = .08, tan = .13, Z = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], X = [Math.cos(yaw), 0, -Math.sin(yaw)], Y = [Z[1] * X[2], Z[2] * X[0] - Z[0] * X[2], -Z[1] * X[0]];
      const places = gl.createBuffer(), aim = (nv: number, ni: number) => {
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, places); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, nv * 12, gl.STREAM_READ); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, places);
        gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, nv); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
        const at = new Float32Array(nv * 3); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, at); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
        // Only what is solid counts, not its sparks and drops.
        const solid = new Set(new Uint32Array(x.memory.buffer, meshAt + nv * WORDS * 4, ni)), along = (e: number[], v: number) => at[v * 3] * e[0] + at[v * 3 + 1] * e[1] + at[v * 3 + 2] * e[2];
        const [mx, my, mz] = [X, Y, Z].map(e => { let low = Infinity, high = -Infinity; for (const v of solid) { const d = along(e, v); low = Math.min(low, d); high = Math.max(high, d); } return [(low + high) / 2, (high - low) / 2]; });
        let far = 0; for (const v of solid) far = Math.max(far, along(Z, v) - mz[0] + Math.hypot(along(X, v) - mx[0], along(Y, v) - my[0]) * 1.04 / tan);
        const eye = [0, 1, 2].map(i => X[i] * mx[0] + Y[i] * my[0] + Z[i] * (mz[0] + far)), start = Math.max(far * .1, far - mz[1] * 1.5), end = far + mz[1] * 1.5, lens: number[] = [];
        const row = (e: number[]) => [...e, -(e[0] * eye[0] + e[1] * eye[1] + e[2] * eye[2])], [rx, ry, rz] = [X, Y, Z].map(row); for (let k = 0; k < 4; k++) lens.push(rx[k] / tan, ry[k] / tan, (end + start) / (start - end) * rz[k] + (k === 3 ? 2 * end * start / (start - end) : 0), -rz[k]);
        gl.uniform4fv(u('U'), [...lens, ...eye, tan, ...X, tan, ...Y, size, ...Z, 0]);
      };
      return (seed: number) => {
        if (!x[`${from}_build_form`](seed, stage * 10, meshAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
        const [nv, ni, nh] = new Uint32Array(x.memory.buffer, countAt, 3), memory = x.memory.buffer as ArrayBuffer;
        gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(memory, meshAt, nv * WORDS), gl.STREAM_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(memory, meshAt + nv * WORDS * 4, ni + nh), gl.STREAM_DRAW);
        gl.uniform4fv(u('kin'), traits(seed)); if (!near) aim(nv, ni); gl.disable(gl.BLEND); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_INT, 0); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        // The shine is added over him, but not into what is see-through.
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, nh, gl.UNSIGNED_INT, ni * 4);
      };
    };
    const face = async (seed: number) => {
      (ready ??= open())(seed);
      return 'convertToBlob' in canvas ? canvas.convertToBlob({ type: 'image/png' }) : new Promise<Blob>((done, no) => canvas.toBlob(b => b ? done(b) : no(Error('no picture'))));
    };
    return { know, face };
  };
  const SIZE = 176;
  type Wish = { know: number[] } | { face: number };
  let ask: ((w: Wish) => Promise<unknown>) | null = null;
  const begin = () => {
    // Without a canvas for workers the page draws the faces itself.
    if (typeof OffscreenCanvas === 'undefined') {
      const c = document.createElement('canvas'); c.width = c.height = SIZE; const own = module.then(m => craft(m, c, from, stage, near));
      return async (w: Wish) => 'know' in w ? (await own).know(w.know) : (await own).face(w.face);
    }
    const code = `const craft=${craft};let own;onmessage=async e=>{const {n,w,bytes}=e.data;try{if(bytes){own=craft(bytes,new OffscreenCanvas(${SIZE},${SIZE}),${JSON.stringify(from)},${stage},${near});return}const r=w.know?(await own).know(w.know):await(await own).face(w.face);postMessage({n,r})}catch(e){postMessage({n,error:String(e&&e.message||e)})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), worker = new Worker(url), waiting = new Map<number, { done(r: unknown): void; no(e: Error): void }>(); let count = 0;
    const sent = module.then(m => worker.postMessage({ bytes: m }));
    worker.onmessage = e => { const f = waiting.get(e.data.n); waiting.delete(e.data.n); if (e.data.error) f?.no(Error(e.data.error)); else f?.done(e.data.r); };
    worker.onerror = e => { e.preventDefault(); for (const f of waiting.values()) f.no(Error(e.message || 'the worker stopped')); waiting.clear(); };
    return async (w: Wish) => { await sent; return new Promise<unknown>((done, no) => { const n = ++count; waiting.set(n, { done, no }); worker.postMessage({ n, w }); }); };
  };
  const send = <T>(w: Wish) => (ask ??= begin())(w) as Promise<T>;

  const known = new Map<number, Known>(), drawn = new Map<number, Promise<string>>();
  /** Asks for what is not known yet. Afterwards `known` has all of them. */
  const know = async (seeds: number[]) => { const some = [...new Set(seeds)].filter(s => !known.has(s)); if (some.length) (await send<Known[]>({ know: some })).forEach((k, i) => known.set(some[i], k)); };
  /** Puts the face of a number into a picture, as soon as it is drawn. */
  const into = (img: HTMLImageElement, seed: number) => {
    const who = `${from} ${stage} ${seed}`; if (img.dataset.who === who) return; img.dataset.who = who;
    let f = drawn.get(seed); if (!f) drawn.set(seed, f = send<Blob>({ face: seed }).then(b => URL.createObjectURL(b)));
    f.then(url => { if (img.dataset.who === who) { img.src = url; img.classList.remove('none'); } }, e => { drawn.delete(seed); console.error('face', e); });
  };
  /** An empty picture for a face. */
  const face = () => { const i = document.createElement('img'); i.className = 'face none'; i.alt = ''; i.draggable = false; i.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>'; return i; };
  return { know, known, into, face };
};

/**
 * The choice of a look: one tile for each rarity, and below it the faces of the chosen one. The first press on a tile picks
 * it, every further one goes on to the next Hoozap of that rarity and round again. Moving over a tile changes nothing.
 */
const Looks = (faces: Pick<ReturnType<typeof Faces>, 'face' | 'into'>, on: { wear(seed: number): boolean | void; counts: boolean }) => {
  const box = document.createElement('div'), tiles = document.createElement('div'), row = document.createElement('div'); box.className = 'glass looks'; tiles.className = 'kinds'; row.className = 'faces';
  tiles.setAttribute('role', 'group'); tiles.setAttribute('aria-label', 'Rarity'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Looks'); box.append(tiles, row);
  let groups: number[][] = [[], [], [], []], counts = [0, 0, 0, 0], type = -1; const places = [0, 0, 0, 0];
  const { face } = faces;
  const pick = (t: number, place: number) => { const seed = groups[t][place]; if (seed === undefined) return; if (on.wear(seed) === false) { box.classList.remove('no'); void box.offsetWidth; box.classList.add('no'); return; } places[t] = place; type = t; show(); };
  const all = RARITIES.map((name, t) => {
    const b = Look.button('', `<b>${name}</b><i></i>`, () => { if (type !== t) pick(t, places[t]); else pick(t, (places[t] + 1) % groups[t].length); });
    b.prepend(face()); tiles.append(b); return b;
  });
  const show = () => {
    all.forEach((b, t) => {
      const many = counts[t], none = !groups[t].length; b.setAttribute('aria-pressed', String(t === type)); b.hidden = none;
      b.querySelector('i')!.textContent = !on.counts ? '' : `×${many}`; if (!none) faces.into(b.querySelector('img')!, groups[t][places[t]]);
    });
    // A single Hoozap needs no row to choose from; its place stays free, so that nothing moves under the finger.
    row.hidden = groups.every(g => g.length < 2); const mine = (groups[type] ?? []).length > 1 ? groups[type] : [], old = row.dataset.of, now = `${type}:${mine.join()}`;
    if (old !== now) {
      row.dataset.of = now;
      row.replaceChildren(...mine.map((_, i) => { const f = Look.button('', '', () => pick(type, i)); f.append(face()); f.setAttribute('aria-label', `${RARITIES[type]}, ${i + 1} of ${mine.length}`); return f; }));
      // With hundreds of them only those in sight are drawn.
      const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) faces.into(e.target.firstElementChild as HTMLImageElement, mine[[...row.children].indexOf(e.target)]); }, { root: row, rootMargin: '0px 120px' });
      for (const f of row.children) eye.observe(f);
    } else [...row.children].forEach((f, i) => { const img = f.firstElementChild as HTMLImageElement; if (img.dataset.who) faces.into(img, mine[i]); }); // Those already drawn follow another form.
    [...row.children].forEach((f, i) => f.setAttribute('aria-pressed', String(i === places[type])));
    const f = row.children[places[type]] as HTMLElement | undefined;
    if (f) row.scrollTo({ left: f.offsetLeft - row.offsetLeft - (row.clientWidth - f.offsetWidth) / 2, behavior: old !== now || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return {
    box, show,
    /** Fills it: the numbers of each rarity, the one worn now, and how many there are if that is not simply all of them. */
    fill(some: number[][], worn: number | null, many = some.map(g => g.length)) {
      groups = some; counts = many; type = -1;
      some.forEach((g, t) => { const at = worn === null ? -1 : g.indexOf(worn); if (at >= 0) { places[t] = at; type = t; } else places[t] = Math.min(places[t], Math.max(0, g.length - 1)); }); show();
    },
    /** The tile to start on. */
    get first() { return all[Math.max(0, type)]; },
  };
};
