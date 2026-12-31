// The page of all moves of Coralray, each alone: pick one, turn round it, watch it in slow motion. How it moves is calculated in
// show.blood; this file starts the move that is picked and draws what it is given. The water is that of the dragon's page, water.ts.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const name = 'coralray', title = 'Coralray';
    const x = (await WebAssembly.instantiate(bytesOf(MOVES_MODULE), {})).instance.exports as unknown as CoralrayMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.coralray_moves_shader(id, at, n));
    // `id` is the number in show.blood. Without one it stands as it was modelled. The numbers of attacks are those of its book.
    const LIST: { key: string; name: string; id?: number }[] = [
      { key: 'rest', name: 'Rest pose' }, { key: 'float', name: 'Float', id: 0 }, { key: 'glide', name: 'Glide', id: 1 }, { key: 'swim', name: 'Swim', id: 2 }, { key: 'turn', name: 'Turn', id: 3 },
      { key: 'dive', name: 'Dive', id: 4 }, { key: 'sail', name: 'Sail', id: 5 }, { key: 'land', name: 'On land', id: 6 },
      ...[16, 64, 18, 65, 66, 20].map(id => { const name = read((at, n) => x.coralray_moves_title(id, at, n)); return { key: name.toLowerCase().replaceAll(' ', '-'), name, id }; }),
    ];
    const SEEN = 80, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const form = await Form(gl, name), water = Water(gl, text), surf = Surf(gl, half => text(8 + half)), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed), kin = form.kin(seed);
    let now = LIST[1], id = 0n, slow = false, last = 0, clock = 0, seen: Float32Array = new Float32Array(SEEN);
    const start = (key: string | null) => {
      now = LIST.find(m => m.key === key) ?? LIST[1];
      if (id) x.coralray_moves_end(id);
      id = now.id === undefined ? 0n : x.coralray_moves_start(now.id);
      if (now.id !== undefined && !id) throw Error('the move could not start');
      if (CRIES[now.id ?? 0]) window.Sound?.prepare(CRIES[now.id ?? 0]);
    };
    const go = (dt: number) => {
      const t = dt * (slow ? .25 : 1); clock += t;
      if (id) {
        // The module takes a tenth of a second at once at most.
        for (let left = t; left > 0; left -= .1) x.coralray_moves_go(id, Math.min(left, .1));
        if (!x.coralray_moves_see(id, at, SEEN)) throw Error('the move is gone');
        seen = new Float32Array(x.memory.buffer, at, SEEN).slice(); const cry = CRIES[seen[14]]; if (cry && !slow && !Inspect.held) window.Sound?.play(cry);
      } else { seen = new Float32Array(SEEN); x.coralray_moves_see(rest, at, SEEN); seen.set(new Float32Array(x.memory.buffer, at, 1)); seen[13] = -1000; }
    };
    // Only to know how large it is while it stands as it was modelled.
    const rest = x.coralray_moves_start(0);
    /** What its attacks sound like, by their number. The first three are the dragon's. */
    const CRIES: Record<number, string> = { 16: 'dragon.drop-shot', 18: 'dragon.ring-wave', 20: 'dragon.whirlpool', 64: 'coralray.breach', 65: 'coralray.undertow', 66: 'coralray.disc' };
    const TALL = .5, home = { yaw: .75, pitch: .24, far: 6.5, focus: [0, 0, 0] as Vec3 };
    /** For moves that need room: how much further away the camera stands, and how far ahead of it it looks, in metres. */
    const STEPS_BACK: Record<number, [number, number]> = { 5: [1.5, 0], 16: [2.1, 5.6], 18: [2.0, 0], 20: [2.4, 4.6], 64: [2.0, 1], 65: [1.85, 4.8], 66: [2.3, 6.2] };
    // `free` is the part of the picture above the buttons, in whose middle it moves.
    const draw = (view: View, w: number, h: number, free = 1) => {
      const unit = seen[0], attack = seen.slice(52, 68), [wide, ahead] = STEPS_BACK[now.id ?? 0] ?? [1, 0];
      const l = lensAt(view.yaw, Math.max(seen[13] < -900 ? .02 : -1.5, view.pitch), view.far * wide / Math.max(.75, free), [view.focus[0], view.focus[1] + TALL * .5 + seen[2] * .5, view.focus[2] + ahead], w, h, 1 - free);
      const s = standing(unit); s[Stance.lift] = seen[2]; s[Stance.yaw] = seen[1]; s[Stance.blink] = seen[3]; s[Stance.charge] = view.charge || seen[4]; s.set(seen.subarray(16, 52), Stance.rig);
      const scene: Shore = { lens: l.lens, eye: l.eye, kin, clock, ground: seen[12], sea: seen[13], at: [seen[9], seen[10], seen[11]], swims: seen[8] === 1 && seen[6] > -.8 ? seen[5] : 0, unit, attack, gem: seen.subarray(68, 77) };
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, s, seed, clock, false, { part: view.part }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      water.solid(scene); if (water.deep(scene)) water.under(scene, l); else form.sky(l); gl.enable(gl.BLEND); water.clear(scene); surf.clear(scene);
      gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); form.draw(l, s, seed, clock, true, { part: view.part }); gl.depthMask(true); gl.disable(gl.BLEND);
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
      stats: () => id ? [['km/h', Math.round(seen[5] * 3.6)], ...(seen[8] === 2 ? [['m high', Math.max(0, seen[6]).toFixed(1)] as Line] : seen[6] < -.5 ? [['m deep', (-seen[6]).toFixed(1)] as Line] : [])] : [],
    });
    document.getElementById('bar')!.lastElementChild!.after(Object.assign(document.createElement('div'), { className: 'glass tabs' })); document.getElementById('bar')!.lastElementChild!.append(button('Slow motion', false, b => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); }));
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
