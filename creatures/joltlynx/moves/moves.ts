// The page of all of Joltlynx's moves, each alone: pick one, turn round it, watch it in slow motion.
// How it moves is calculated in show.blood; this file starts the move that is picked and draws what it is given.
// The address keeps the move: ?move=branch-pounce.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const LYNX_MOVES: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const title = 'Joltlynx'; document.title = `${title} moves · Claws of Blood`; document.querySelector('header h1')!.textContent = title;
    const x = (await WebAssembly.instantiate(bytesOf(LYNX_MOVES), {})).instance.exports as unknown as JoltlynxMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.joltlynx_moves_shader(id, at, n));
    // `id` is the number in show.blood, for an attack its own number and 100. Without one it stands as it was modelled.
    const LIST: { key: string; name: string; id?: number }[] = [{ key: 'rest', name: 'Rest pose' }, { key: 'stand', name: 'Stand', id: 0 }, { key: 'walk', name: 'Walk', id: 1 }, { key: 'run', name: 'Run', id: 2 }, { key: 'leap', name: 'Leap', id: 3 }, { key: 'climb', name: 'Climb', id: 4 }];
    for (let i = 0, kind; (kind = x.joltlynx_moves_attack(i)); i++) { const name = read((at, n) => x.joltlynx_moves_title(kind, at, n)); LIST.push({ key: name.toLowerCase().replaceAll(' ', '-'), name, id: 100 + kind }); }
    // Mirrored in show.blood.
    const [POSED, OWN, TREE, COUNTS, LENT, GEMS, SEEN] = [16, 52, 124, 128, 130, 410, 437], at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const form = await Form(gl, 'joltlynx'), spark = Spark(gl, text), bolt = Bolt(gl, programOf(gl, text(10), text(11)).p), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed), kin = form.kin(seed);
    /** What its own attacks sound like, by their number in book.blood, a pounce that lands and the ball when it goes off. The ones it shares with Hoozap are in bolt.ts. */
    const OWN_CRIES: Record<number, string> = { 48: 'lynx.claws', 49: 'lynx.pounce', 50: 'lynx.orb' }, LANDS = 'lynx.landing', BURST = 'lynx.orb-burst';
    let now = LIST[1], id = 0n, begun = 0, bursts = 0, lands = 0, slow = false, last = 0, clock = 0, seen: Float32Array = new Float32Array(SEEN);
    const start = (key: string | null) => {
      now = LIST.find(m => m.key === key) ?? LIST[1];
      if (id) x.joltlynx_moves_end(id);
      id = now.id === undefined ? 0n : x.joltlynx_moves_start(now.id);
      if (now.id !== undefined && !id) throw Error('the move could not start');
      begun = bursts = lands = 0;
      const kind = (now.id ?? 0) - 100, name = OWN_CRIES[kind] ?? CRIES[kind]; if (name) window.Sound?.prepare(name); if (kind === 49) window.Sound?.prepare(LANDS); if (kind === 50) window.Sound?.prepare(BURST);
    };
    const go = (dt: number) => {
      const t = dt * (slow ? .25 : 1); clock += t; if (!id) { seen = new Float32Array(SEEN); seen[0] = .3; return; }
      // The module takes a tenth of a second at once at most.
      for (let left = t; left > 0; left -= .1) x.joltlynx_moves_go(id, Math.min(left, .1));
      if (!x.joltlynx_moves_see(id, at, SEEN)) throw Error('the move is gone');
      seen = new Float32Array(x.memory.buffer, at, SEEN).slice();
      // In slow motion a sound would run ahead of what is seen.
      const quiet = slow || Inspect.held, kind = (now.id ?? 0) - 100;
      if (seen[13] !== begun) { begun = seen[13]; if (!quiet) { if (OWN_CRIES[kind]) window.Sound?.play(OWN_CRIES[kind]); else cry(kind); } }
      if (seen[15] !== lands) { lands = seen[15]; if (!quiet && kind === 49) window.Sound?.play(LANDS); }
      if (seen[14] !== bursts) { bursts = seen[14]; if (!quiet) window.Sound?.play(BURST); }
    };
    const home = { yaw: .75, pitch: .16, far: 5.4, focus: [0, 0, 0] as Vec3 };
    /** For what needs more room: how much further away the camera stands, how far ahead of the lynx it looks, in metres, and how far round it goes.
     *  In an upright picture it stands behind the lynx, so that whoever is ahead of it is seen too. */
    const STEPS_BACK: Record<string, [far: number, ahead: number, round?: number]> = { leap: [1.4, 0], climb: [1.6, 0, 1.75], 'spark-claws': [2.2, 3.1, .5], 'branch-pounce': [2.2, 1.2, .4], 'tail-orb': [2.5, 3.6, .5], 'storm-burst': [2.2, 0], 'lightning-strike': [2.3, 2.6, .5], 'static-shield': [2.1, 2.3, .5], 'chain-lightning': [2.8, 3.8, .5] };
    // `free` is the part of the picture above the buttons, in whose middle it moves.
    const draw = (view: View, w: number, h: number, free = 1) => {
      const [wide, ahead, side = 0] = STEPS_BACK[now.key] ?? [1, 0], round = side && w < h ? 1.75 : side, far = view.far * wide * (side && w < h ? .82 : 1) / Math.max(.75, free);
      const l = lensAt(view.yaw + round, Math.max(.02, view.pitch), far, [view.focus[0], view.focus[1] + .52 + seen[2] * .5, view.focus[2] + ahead], w, h, 1 - free);
      const s = standing(seen[0]); s[Stance.lift] = seen[2]; s[Stance.yaw] = seen[1]; s[Stance.blink] = seen[3]; s[Stance.charge] = view.charge || seen[4]; s.set(seen.subarray(POSED, POSED + 36), Stance.rig);
      const scene: Glade = { lens: l.lens, eye: l.eye, kin, clock, high: h, ground: seen[12], at: [seen[9], seen[10], seen[11]], tree: seen.subarray(TREE, COUNTS), own: seen.subarray(OWN, TREE) };
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, s, seed, clock, false, { part: view.part }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      form.sky(l); gl.enable(gl.BLEND); spark.solid(scene);
      gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); form.draw(l, s, seed, clock, true, { part: view.part });
      spark.light(scene); bolt({ lens: l.lens, eye: l.eye, unit: 1, shown: seen.subarray(LENT, LENT + 28 * seen[COUNTS]), kin, targets: seen.subarray(GEMS, GEMS + 9 * seen[COUNTS + 1]), clock, high: h, level: 1 }); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    start(new URLSearchParams(location.search).get('move')); go(0);
    // For pictures and tests: how it looks `t` seconds into a move.
    window.shot = (view: Partial<View> & { move?: string; t?: number }, w, h) => {
      Inspect.held = true; if (view.move) { start(view.move); clock = 0; } for (let left = view.t ?? 0; left > 1e-6; left -= 1 / 60) go(Math.min(left, 1 / 60)); if (!view.t) go(0);
      canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png');
    };
    window.counts = { triangles: (it.ni + it.nh) / 3, vertices: it.nv, ms: it.ms, moves: LIST.map(m => m.key) };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(kin);

    const box = document.createElement('div'); box.className = 'glass tabs moves'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Moves'); document.getElementById('bar')!.prepend(box);
    const style = document.createElement('style'); style.textContent = '#bar .moves{flex-wrap:wrap;justify-content:center}@media (max-width:640px),(max-height:520px){#bar .moves{flex-wrap:nowrap;justify-content:flex-start;max-width:100%;overflow-x:auto;scrollbar-width:none}}'; document.head.append(style);
    const button = (text: string, on: boolean, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => act(b)); return b; };
    const all = LIST.map(m => button(m.name, m === now, () => {
      start(m.key); all.forEach((b, i) => b.setAttribute('aria-pressed', String(LIST[i] === now)));
      history.replaceState(null, '', `${location.pathname}?move=${m.key}${seed ? `&seed=${seed}` : ''}${location.hash}`);
    }));
    box.append(...all); Look.one(box);
    const dock = document.getElementById('dock')!;
    Inspect({
      title, home, near: home.far * .35, distant: home.far * 2.6,
      draw(view, w, h) { go(last ? Math.min(.1, view.time - last) : 0); last = view.time; draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => id ? [['km/h', Math.round(seen[5] * 3.6)], ...(now.key === 'climb' ? [['m high', seen[6].toFixed(1)] as Line] : [])] : [],
    });
    document.getElementById('bar')!.lastElementChild!.after(Object.assign(document.createElement('div'), { className: 'glass tabs' })); document.getElementById('bar')!.lastElementChild!.append(button('Slow motion', false, b => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); }));
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
