// Draws Hoozap: one mesh, one small sky, straight to the screen. No textures and no passes after it.

/** A bird on the page. `shade` is a place on the scale of colours; without it the bird has its own. */
type Bird = { seed: number; shade?: number; name?: string };
type Pair = [x: number, y: number];
/** A view of the page, with what only pictures and tests set. */
type Scene = View & {
  birds?: Bird[]; alive?: number; blink?: number; surge?: number; eyes?: Pair; neck?: Pair;
  turn?: [yaw: number, up: number, side: number];
  /** The joints, as rig/rig.blood writes them. */
  rig?: Float32Array;
  feet?: Float32Array;
  /** How his body is placed: where his left, his crown and his chest point, four numbers each, the fourth of the first one how far he is lifted. */
  body?: Float32Array;
  /** The turn of the head as an axis as long as its angle, in place of `turn`. */
  head?: Vec3;
  /** An attack, see moves/moves.ts. `ahead` is in metres, of which one is `METRE` here. */
  burst?: Float32Array; ahead?: Vec3; strike?: Pick<Strike, 'shown' | 'targets'>;
};
const METRE = 1 / .30;
type Grown = { mesh: WebGLVertexArrayObject; buffers: WebGLBuffer[]; ni: number; nh: number; nv: number; ms: number; bytes: number };

interface Window {
  birds: { grow(seed: number): Grown; kin(seed: number, shade?: number): Float32Array; kind(seed: number): number; memory(): number };
}

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  const WORDS = 8, CAP = 1500000, FRAME = 32;
  try {
    const x = (await WebAssembly.instantiate(Uint8Array.from(atob(WASM), c => c.charCodeAt(0)), {})).instance.exports as unknown as HoozapModule;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    const alloc = <A>(n: number) => { const p = (x.blood_alloc(n, 16) >>> 0) as At<A>; if (!p) throw Error('out of memory'); return p; };
    const outAt = alloc<Uint32Array>(CAP * 4), countAt = alloc<Uint32Array>(12), textAt = alloc<Uint8Array>(65536);
    const frameAt = alloc<Float32Array>(FRAME * 4), viewAt = alloc<Float32Array>(32), kinAt = alloc<Float32Array>(112);
    // The call may move the memory, so it comes first.
    const source = (id: number) => { const n = x.hoozap_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    const compiled = (halves: [string, string]) => {
      const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
      for (const [t, text] of [[gl.VERTEX_SHADER, halves[0]], [gl.FRAGMENT_SHADER, halves[1]]] as const) {
        const s = gl.createShader(t)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`shader: ${gl.getShaderInfoLog(s)}`);
      }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? '');
      return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
    };
    const program = (v: number, f: number) => compiled([source(v), source(f)]);
    const bird = program(0, 1), sky = program(2, 3), stretch = program(2, 4);

    const none = gl.createVertexArray();
    // Every number grows its own bird. Those shown last are kept, so that going back is instant.
    const grown = new Map<number, Grown>(), KEEP = 8;
    const grow = (seed: number) => {
      let it = grown.get(seed);
      if (it) { grown.delete(seed); grown.set(seed, it); return it; }
      const t0 = performance.now();
      if (!x.hoozap_build(seed, outAt, CAP, countAt, 3)) throw Error('mesh buffer too small');
      const ms = performance.now() - t0, [nv, ni, nh] = new Uint32Array(x.memory.buffer, countAt, 3), mesh = gl.createVertexArray(), buffers = [gl.createBuffer(), gl.createBuffer()];
      gl.bindVertexArray(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt, nv * WORDS), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(x.memory.buffer, outAt + nv * WORDS * 4, ni + nh), gl.STATIC_DRAW);
      const f = (i: number, n: number, t: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, WORDS * 4, off); };
      f(0, 3, gl.FLOAT, false, 0); f(1, 3, gl.BYTE, true, 12); f(2, 3, gl.UNSIGNED_SHORT, true, 16); f(3, 2, gl.UNSIGNED_BYTE, true, 22);
      gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, WORDS * 4, 24); f(5, 2, gl.UNSIGNED_BYTE, true, 26); f(6, 2, gl.UNSIGNED_SHORT, true, 28);
      gl.bindVertexArray(none);
      it = { mesh, buffers, ni, nh, nv, ms, bytes: nv * WORDS * 4 + (ni + nh) * 4 }; grown.set(seed, it);
      for (const [old, o] of grown) { if (grown.size <= KEEP) break; gl.deleteVertexArray(o.mesh); for (const b of o.buffers) gl.deleteBuffer(b); grown.delete(old); }
      return it;
    };
    // Size, markings and colours of a bird: a few numbers for the shaders. `shade` is a place on the scale of colours, or -1 for its own.
    const kin = (seed: number, shade?: number) => { x.hoozap_traits(seed, shade ?? -1, kinAt, 28); return new Float32Array(x.memory.buffer, kinAt, 28).slice(); };

    // Who is on the page: birds as { seed, shade, name }.
    let flock: Bird[] = [{ seed: 0 }];
    // How they stand: the grid that shows them largest, as far back as it needs.
    type Grid = { c: number; r: number; k: number; up: number };
    const grid = (n: number, w: number, h: number): Grid => {
      const wide = 7.7 * Math.min(1, w / h / 1.5) * Math.max(1, 1.5 * h / w), tall = 5.12 * Math.max(1, 1.5 * h / w);
      let best: Grid | null = null;
      for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), k = Math.max(c * 7.9 / wide, r * 5.3 / (tall * (w < h ? .66 : .80))); if (!best || k < best.k) best = { c, r, k, up: w < h ? tall * k * .055 : 0 }; }
      return best!;
    };
    const stand = (i: number, g: Grid, n: number): Pair => { const r = Math.floor(i / g.c), inRow = Math.min(g.c, n - r * g.c); return [(i % g.c - (inRow - 1) / 2) * 7.9, ((g.r - 1) / 2 - r) * 5.3 + g.up]; };

    // How far the eyes are shut: a quick blink every few seconds, now and then two in a row.
    const chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const blink = (t: number) => {
      const n = Math.floor(t / 4.4), at = t - n * 4.4 - .4 - 3 * chance(n + 1);
      const one = (d: number) => d < 0 || d > .30 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17;
      const k = Math.max(one(at), chance(n + 50) > .72 ? one(at - .38) : 0); return k * k * (3 - 2 * k);
    };
    // Now and then a charge runs through the chest and crackles for a moment.
    const surge = (t: number) => {
      const n = Math.floor((t + 2) / 4.6), at = t + 2 - n * 4.6 - .5 - 2.6 * chance(n + 300), last = .45 + .5 * chance(n + 400);
      return at < 0 || at > last ? 0 : (1 - .75 * at / last) * (chance(Math.floor(t * 21) * 1.7 + n) < .36 ? .25 : 1);
    };
    // Small glances: the eyes jump, the head follows slowly and only part of the way.
    const target = (n: number): Pair => chance(n * 3 + 1) < .42 ? [0, 0] : [(chance(n * 3 + 2) - .5) * 2, (chance(n * 3 + 3) - .45) * 1.1];
    const glance = (t: number, span: number): Pair => {
      const n = Math.floor(t / 2.7), at = t - n * 2.7 - .9 * chance(n + 90), k = Math.min(1, Math.max(0, at / span)), e = k * k * (3 - 2 * k), a = target(n - 1), b = target(n);
      return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    };
    // Turns of the head to the right, up and to the side as one turn: its axis, as long as its angle.
    const turned = (yaw: number, up: number, side: number) => {
      const [a, b, c] = [yaw / 2, -up / 2, side / 2].map(Math.sin), [d, e, f] = [yaw / 2, -up / 2, side / 2].map(Math.cos);
      const v = [d * b * f + a * e * c, a * e * f - d * b * c, d * e * c - a * b * f], w = d * e * f + a * b * c, s = Math.hypot(...v), k = s < 1e-6 ? 2 : 2 * Math.atan2(s, w) / s;
      return v.map(n => n * k) as Vec3;
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let far: { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number } | null = null;
    const backdrop = (w: number, h: number) => {
      if (far && far.w === w && far.h === h) return far;
      if (far) { gl.deleteTexture(far.t); gl.deleteFramebuffer(far.f); }
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return far = { t, f, w, h };
    };
    // The camera as somebody sees it who is placed like `b`: what the shaders of the bird calculate with.
    const inside = (U: Float32Array, b: Float32Array, ahead: Vec3) => {
      const V = U.slice(), lift = b[3];
      // Where he is: he may be ahead of the middle.
      U = U.slice(); for (let r = 0; r < 4; r++) U[12 + r] += U[r] * ahead[0] + U[4 + r] * ahead[1] + U[8 + r] * ahead[2];
      for (let k = 0; k < 3; k++) U[16 + k] -= ahead[k];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) V[c * 4 + r] = U[r] * b[c * 4] + U[4 + r] * b[c * 4 + 1] + U[8 + r] * b[c * 4 + 2];
        V[12 + r] = U[12 + r] + U[4 + r] * lift;
      }
      for (let k = 16; k < 32; k += 4) for (let c = 0; c < 3; c++) V[k + c] = U[k] * b[c * 4] + (U[k + 1] - (k === 16 ? lift : 0)) * b[c * 4 + 1] + U[k + 2] * b[c * 4 + 2];
      return V;
    };
    const draw = (view: Scene, w: number, h: number) => {
      const birds = view.birds ?? flock, many = birds.length > 1, g = many ? grid(birds.length, w, h) : { c: 1, r: 1, k: 1, up: 0 };
      new Float32Array(x.memory.buffer, viewAt, 8).set([view.yaw, view.pitch, view.far * g.k, ...view.focus, w, h]);
      x.hoozap_frame(frameAt, FRAME, viewAt, 8);
      const U = new Float32Array(x.memory.buffer, frameAt, FRAME).slice();
      // An attack reaches further than the page usually sees.
      if (view.strike) for (let c = 0; c < 4; c++) U[c * 4 + 2] *= .15;
      const ready = birds.map(b => ({ ...b, own: view.birds || !many ? grow(b.seed) : grown.get(b.seed), kin: kin(b.seed, b.shade) }));
      const far = backdrop(Math.max(1, w >> 1), Math.max(1, h >> 1));
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
      gl.bindFramebuffer(gl.FRAMEBUFFER, far.f); gl.viewport(0, 0, far.w, far.h);
      gl.useProgram(sky.p); gl.uniform4fv(sky.u('U'), U); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      // The bird first, so that the sky is only painted where it shows.
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const ahead = (view.ahead ?? [0, 0, 0]).map(v => v * METRE) as Vec3, gone = (view.burst?.[0] ?? 0) >= 1;
      gl.useProgram(bird.p); gl.uniform4fv(bird.u('U'), view.body ? inside(U, view.body, ahead) : U); gl.uniform4fv(bird.u('burst'), view.burst ?? [0, 0, 0, 0]); gl.uniform1i(bird.u('only'), view.part ?? -1); gl.uniform1f(bird.u('pose'), view.pose ?? 0); if (view.rig) gl.uniform4fv(bird.u('rig'), view.rig); if (view.feet) gl.uniform4fv(bird.u('feet'), view.feet); gl.uniform1f(bird.u('fold'), view.fold ?? 0);
      const alive = view.alive ?? 0; gl.uniform1f(bird.u('life'), alive);
      // Each of them lives on its own clock.
      const set = (b: typeof ready[number], own: Grown, i: number) => {
        const time = (view.time ?? 0) + i * 7.3, eyes = alive ? glance(time, .12) : view.eyes ?? [0, 0], neck = alive ? glance(time - .08, .85) : view.neck ?? [0, 0];
        const [px, py] = many ? stand(i, g, birds.length) : [0, 0];
        gl.uniform3f(bird.u('place'), ...([0, 1, 2].map(a => U[20 + a] * px + U[24 + a] * py) as Vec3)); gl.uniform4fv(bird.u('kin'), b.kin);
        gl.uniform3f(bird.u('pulse'), time, Math.max(view.charge ?? 0, view.strike?.shown[20] ?? 0), view.blink ?? blink(time)); gl.uniform1f(bird.u('surge'), view.surge ?? surge(time));
        gl.uniform3f(bird.u('turn'), ...view.head ?? turned(...(view.turn ?? [neck[0] * .16, neck[1] * .09, .40 * (view.pose ?? 0)]))); gl.uniform2f(bird.u('gaze'), eyes[0] * .085, eyes[1] * .07);
        gl.bindVertexArray(own.mesh);
      };
      ready.forEach((b, i) => { if (b.own && !gone) { set(b, b.own, i); gl.drawElements(gl.TRIANGLES, b.own.ni, gl.UNSIGNED_INT, 0); } });
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(stretch.p); gl.bindTexture(gl.TEXTURE_2D, far.t); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
      // The shine is added last, over the sky and behind whatever stands in front of it.
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      gl.useProgram(bird.p); ready.forEach((b, i) => { if (b.own && !gone) { set(b, b.own, i); gl.drawElements(gl.TRIANGLES, b.own.nh, gl.UNSIGNED_INT, b.own.ni * 4); } });
      if (view.strike && strike) {
        // The places it holds are from him, in metres.
        const move = (a: Float32Array, o: number) => { for (let k = 0; k < 3; k++) a[o + k] = a[o + k] * METRE + ahead[k]; }, shown = view.strike.shown.slice(), targets = view.strike.targets.slice();
        for (let i = 0; i < shown.length; i += 28) { move(shown, i); move(shown, i + 3); move(shown, i + 24); } for (let i = 0; i < targets.length; i += 9) move(targets, i);
        strike({ lens: U.subarray(0, 16), eye: [U[16], U[17], U[18]], unit: METRE, shown, targets, kin: ready[0].kin, clock: view.time ?? 0, high: h, level: 1 });
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
    };

    // The page of his moves is this one with a list of moves in place of the birds, see moves/moves.ts.
    const moves = await window.Moves, strike = moves && Bolt(gl, compiled(moves.shaders).p); let moved = 0;
    // A move is seen from the front, an attack from behind, because it leads far away.
    const home = { yaw: moves ? moves.attacks() ? .45 : Math.PI : 0, pitch: moves ? .12 : 0, far: moves ? moves.attacks() ? 18 : 14 : 12, focus: [0, 0, 0] as Vec3 };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); Inspect.fail('The graphics driver reset. Reload the page to bring Hoozap back.'); });
    // For pictures and tests: draws one view at any size and hands it back.
    window.shot = (view: Partial<Scene>, w, h) => { Inspect.held = true; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    const first = grow(0); window.counts = { triangles: (first.ni + first.nh) / 3, vertices: first.nv, bytes: first.bytes, ms: first.ms };
    window.birds = { grow, kin, kind: x.hoozap_kind, memory: () => x.memory.buffer.byteLength };
    // Milliseconds for one finished picture: a pixel is read back each time, so the graphics card has really ended.
    window.measure = async (view: Partial<Scene>, w, h, rounds = 6) => {
      const held = Inspect.held, pixel = new Uint8Array(4); let best = 1e9; Inspect.held = true; canvas.width = w; canvas.height = h;
      for (let r = 0; r < rounds; r++) {
        await new Promise(r => setTimeout(r, 30));
        let n = 0; const t = performance.now();
        do { draw({ ...home, part: -1, time: 0, ...view }, w, h); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); n++; } while (performance.now() - t < 120);
        best = Math.min(best, (performance.now() - t) / n);
      }
      Inspect.held = held; return best;
    };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    // The light of a charge climbs as long as its sound does.
    let since: number | null = null;
    const rise = (view: View) => {
      if (!(view.charge && view.charge > .1)) { since = null; return view.charge; }
      const k = Math.min(1, (view.time - (since ??= view.time)) / 2.1); return view.charge * (.15 + .85 * k * k);
    };
    // Sounds: the chest crackles, the charge builds up, and Hoozap answers a tap.
    let charged = false, sparked = false, jump = 0, down: { x: number; y: number; t: number } | null = null;
    const listen = (view: View, strike?: Pick<Strike, 'shown' | 'targets'>) => {
      const c = (view.charge ?? 0) > .1, s = surge(view.time) > 0;
      if (c && !charged) window.Sound?.play('hoozap.charge');
      if (s && !sparked) window.Sound?.play('hoozap.chest');
      charged = c; sparked = s;
      const at = strike?.shown; if (at && at[12] !== jump) { jump = at[12]; if (at[9] < .3) cry(at[16]); }
    };
    canvas.addEventListener('pointerdown', e => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    canvas.addEventListener('pointerup', e => {
      if (down && e.isPrimary && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && e.timeStamp - down.t < 300) {
        // One of many opens alone, a single one answers.
        const near = flock.length > 1 && spots().map((s, i): Pair => [Math.hypot((s.x - e.offsetX) / 1.5, s.y - e.offsetY), i]).sort((a, b) => a[0] - b[0])[0];
        if (near) show([flock[near[1]]], flock[near[1]].shade === undefined ? null : 'shade');
        window.Sound?.play('hoozap.hello');
      }
      down = null;
    });

    // The birds on the page and the buttons for them. The address keeps the numbers: ?hoozap=4821 or ?hoozap=0,17,4821.
    const MOST = 9999, random = () => 1 + Math.floor(Math.random() * MOST), $ = (id: string) => document.getElementById(id)!;
    const SHADES: [shade: number, name: string][] = [[0, 'blue, the standard'], [.25, 'indigo'], [.5, 'violet'], [.75, 'plum'], [1, 'black and red']];
    const style = document.createElement('style');
    style.textContent = `#names{position:absolute;inset:0;pointer-events:none;overflow:hidden}#names span{position:absolute;transform:translate(-50%,0);font-size:13px;white-space:nowrap;color:var(--ink);background:var(--glass);border-radius:7px;padding:2px 8px}`;
    document.head.append(style);
    const names = document.createElement('div'); names.id = 'names'; $('stage').append(names);
    let last: View | null = null;
    const spots = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, g = grid(flock.length, w, h), tan = .21333 * Math.max(1, 1.5 * h / w), unit = h / 2 / (tan * (last?.far ?? 12) * g.k);
      return flock.map((_, i) => { const [px, py] = stand(i, g, flock.length); return { x: w / 2 + px * unit, y: h / 2 - py * unit, unit }; });
    };
    const label = () => { const at = flock.length > 1 ? spots() : []; [...names.children as HTMLCollectionOf<HTMLElement>].forEach((n, i) => { n.style.left = `${at[i].x}px`; n.style.top = `${at[i].y + 1.95 * at[i].unit}px`; }); };
    // His name and the choice of looks. Every number is a look; here are the first few of each rarity, and a random one joins them.
    const name = document.createElement('div'); name.className = 'name'; name.innerHTML = '<b>Hoozap</b><span></span>';
    const some: number[][] = [[], [], [], []]; if (!moves) for (let s = 0; s < 20000 && some[3].length < 3; s++) { const g = some[rarityOf(x.hoozap_kind(s))]; if (g.length < 10) g.push(s); }
    const looks = Looks(Faces(Promise.resolve(Uint8Array.from(atob(WASM), c => c.charCodeAt(0)).buffer), 'hoozap', 0, true), { counts: false, wear: seed => show([{ seed }], seed ? null : 'standard') });
    const tell = () => {
      const one = flock[0], k = x.hoozap_kind(one.seed); Look.wear(kin(one.seed, one.shade)); if (moves || flock.length > 1) return;
      const em = document.createElement('em'); em.textContent = RARITIES[rarityOf(k)]; name.lastElementChild!.replaceChildren(one.name ?? LOOK_NAMES[k], ...(one.name ? [] : [em]));
      const g = some[rarityOf(k)]; if (!g.includes(one.seed)) g.unshift(one.seed); looks.fill(some, one.shade === undefined ? one.seed : null);
    };
    let turn_ = 0;
    const show = (birds: Bird[], view: string | null = null) => {
      if (birds.length !== flock.length) Inspect.renew?.();
      const before = flock.length > 1; flock = birds; const mine = ++turn_, many = birds.length > 1;
      names.replaceChildren(...(many ? birds : []).map(b => { const n = document.createElement('span'); n.textContent = b.name ?? `Hoozap ${b.seed}`; return n; }));
      for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', String(k === view));
      const q = view === 'colours' || view === 'looks' ? `?show=${view}` : birds.some(b => b.seed) ? `?hoozap=${birds.map(b => b.seed).join(',')}` : '';
      history.replaceState(null, '', location.pathname + q + location.hash);
      if (many !== before) Inspect.tools?.(many); tell(); if (!many) return;
      // One after the other between two pictures, so that the page keeps moving.
      const todo = [...new Set(birds.map(b => b.seed))].filter(s => !grown.has(s)), next = () => { if (mine === turn_ && todo.length) { grow(todo.shift()!); setTimeout(next, 30); } };
      setTimeout(next, 30);
    };
    // The first bird of every look, found by its number.
    const rare = () => LOOK_NAMES.map((name, k) => { let seed = k ? 1 : 0; while (x.hoozap_kind(seed) !== k) seed++; return { seed, name: `${name}, ${RARITIES[rarityOf(k)]}` }; });
    const buttons: Record<string, HTMLButtonElement> = {};
    const controls = () => {
      const box = document.createElement('div'); box.className = 'glass tabs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Birds'); $('bar').append(box);
      const add = (key: string, text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', act); box.append(b); buttons[key] = b; };
      add('standard', 'One', () => show([{ seed: 0 }], 'standard'));
      add('random', 'Random', () => show([{ seed: random() }]));
      add('colours', 'Colours', () => show(SHADES.map(([shade, name]) => ({ seed: 0, shade, name })), 'colours'));
      add('looks', 'Looks', () => show(rare(), 'looks'));
      const q = new URLSearchParams(location.search), list = (q.get('hoozap') ?? '').split(',').filter(s => /^\d{1,9}$/.test(s)).slice(0, 6).map(s => ({ seed: +s }));
      const named = q.get('show'); if (named === 'colours' || named === 'looks') buttons[named].click(); else if (list.length) show(list, null); else show(flock, 'standard');
    };
    Inspect({
      title: 'Hoozap', inspiration: moves ? undefined : 'inspiration.png', home, near: 3.5, distant: 24,
      ...(moves ? {} : { panel: [name, looks.box], acts: [{ name: 'Moves', go: () => '../moves/' }, { name: 'Fly', go: () => `../test/voltwood/${flock[0].seed ? `?hoozap=${flock[0].seed}` : ''}` }], fits: { tan: a => .21333 * Math.max(1, 1.5 / a), wide: 3.95, tall: 2.4 }, whole: () => flock.length > 1 }),
      draw: (view, w, h) => { const more = moves?.scene(moved ? view.time - moved : 0); moved = view.time; draw({ ...view, ...more, charge: rise(view), alive: still.matches ? 0 : 1 }, w, h); listen(view, more?.strike); last = view; label(); },
      angles: !moves, one: () => show([{ seed: 0 }], 'standard'),
      parts: moves ? [] : ([['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).map(([name, id]) => ({ name, id })),
      toggles: moves ? [{ name: 'Charge', key: 'charge' }] : [{ name: 'Image pose', key: 'pose' }, { name: 'Fold wings', key: 'fold' }, { name: 'Charge', key: 'charge' }],
      stats: () => {
        const all = flock.map(b => grown.get(b.seed)).filter(b => !!b), sum = all.reduce((n, b) => n + (b.ni + b.nh) / 3, 0), one = flock.length === 1 && flock[0];
        const more: Line[] = one ? [['MB of shape', (all[0].bytes / 1e6).toFixed(1)]] : [['birds', flock.length]];
        return [...(moves?.stats() ?? []), ...(one ? [[one.name ?? '', `Hoozap ${one.seed}`] as Line] : []), ['triangles', sum.toLocaleString('en')], ...more];
      },
    });
    if (moves) { moves.controls(); tell(); } else controls();
    window.Sound?.scene('hoozap');
    window.Sound?.play('hoozap.hello', { wait: true }); if (moves?.attacks()) for (const name of Object.values(CRIES)) window.Sound?.prepare(name);
  } catch (e) { console.error(e); Inspect.fail(`Hoozap could not be drawn: ${(e as Error).message}`); }
})();
