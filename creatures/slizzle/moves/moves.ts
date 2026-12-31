// The page of the fire snakes' moves: pick a form and a move, and look at it from all sides, also in slow motion. What happens
// is calculated in show.blood; this file starts the move that is picked and draws what it is given.
// The address keeps both: ?form=scorchiss&move=fire-portal. Without a form it is the one whose folder the page is in.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const SLITHER: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  /** What each attack sounds like, by its number in book.blood. */
  const CRIES: Record<number, string> = { 32: 'snake.spit', 33: 'snake.lunge', 34: 'snake.wave', 35: 'snake.eruption', 36: 'snake.portal', 37: 'snake.breath', 38: 'snake.meteor' };
  try {
    const x = (await WebAssembly.instantiate(bytesOf(SLITHER), {})).instance.exports as unknown as SlizzleMovesModule; x.__wasm_call_ctors?.();
    const NAMES = ['slizzle', 'scorchiss', 'infernaconda'], read = reader(x as unknown as BloodModule), program = (id: number) => programOf(gl, read((at, n) => x.slizzle_moves_shader(id, at, n)), read((at, n) => x.slizzle_moves_shader(id + 1, at, n)));
    const lights = program(0), land = program(2), rock = program(4), none = gl.createVertexArray();
    // `id` is the number in show.blood, for attacks the one in their book.
    const LIST = [{ id: 0, key: 'rest', name: 'Rest' }, { id: 1, key: 'slither', name: 'Slither' }, { id: 2, key: 'hill', name: 'Over a hill' }, { id: 3, key: 'water', name: 'At the water' },
      ...Array.from({ length: 7 }, (_, i) => ({ id: 32 + i, key: read((at, n) => x.slizzle_moves_book(32 + i, 1, at, n)), name: read((at, n) => x.slizzle_moves_book(32 + i, 0, at, n)) }))];
    const SEEN = 284, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const q = new URLSearchParams(location.search), seed = Number(/^\d{1,9}$/.exec(q.get('seed') ?? '')?.[0] ?? 0), forms = new Map<number, Promise<Form>>();
    const formOf = (stage: number) => { let f = forms.get(stage); if (!f) forms.set(stage, f = Form(gl, NAMES[stage]).then(f => { f.grow(seed); return f; })); return f; };
    let stage = Math.max(0, NAMES.indexOf(q.get('form') ?? location.pathname.split('/').at(-3) ?? '')), move = LIST.find(m => m.key === q.get('move')) ?? LIST[1], id = 0n, slow = false, clock = 0, seen = new Float32Array(SEEN);
    const open = (m: typeof move, s: number) => m.id < 32 || !!x.slizzle_moves_knows(s, m.id);
    const start = () => {
      if (!open(move, stage)) move = LIST[1];
      if (id) x.slizzle_moves_end(id);
      id = x.slizzle_moves_start(stage, move.id); if (!id) throw Error('no such move');
    };
    const go = (dt: number) => { for (let left = dt; left > 0; left -= .1) x.slizzle_moves_go(id, Math.min(left, .1)); if (!x.slizzle_moves_see(id, at, SEEN)) throw Error('the move is gone'); seen = new Float32Array(x.memory.buffer, at, SEEN).slice(); clock += dt; if (seen[25] && !Inspect.held) window.Sound?.play(CRIES[seen[25]]); };
    let form = await formOf(stage); start(); go(1 / 60); for (const name of Object.values(CRIES)) window.Sound?.prepare(name);

    // How much the camera has to take in, by form.
    const SIZE = [.62, 1, 1.5], home = { yaw: 1.1, pitch: .14, far: 10, focus: [0, 0, 0] as Vec3 };
    /** The same camera for one who stands elsewhere. */
    const from = (l: Lens, p: Vec3): Lens => { const lens = l.lens.slice(); for (let r = 0; r < 4; r++) lens[12 + r] += lens[r] * p[0] + lens[4 + r] * p[1] + lens[8 + r] * p[2]; return { ...l, lens, eye: [l.eye[0] - p[0], l.eye[1] - p[1], l.eye[2] - p[2]] }; };
    const draw = (view: View, w: number, h: number, free = 1) => {
      const m = seen, tall = SIZE[stage], far = view.far / 10 * m[9] / .72 / Math.max(.75, free), high = .5 * tall + .03 * m[9];
      const l = lensAt(view.yaw, Math.max(.02, view.pitch), far, [m[6], m[7] + high, m[8]], w, h, 1 - free), place: Vec3 = [m[0], m[1], m[2]], kin = form.kin(seed);
      const s = standing(1); s[Stance.yaw] = m[3]; s[Stance.charge] = m[4]; s[Stance.blink] = blink(clock); s.set(m.subarray(28, 64), Stance.rig);
      const way = m.subarray(64, 136), all: { l: Lens; s: Stance; p: Vec3 }[] = [{ l: from(l, place), s, p: place }];
      // Half through a portal it is drawn twice, each time only the part on that side.
      if (m[11]) { const t = s.slice(), p: Vec3 = [m[0] + m[12], m[1] + m[13], m[2] + m[14]]; t.set(m.subarray(136, 140), Stance.rig + 16); all.push({ l: from(l, p), s: t, p }); }
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const e of all) form.draw(e.l, e.s, seed, clock, false, { way }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const world = (p: Program) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, l.lens); gl.uniform3fv(p.u('eye'), l.eye); gl.uniform1f(p.u('now'), clock); gl.uniform4fv(p.u('kin'), kin); gl.bindVertexArray(none); };
      if (m[15]) { world(rock); gl.uniform4f(rock.u('stone'), m[16], m[17], m[18], .6 + .4 * stage); gl.uniform2f(rock.u('hit'), m[19], m[20]); gl.drawArrays(gl.TRIANGLES, 0, 2304); }
      // The land, dark where the snake lies on it and lit by its fires.
      const shade = new Float32Array(48), joints = form.joints(s, clock, way)!, sn = Math.sin(m[3]), cs = Math.cos(m[3]), KNOTS = all.length > 1 ? 8 : 16; let n = 0;
      for (const e of all) for (let i = 0; i < KNOTS; i++) {
        const o = (2 + Math.round(6 + i * 33 / (KNOTS - 1))) * 8 + 4, a = joints[o], b = joints[o + 1], c = joints[o + 2], cut = e.s.subarray(Stance.rig + 16, Stance.rig + 20);
        const there = (!cut[2] || c * cut[2] < cut[3]) && b < tall * .45; shade.set([e.p[0] + a * cs + c * sn, e.p[2] - a * sn + c * cs, there ? .16 * tall : 0], n++ * 3);
      }
      const glow = new Float32Array(16), fires = m.subarray(140), many = m[23]; let g = 0;
      for (let i = 0; i < many && g < 4; i++) { const [what, strong, , , a, b, c, size] = fires.subarray(i * 12, i * 12 + 8); if (what === 7 || what === 6) continue; glow.set([a, b + .5, c, strong * Math.min(3, .8 + size)], g++ * 4); }
      world(land); gl.uniform3f(land.u('focus'), m[6], m[7], m[8]); gl.uniform2f(land.u('scene'), m[21], m[22]); gl.uniform3fv(land.u('shade'), shade); gl.uniform4fv(land.u('glow'), glow); gl.drawArrays(gl.TRIANGLES, 0, 86400);
      form.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const burn = () => { if (!many) return; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); world(lights); gl.uniform4fv(lights.u('L'), fires.subarray(0, 144)); gl.drawArrays(gl.TRIANGLES, 0, 4608 * many); };
      burn(); for (const e of all) form.draw(e.l, e.s, seed, clock, true, { way });
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // It blinks now and then.
    const blink = (t: number) => { const k = t % 4.7 - 4.4; return k > 0 ? Math.sin(Math.min(1, k / .3) * Math.PI) ** .5 : 0; };

    // For pictures and tests: how it looks `t` seconds into a move.
    window.shot = (view: Partial<View> & { t?: number }, w, h) => { Inspect.held = true; start(); clock = 0; go(view.t ?? 0); canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(form.kin(seed));

    const bar = document.getElementById('bar')!, box = (label: string) => { const b = document.createElement('div'); b.className = 'glass tabs'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', label); return b; };
    const button = (to: HTMLElement, text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); to.append(b); return b; };
    const kinds = box('Form'), moves = box('Moves'), pace = box('Pace'); moves.classList.add('long');
    const tell = () => {
      which.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stage)));
      LIST.forEach((m, i) => { all[i].hidden = !open(m, stage); all[i].setAttribute('aria-pressed', String(m === move)); });
      const b = all[LIST.indexOf(move)]; moves.scrollTo({ left: b.offsetLeft - (moves.clientWidth - b.offsetWidth) / 2 });
      history.replaceState(null, '', `${location.pathname}?form=${NAMES[stage]}&move=${move.key}${seed ? `&seed=${seed}` : ''}${location.hash}`);
    };
    const which = NAMES.map((name, i) => button(kinds, name[0].toUpperCase() + name.slice(1), () => { formOf(i).then(f => { form = f; stage = i; start(); go(1 / 60); tell(); Inspect.renew?.(); }, e => { console.error(e); Inspect.fail(`${name} could not be drawn: ${(e as Error).message}`); }); }));
    const all = LIST.map(m => button(moves, m.name, () => { move = m; start(); go(1 / 60); tell(); }));
    const calm = button(pace, 'Slow motion', () => { slow = !slow; calm.setAttribute('aria-pressed', String(slow)); }); calm.setAttribute('aria-pressed', 'false');
    bar.prepend(kinds, moves); tell(); Look.one(kinds); Look.one(moves);
    const dock = document.getElementById('dock')!; let last = 0;
    Inspect({
      title: 'Moves', home, near: 3.5, distant: 22,
      draw(view, w, h) { const dt = last ? Math.min(.1, view.time - last) : 0; last = view.time; go(dt * (slow ? .2 : 1)); draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => [['km/h', Math.round(seen[10] * 3.6)]],
    });
    bar.append(pace);
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
