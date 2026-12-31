// The page of all of Preysicle's moves, each alone: pick one, turn round it, watch it in slow motion.
// How it moves is calculated in show.blood; this file starts the move that is picked and draws what it is given.
// The address keeps the move: ?move=twin-scythes.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const MANTIS_MOVES: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const title = 'Preysicle'; document.title = `${title} moves · Claws of Blood`; document.querySelector('header h1')!.textContent = title;
    const x = (await WebAssembly.instantiate(bytesOf(MANTIS_MOVES), {})).instance.exports as unknown as PreysicleMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.preysicle_moves_shader(id, at, n));
    // `id` is the number in show.blood. Without one it stands as it was modelled.
    const LIST: { key: string; name: string; id?: number }[] = [{ key: 'rest', name: 'Rest pose' }, { key: 'stand', name: 'Stand', id: 0 }, { key: 'walk', name: 'Walk', id: 1 }, { key: 'run', name: 'Run', id: 2 }, { key: 'leap', name: 'Leap', id: 3 }];
    for (let i = 0, kind; (kind = x.preysicle_moves_attack(i)); i++) { const name = read((at, n) => x.preysicle_moves_title(kind, at, n)); LIST.push({ key: name.toLowerCase().replaceAll(' ', '-'), name, id: kind }); }
    // Mirrored in show.blood.
    const [POSED, OWN, COUNTS, GEMS, TWIN, SEEN] = [16, 52, 144, 148, 175, 211], at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const form = await Form(gl, 'preysicle'), frost = Frost(gl, text), bolt = Bolt(gl, programOf(gl, text(10), text(11)).p), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed), kin = form.kin(seed);
    /** What its attacks sound like, by their number in book.blood, and the copy when it breaks. */
    const SOUNDS: Record<number, string> = { 112: 'mantis.sickle', 113: 'mantis.decoy', 114: 'mantis.fan', 115: 'mantis.scythes', 116: 'mantis.grip', 117: 'mantis.clear' }, BREAKS = 'mantis.decoy-breaks';
    let now = LIST[1], id = 0n, begun = 0, bursts = 0, slow = false, last = 0, clock = 0, seen: Float32Array = new Float32Array(SEEN);
    const start = (key: string | null) => {
      now = LIST.find(m => m.key === key) ?? LIST[1];
      if (id) x.preysicle_moves_end(id);
      id = now.id === undefined ? 0n : x.preysicle_moves_start(now.id);
      if (now.id !== undefined && !id) throw Error('the move could not start');
      begun = bursts = 0;
      const name = SOUNDS[now.id ?? 0]; if (name) window.Sound?.prepare(name); if (now.id === 113) window.Sound?.prepare(BREAKS);
    };
    const go = (dt: number) => {
      const t = dt * (slow ? .25 : 1); clock += t; if (!id) { seen = new Float32Array(SEEN); seen[0] = .3; return; }
      // The module takes a tenth of a second at once at most.
      for (let left = t; left > 0; left -= .1) x.preysicle_moves_go(id, Math.min(left, .1));
      if (!x.preysicle_moves_see(id, at, SEEN)) throw Error('the move is gone');
      seen = new Float32Array(x.memory.buffer, at, SEEN).slice();
      // In slow motion a sound would run ahead of what is seen.
      const quiet = slow || Inspect.held;
      if (seen[13] !== begun) { begun = seen[13]; if (!quiet) window.Sound?.play(SOUNDS[now.id ?? 0]); }
      if (seen[14] !== bursts) { bursts = seen[14]; if (!quiet) window.Sound?.play(BREAKS); }
    };
    const home = { yaw: .75, pitch: .16, far: 5.4, focus: [0, 0, 0] as Vec3 };
    /** For what needs more room: how much further away the camera stands, how far ahead of the mantis it looks, in metres, and how far round it goes.
     *  In an upright picture it stands behind the mantis, so that whoever is ahead of it is seen too. */
    const STEPS_BACK: Record<string, [far: number, ahead: number, round?: number]> = { leap: [1.4, 0], 'flying-sickle': [2.5, 3.4, 1.3], 'decoy-step': [2.6, 3.6, -.45], 'frost-fan': [2.4, 0], 'twin-scythes': [1.8, 1.6, .45], 'cold-grip': [2.3, 2.8, .3], 'clear-ice': [1.05, 0] };
    // `free` is the part of the picture above the buttons, in whose middle it moves.
    const draw = (view: View, w: number, h: number, free = 1) => {
      const [wide, ahead, side = 0] = STEPS_BACK[now.key] ?? [1, 0], round = side && w < h ? 1.75 : side, far = view.far * wide * (side && w < h ? .82 : 1) / Math.max(.75, free);
      const l = lensAt(view.yaw + round, Math.max(.02, view.pitch), far, [view.focus[0], view.focus[1] + .62 + seen[2] * .5, view.focus[2] + ahead], w, h, 1 - free);
      const s = standing(seen[0]); s[Stance.lift] = seen[2]; s[Stance.yaw] = seen[1]; s[Stance.blink] = seen[3]; s[Stance.charge] = view.charge || seen[4]; s.set(seen.subarray(POSED, POSED + 36), Stance.rig);
      const own = seen.subarray(OWN, COUNTS), copy = own.subarray(80), scene: Fjord = { lens: l.lens, eye: l.eye, kin, clock, high: h, lift: seen[2], veil: seen[15], at: [seen[9], seen[10], seen[11]], own };
      // The copy is the mantis once more, of ice, where it was left. A form is always drawn at the middle, so the camera moves instead.
      const there = copy[0] && copy[2] < 0 ? standing(seen[0]) : null, away = { ...l, lens: l.lens.slice(), eye: [l.eye[0] - copy[4], l.eye[1], l.eye[2] - copy[6]] as Vec3 };
      if (there) { there.set(seen.subarray(TWIN, TWIN + 36), Stance.rig); there[Stance.yaw] = copy[7]; there[Stance.lift] = copy[5] - seen[0] * SOLES.preysicle; for (let r = 0; r < 4; r++) away.lens[12 + r] += l.lens[r] * copy[4] + l.lens[8 + r] * copy[6]; }
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, s, seed, clock, false, { part: view.part }); if (there) form.draw(away, there, seed, 0, false, { surge: 1.5 + copy[8] }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      frost.solid(scene); form.sky(l); gl.enable(gl.BLEND); frost.floor(scene);
      gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); form.draw(l, s, seed, clock, true, { part: view.part });
      frost.mist(scene); bolt({ lens: l.lens, eye: l.eye, unit: 1, shown: new Float32Array(0), kin, targets: seen.subarray(GEMS, GEMS + 9 * seen[COUNTS]), clock, high: h, level: 1 }); gl.depthMask(true); gl.disable(gl.BLEND);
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
      stats: () => id ? [['km/h', Math.round(seen[5] * 3.6)]] : [],
    });
    document.getElementById('bar')!.lastElementChild!.after(Object.assign(document.createElement('div'), { className: 'glass tabs' })); document.getElementById('bar')!.lastElementChild!.append(button('Slow motion', false, b => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); }));
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
