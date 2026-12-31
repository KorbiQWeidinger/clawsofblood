// The page of all moves of one form of the water dragon, each alone: pick one, turn round it, watch it in slow motion. The same page
// serves all three forms; the address says which, such as /assets/creatures/wavern/moves/?move=climb.
// How it moves is calculated in show.blood; this file starts the move that is picked and draws what it is given.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const NAMES = ['puddrake', 'wavern', 'tsunagon'], which = Math.max(0, NAMES.findIndex(n => location.pathname.split('/').includes(n))), name = NAMES[which], title = name[0].toUpperCase() + name.slice(1);
    document.title = `${title} moves · Claws of Blood`; document.querySelector('header h1')!.textContent = title;
    const x = (await WebAssembly.instantiate(bytesOf(MOVES_MODULE), {})).instance.exports as unknown as PuddrakeMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.puddrake_moves_shader(id, at, n));
    // `id` is the number in show.blood. Without one it stands as it was modelled. The numbers of attacks begin at 16.
    const LIST: { key: string; name: string; id?: number }[] = [
      { key: 'rest', name: 'Rest pose' }, { key: 'stand', name: 'Stand', id: 0 }, { key: 'walk', name: 'Walk', id: 1 }, { key: 'run', name: 'Run', id: 2 }, { key: 'leap', name: 'Leap', id: 3 },
      { key: 'swim', name: 'Swim', id: 4 }, { key: 'dive', name: 'Dive', id: 5 }, { key: 'take-off', name: 'Take off', id: 6 }, { key: 'fly', name: 'Fly', id: 7 }, { key: 'glide', name: 'Glide', id: 8 },
      { key: 'turn', name: 'Turn', id: 9 }, { key: 'climb', name: 'Climb', id: 10 }, { key: 'plunge', name: 'Dive in the air', id: 11 }, { key: 'land', name: 'Land', id: 12 },
      ...[16, 17, 18, 19, 20, 21].map(id => { const name = read((at, n) => x.puddrake_moves_title(id, at, n)); return { key: name.toLowerCase().replaceAll(' ', '-'), name, id }; }),
      { key: 'tsunami-under-water', name: 'Tsunami under water', id: 13 }, { key: 'tsunami-in-the-air', name: 'Tsunami in the air', id: 14 },
    ].filter(m => !('id' in m) || m.id === undefined || x.puddrake_moves_can(which, m.id) === 1);
    const SEEN = 80, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const form = await Form(gl, name), water = Water(gl, text), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed), kin = form.kin(seed);
    /** What each attack sounds like. */
    const CRIES: Record<number, string> = { 16: 'dragon.drop-shot', 17: 'dragon.wave-dash', 18: 'dragon.ring-wave', 19: 'dragon.tide-jet', 20: 'dragon.whirlpool', 21: 'dragon.tsunami' };
    let now = LIST[1], id = 0n, heard = 0, slow = false, last = 0, clock = 0, seen: Float32Array = new Float32Array(SEEN);
    const start = (key: string | null) => {
      now = LIST.find(m => m.key === key) ?? LIST[1];
      if (id) x.puddrake_moves_end(id);
      id = now.id === undefined ? 0n : x.puddrake_moves_start(which, now.id);
      if (now.id !== undefined && !id) throw Error('the move could not start');
      heard = 0; if (now.id === 13 || now.id === 14) window.Sound?.prepare('attack.fails'); if (CRIES[now.id ?? 0]) window.Sound?.prepare(CRIES[now.id ?? 0]);
    };
    const go = (dt: number) => {
      const t = dt * (slow ? .25 : 1); clock += t;
      if (id) {
        // The module takes a tenth of a second at once at most.
        for (let left = t; left > 0; left -= .1) x.puddrake_moves_go(id, Math.min(left, .1));
        if (!x.puddrake_moves_see(id, at, SEEN)) throw Error('the move is gone');
        seen = new Float32Array(x.memory.buffer, at, SEEN).slice();
        // It is heard to fail when it does.
        const fails = seen[67] < 0;
        // Number 12 of an attack counts them. In slow motion the sound would run ahead of it.
        if (seen[52] && seen[64] !== heard && (!fails || seen[53] >= seen[65])) { heard = seen[64]; if (!slow) window.Sound?.play(fails ? 'attack.fails' : CRIES[seen[52]]); }
      } else { seen = new Float32Array(SEEN); x.puddrake_moves_see(rest, at, SEEN); seen.set(new Float32Array(x.memory.buffer, at, 1)); seen[13] = -1000; }
    };
    // Only to know how large it is while it stands as it was modelled.
    const rest = x.puddrake_moves_start(which, 0);
    const TALL = [.98, 1.4, 1.96][which], home = { yaw: .75, pitch: .16, far: 14 * TALL * .36, focus: [0, 0, 0] as Vec3 };
    /** For attacks: how much further away the camera stands, for the largest form, and how far ahead of it it looks, in metres. */
    const STEPS_BACK: Record<number, [number, number]> = { 16: [1.8, 6.5], 17: [1.35, 0], 18: [1.7, 0], 19: [1.7, 5.5], 20: [1.9, 5], 21: [2.6, 3], 13: [1.7, 0], 14: [1.7, 0] };
    // `free` is the part of the picture above the buttons, in whose middle it moves.
    const draw = (view: View, w: number, h: number, free = 1) => {
      const unit = seen[0], attack = seen.slice(52, 68), [wide, ahead] = STEPS_BACK[now.id ?? 0] ?? [1, 0];
      const l = lensAt(view.yaw, Math.max(seen[13] < -900 ? .02 : -1.5, view.pitch), view.far * (1 + (wide - 1) * 1.96 / TALL) / Math.max(.75, free), [view.focus[0], view.focus[1] + TALL * .5 + seen[2] * .5, view.focus[2] + ahead], w, h, 1 - free);
      const s = standing(unit); s[Stance.lift] = seen[2]; s[Stance.yaw] = seen[1]; s[Stance.blink] = seen[3]; s[Stance.charge] = view.charge || seen[4]; s.set(seen.subarray(16, 52), Stance.rig);
      const scene: Shore = { lens: l.lens, eye: l.eye, kin, clock, ground: seen[12], sea: seen[13], at: [seen[9], seen[10], seen[11]], swims: seen[8] === 1 ? seen[5] : 0, unit, attack, gem: seen.subarray(68, 77) };
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, s, seed, clock, false, { part: view.part }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      water.solid(scene); if (water.deep(scene)) water.under(scene, l); else form.sky(l); gl.enable(gl.BLEND); water.clear(scene);
      gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); form.draw(l, s, seed, clock, true, { part: view.part }); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // Once before anything is tapped, so that the first tap already allows sound.
    window.Sound?.prepare(CRIES[16]);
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
      stats: () => id ? [['km/h', Math.round(seen[5] * 3.6)], ...(seen[8] === 3 || now.id === 10 ? [['m high', seen[6].toFixed(1)] as Line] : [])] : [],
    });
    document.getElementById('bar')!.lastElementChild!.after(Object.assign(document.createElement('div'), { className: 'glass tabs' })); document.getElementById('bar')!.lastElementChild!.append(button('Slow motion', false, b => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); }));
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
