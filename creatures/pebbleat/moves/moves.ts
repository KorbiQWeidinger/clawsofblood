// The page of the ram's moves: pick a form and a move, and look at it from all sides, also in slow motion. What happens is
// calculated in show.blood; this file starts the move that is picked and draws what it is given.
// The address keeps both: ?form=ramolith&move=mountainfall. Without a form it is the one whose folder the page is in.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const RAM_MOVES: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const x = (await WebAssembly.instantiate(bytesOf(RAM_MOVES), {})).instance.exports as unknown as PebbleatMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.pebbleat_moves_shader(id, at, n)), program = (id: number) => programOf(gl, text(id), text(id + 1));
    const rocks = program(0), land = program(2), stones = program(10), cracks = program(12), lights = program(20), rock = program(24), NAMES = ['pebbleat', 'ramolith'], none = gl.createVertexArray();
    /** What each attack sounds like, by its number in book.blood. */
    const CRIES: Record<number, string> = { 80: 'magmole.toss', 83: 'magmole.quake', 128: 'ram.charge', 129: 'ram.ring', 130: 'ram.hammer', 131: 'ram.step', 132: 'ram.fall' };
    // `id` is the number in show.blood, for attacks the one in the book.
    const LIST = [{ id: 0, key: 'rest', name: 'Rest' }, { id: 1, key: 'walk', name: 'Walk and run' }, { id: 2, key: 'climb', name: 'Climb' }, { id: 3, key: 'water', name: 'At the water' }];
    for (let i = 0, id = 0; (id = x.pebbleat_moves_number(i)); i++) LIST.push({ id, key: read((at, n) => x.pebbleat_moves_book(i, 1, at, n)), name: read((at, n) => x.pebbleat_moves_book(i, 0, at, n)) });
    const SEEN = 500, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const q = new URLSearchParams(location.search), seed = Number(/^\d{1,9}$/.exec(q.get('seed') ?? '')?.[0] ?? 0), forms = new Map<number, Promise<Form>>();
    const formOf = (stage: number) => { let f = forms.get(stage); if (!f) forms.set(stage, f = Form(gl, NAMES[stage]).then(f => { f.grow(seed); return f; })); return f; };
    let stage = Math.max(0, NAMES.indexOf(q.get('form') ?? location.pathname.split('/').at(-3) ?? ''));
    let move = LIST.find(m => m.key === q.get('move')) ?? LIST[1], id = 0n, slow = false, clock = 0, seen = new Float32Array(SEEN);
    const open = (m: typeof move, s: number) => m.id < 4 || !!x.pebbleat_moves_knows(s, m.id);
    const start = () => { if (!open(move, stage)) move = LIST[1]; if (id) x.pebbleat_moves_end(id); id = x.pebbleat_moves_start(stage, move.id); if (!id) throw Error('no such move'); };
    const go = (dt: number) => {
      for (let left = dt; left > 0; left -= .1) { x.pebbleat_moves_go(id, Math.min(left, .1)); if (!x.pebbleat_moves_see(id, at, SEEN)) throw Error('the move is gone'); }
      seen = new Float32Array(x.memory.buffer, at, SEEN).slice(); clock += dt; if (seen[15] && !Inspect.held) window.Sound?.play(CRIES[seen[15]]);
    };
    let form = await formOf(stage), kin = form.kin(seed); start(); go(1 / 60); for (const name of Object.values(CRIES)) window.Sound?.prepare(name);

    const home = { yaw: 1.0, pitch: .16, far: 10, focus: [0, 0, 0] as Vec3 };
    /** The same camera for one who stands elsewhere. */
    const from = (l: Lens, p: Vec3): Lens => { const lens = l.lens.slice(); for (let r = 0; r < 4; r++) lens[12 + r] += lens[r] * p[0] + lens[4 + r] * p[1] + lens[8 + r] * p[2]; return { ...l, lens, eye: [l.eye[0] - p[0], l.eye[1] - p[1], l.eye[2] - p[2]] }; };
    // What throws a shadow: a joint, a place on it when Ramolith stands still, and how wide it is. And how large each form is.
    const SHADES = [[0, 0, .86, -.4, .36], [1, 0, .86, 0, .38], [1, 0, .86, .3, .36], [3, 0, 1.4, .6, .2], [3, .5, 1.5, .4, .26], [3, -.5, 1.5, .4, .26], [7, .27, .1, .34, .16], [10, -.27, .1, .34, .16], [13, .26, .1, -.43, .16], [16, -.26, .1, -.43, .16]], SIZE = [.5, 1];
    // The climb is seen more from the side, along the edges of the rock.
    const draw = (view: View, w: number, h: number, free = 1) => {
      const m = seen, yaw = view.yaw + .55 * m[10], far = view.far / 10 * m[8] / .72 / Math.max(.75, free), l = lensAt(yaw, Math.max(.02, x.pebbleat_moves_sight(id, yaw, view.pitch, far)), far, [m[5], m[6] + .80 * SIZE[stage] + .02 * m[8], m[7]], w, h, 1 - free), place: Vec3 = [m[0], m[1], m[2]], mine = from(l, place);
      const s = standing(1); s[Stance.yaw] = m[3]; s[Stance.charge] = m[4]; s[Stance.blink] = blink(clock); s.set(m.subarray(32, 68), Stance.rig);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(mine, s, seed, clock, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const world = (p: Program) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, l.lens); gl.uniform3fv(p.u('eye'), l.eye); gl.uniform1f(p.u('now'), clock); gl.uniform4fv(p.u('kin'), kin); gl.bindVertexArray(none); };
      if (m[31]) world(rock);
      for (let i = 0; i < m[31]; i++) { const [a, b, c, since, last] = m.subarray(16 + i * 5); gl.uniform4f(rock.u('stone'), a, b, c, .8); gl.uniform2f(rock.u('hit'), since, last); gl.drawArrays(gl.TRIANGLES, 0, 2304); }
      const fires = m.subarray(68, 212), rubble = m.subarray(212, 356), tall = SIZE[stage];
      if (m[13]) { world(stones); gl.uniform4fv(stones.u('L'), rubble); gl.uniform2f(stones.u('hill'), 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 1728 * m[13]); }
      if (m[14]) { world(rocks); gl.uniform4fv(rocks.u('L'), m.subarray(356, 500)); gl.drawArrays(gl.TRIANGLES, 0, 1728 * m[14]); }
      // The land, dark below him and lit by his fires.
      const shade = new Float32Array(48), glow = new Float32Array(16), joints = form.joints(s, clock)!, sn = Math.sin(m[3]), cs = Math.cos(m[3]);
      SHADES.forEach((of, i) => {
        const [j] = of, [a, b, c, r] = of.slice(1).map(v => v * tall);
        const [qx, qy, qz, qw, tx, ty, tz] = joints.subarray(j * 8), u = qy * c - qz * b + qw * a, v = qz * a - qx * c + qw * b, z = qx * b - qy * a + qw * c;
        const px = a + 2 * (qy * z - qz * v) + tx, py = b + 2 * (qz * u - qx * z) + ty, pz = c + 2 * (qx * v - qy * u) + tz;
        shade.set([m[0] + px * cs + pz * sn, m[2] - px * sn + pz * cs, r * (1 - .4 * Math.min(1, Math.max(0, py - b)))], i * 3);
      });
      let g = 0;
      for (let i = 0; i < m[12] && g < 4; i++) { const [what, strong, , , a, b, c, size] = fires.subarray(i * 12, i * 12 + 8); if (what > 5) continue; glow.set([a, b + .5, c, strong * Math.min(3, .8 + size)], g++ * 4); }
      world(land); gl.uniform3f(land.u('focus'), m[5], m[6], m[7]); gl.uniform2f(land.u('scene'), m[10], m[11]); gl.uniform3fv(land.u('shade'), shade); gl.uniform4fv(land.u('glow'), glow); gl.drawArrays(gl.TRIANGLES, 0, 117600);
      form.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (m[12]) {
        world(cracks); gl.uniform4fv(cracks.u('L'), fires); gl.uniform2f(cracks.u('hill'), 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 576 * m[12]);
        world(lights); gl.uniform4fv(lights.u('L'), fires); gl.drawArrays(gl.TRIANGLES, 0, 4608 * m[12]);
      }
      form.draw(mine, s, seed, clock, true);
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // He blinks now and then.
    const blink = (t: number) => { const k = t % 4.7 - 4.4; return k > 0 ? Math.sin(Math.min(1, k / .3) * Math.PI) ** .5 : 0; };

    // For pictures and tests: how it looks `t` seconds into a move.
    window.shot = (view: Partial<View> & { t?: number }, w, h) => { Inspect.held = true; start(); clock = 0; go(view.t ?? 0); canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(kin);

    const bar = document.getElementById('bar')!, box = (label: string) => { const b = document.createElement('div'); b.className = 'glass tabs'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', label); return b; };
    const button = (to: HTMLElement, text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); to.append(b); return b; };
    const kinds = box('Form'), moves = box('Moves'), pace = box('Pace'); moves.classList.add('long');
    const tell = () => {
      which.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stage)));
      LIST.forEach((m, i) => { all[i].hidden = !open(m, stage); all[i].setAttribute('aria-pressed', String(m === move)); });
      const b = all[LIST.indexOf(move)]; moves.scrollTo({ left: b.offsetLeft - (moves.clientWidth - b.offsetWidth) / 2 });
      history.replaceState(null, '', `${location.pathname}?form=${NAMES[stage]}&move=${move.key}${seed ? `&seed=${seed}` : ''}${location.hash}`);
    };
    const which = NAMES.map((name, i) => button(kinds, name[0].toUpperCase() + name.slice(1), () => { formOf(i).then(f => { form = f; stage = i; kin = f.kin(seed); start(); go(1 / 60); tell(); Inspect.renew?.(); }, e => { console.error(e); Inspect.fail(`${name} could not be drawn: ${(e as Error).message}`); }); }));
    const all = LIST.map(m => button(moves, m.name, () => { move = m; start(); go(1 / 60); tell(); }));
    const calm = button(pace, 'Slow motion', () => { slow = !slow; calm.setAttribute('aria-pressed', String(slow)); }); calm.setAttribute('aria-pressed', 'false');
    bar.prepend(kinds, moves); tell(); Look.one(kinds); Look.one(moves);
    const dock = document.getElementById('dock')!; let last = 0;
    Inspect({
      title: 'Moves', home, near: 3.5, distant: 22,
      draw(view, w, h) { const dt = last ? Math.min(.1, view.time - last) : 0; last = view.time; go(dt * (slow ? .2 : 1)); draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => [['km/h', Math.round(seen[9] * 3.6)]],
    });
    bar.append(pace);
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
