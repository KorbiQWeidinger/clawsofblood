// The page of Scorpyst's moves: pick one, and look at it from all sides, also in slow motion. What happens is calculated in
// show.blood; this file starts the move that is picked and draws what it is given. The address keeps it: ?form=scorpeak&move=wall-dart.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const SCORPION_MOVES: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const x = (await WebAssembly.instantiate(bytesOf(SCORPION_MOVES), {})).instance.exports as unknown as ScorpystMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.scorpyst_moves_shader(id, at, n)), program = (id: number) => programOf(gl, text(id), text(id + 1));
    const gems = program(0), lights = program(2), room = program(4), stones = program(10), cracks = program(12), fires = program(20), rocks = program(6), rock = program(24), none = gl.createVertexArray();
    /** What each attack sounds like, by its number in book.blood. 1 is the moment when a Wall Dart lands. */
    const CRIES: Record<number, string> = { 1: 'scorpyst.land', 83: 'magmole.quake', 131: 'ram.step', 144: 'scorpyst.beam', 145: 'scorpyst.dart', 146: 'scorpyst.burst', 147: 'scorpyst.spike', 148: 'scorpyst.guard' };
    // `id` is the number in show.blood, for attacks the one in the book.
    const LIST = [{ id: 0, key: 'rest', name: 'Rest' }, { id: 1, key: 'walk', name: 'Walk and run' }, { id: 2, key: 'climb', name: 'Walls and ceilings' }, { id: 3, key: 'water', name: 'At the water' }];
    for (let i = 0, id = 0; (id = x.scorpyst_moves_number(i)); i++) LIST.push({ id, key: read((at, n) => x.scorpyst_moves_book(i, 1, at, n)), name: read((at, n) => x.scorpyst_moves_book(i, 0, at, n)) });
    // Where `see` puts what, see SEEN in show.blood.
    const SEEN = 712, MARKS = 32, WALLS = 48, POSE = 72, LISTS = 124, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const q = new URLSearchParams(location.search), seed = Number(/^\d{1,9}$/.exec(q.get('seed') ?? '')?.[0] ?? 0), NAMES = ['scorpyst', 'scorpeak'], FORMS_ = await Promise.all(NAMES.map(n => Form(gl, n))), kin = FORMS_[0].kin(seed);
    let stage = Math.max(0, NAMES.indexOf(q.get('form') ?? location.pathname.split('/').at(-3) ?? '')), form = FORMS_[stage]; form.grow(seed);
    let move = LIST.find(m => m.key === q.get('move')) ?? LIST[1], id = 0n, slow = false, clock = 0, seen = new Float32Array(SEEN);
    const start = () => { if (id) x.scorpyst_moves_end(id); id = x.scorpyst_moves_start(move.id, stage); if (!id) throw Error('no such move'); };
    const go = (dt: number) => {
      for (let left = dt; left > 0; left -= .1) { x.scorpyst_moves_go(id, Math.min(left, .1)); if (!x.scorpyst_moves_see(id, at, SEEN)) throw Error('the move is gone'); }
      seen = new Float32Array(x.memory.buffer, at, SEEN).slice(); clock += dt; if (seen[23] && !Inspect.held) window.Sound?.play(CRIES[seen[23]]);
    };
    start(); go(1 / 60); for (const name of Object.values(CRIES)) window.Sound?.prepare(name);

    const home = { yaw: 1.0, pitch: .16, far: 10, focus: [0, 0, 0] as Vec3 };
    type Frame = [left: Vec3, up: Vec3, ahead: Vec3];
    const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    /** The same camera for one who stands at `p` and has other directions than the world: on a wall its up points away from the wall. */
    const from = (l: Lens, p: Vec3, f: Frame): Lens => {
      const lens = new Float32Array(16), L = l.lens, into = (v: Vec3) => f.map(e => dot(v, e)) as Vec3;
      for (let r = 0; r < 4; r++) { f.forEach((e, c) => { lens[c * 4 + r] = L[r] * e[0] + L[4 + r] * e[1] + L[8 + r] * e[2]; }); lens[12 + r] = L[12 + r] + L[r] * p[0] + L[4 + r] * p[1] + L[8 + r] * p[2]; }
      return { ...l, lens, eye: into([l.eye[0] - p[0], l.eye[1] - p[1], l.eye[2] - p[2]]), right: into(l.right), up: into(l.up), back: into(l.back) };
    };
    // What throws a shadow: a joint, a place on it when it stands still, and how wide it is. For the second form half as much again.
    const SHADES = [[0, 0, .4, .1, .34], [0, 0, .4, -.35, .34], [1, 0, .4, .45, .22], [12, -.7, .3, .45, .32], [16, .52, .35, .55, .14], [4, 0, .9, -.6, .13], ...[0, 1, 2, 3].flatMap(k => [1, -1].map(s => [19 + 4 * k + (s > 0 ? 0 : 2), s * [.33, .53, .53, .41][k], .08, [.44, .1, -.3, -.62][k], .09]))];
    const draw = (view: View, w: number, h: number, free = 1) => {
      const m = seen, far = view.far / 10 * m[15] / .72 / Math.max(.75, free), l = lensAt(view.yaw, Math.max(.02, view.pitch), far, [m[12], m[13] + .35 + .03 * m[15], m[14]], w, h, 1 - free), place: Vec3 = [m[0], m[1], m[2]], v = (i: number) => [m[i], m[i + 1], m[i + 2]] as Vec3, own: Frame = [v(3), v(6), v(9)], mine = from(l, place, own);
      const s = standing(1), way = m.subarray(POSE + 36, POSE + 52); s[Stance.charge] = m[POSE + 23]; s[Stance.blink] = blink(clock); s.set(m.subarray(POSE, POSE + 36), Stance.rig);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(mine, s, seed, clock, false, { way }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const world = (p: Program) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, l.lens); gl.uniform3fv(p.u('eye'), l.eye); gl.uniform1f(p.u('now'), clock); gl.uniform4fv(p.u('kin'), kin); gl.bindVertexArray(none); };
      const lines = (k: number) => m.subarray(LISTS + 144 * k, LISTS + 144 * (k + 1)), many = m.subarray(18, 22), list = (p: Program, k: number, corners: number) => { if (!many[k]) return; world(p); gl.uniform4fv(p.u('L'), lines(k)); gl.uniform2f(p.u('hill'), 0, 0); gl.drawArrays(gl.TRIANGLES, 0, corners * many[k]); };
      if (m[24]) world(rock);
      for (let i = 0; i < m[24]; i++) { const [a, b, c, since, last] = m.subarray(MARKS + i * 5); gl.uniform4f(rock.u('stone'), a, b, c, .8); gl.uniform2f(rock.u('hit'), since, last); gl.drawArrays(gl.TRIANGLES, 0, 2304); }
      list(gems, 1, 1080); list(stones, 3, 1728);
      if (m[26]) { world(rocks); gl.uniform4fv(rocks.u('L'), m.subarray(LISTS + 576, LISTS + 588)); gl.drawArrays(gl.TRIANGLES, 0, 1728); }
      // The rock, dark below it and lit by its attacks.
      const shade = new Float32Array(64), glow = new Float32Array(16), joints = form.joints(s, clock, way)!, big = stage ? 1.5 : 1;
      SHADES.forEach(([j, a_, b_, c_, r], i) => {
        const a = a_ * big, b = b_ * big, c = c_ * big, [qx, qy, qz, qw, tx, ty, tz] = joints.subarray(j * 8), u = qy * c - qz * b + qw * a, o = qz * a - qx * c + qw * b, z = qx * b - qy * a + qw * c;
        const p = [a + 2 * (qy * z - qz * o) + tx, b + 2 * (qz * u - qx * z) + ty, c + 2 * (qx * o - qy * u) + tz]; for (let k = 0; k < 3; k++) shade[i * 4 + k] = place[k] + p[0] * own[0][k] + p[1] * own[1][k] + p[2] * own[2][k]; shade[i * 4 + 3] = r * big;
      });
      let g = 0;
      for (let i = 0; i < m[18] && g < 4; i++) { const [what, strong, , , a, b, c, size] = lines(0).subarray(i * 12, i * 12 + 12), k = Math.round(what); if (k === 43 || k === 44) glow.set([a, b + .3, c, strong * Math.min(2.6, .5 + size * .8)], g++ * 4); }
      for (let i = 0; i < m[20] && g < 4; i++) { const [what, strong, , , a, b, c, size] = lines(2).subarray(i * 12, i * 12 + 8); if (what <= 5) glow.set([a, b + .5, c, strong * Math.min(2, .5 + size)], g++ * 4); }
      world(room); gl.uniform3f(room.u('focus'), m[12], m[13], m[14]); gl.uniform4fv(room.u('blocks'), m.subarray(WALLS, WALLS + 24)); gl.uniform1i(room.u('only'), m[25]); gl.uniform1f(room.u('shore'), m[17]); gl.uniform4fv(room.u('shade'), shade); gl.uniform4fv(room.u('glow'), glow); gl.drawArrays(gl.TRIANGLES, 0, 492);
      form.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      list(cracks, 2, 576); list(fires, 2, 4608); list(lights, 0, 2304);
      gl.blendFunc(gl.ONE, gl.ONE); form.draw(mine, s, seed, clock, true, { way });
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // It blinks now and then.
    const blink = (t: number) => { const k = t % 4.7 - 4.4; return k > 0 ? Math.sin(Math.min(1, k / .3) * Math.PI) ** .5 : 0; };

    // For pictures and tests: how it looks `t` seconds into a move.
    window.shot = (view: Partial<View> & { t?: number }, w, h) => { Inspect.held = true; start(); clock = 0; go(view.t ?? 0); canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(kin);

    const bar = document.getElementById('bar')!, box = (label: string) => { const b = document.createElement('div'); b.className = 'glass tabs'; b.setAttribute('role', 'group'); b.setAttribute('aria-label', label); return b; };
    const button = (to: HTMLElement, text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', act); to.append(b); return b; };
    const moves = box('Moves'), pace = box('Pace'), forms = box('Forms'); moves.classList.add('long');
    const tell = () => {
      LIST.forEach((m, i) => all[i].setAttribute('aria-pressed', String(m === move))); both.forEach((b, i) => b.setAttribute('aria-pressed', String(i === stage)));
      const b = all[LIST.indexOf(move)]; moves.scrollTo({ left: b.offsetLeft - (moves.clientWidth - b.offsetWidth) / 2 });
      document.querySelector('header h1')!.textContent = `Moves of ${['Scorpyst', 'Scorpeak'][stage]}`;
      history.replaceState(null, '', `${location.pathname}?form=${NAMES[stage]}&move=${move.key}${seed ? `&seed=${seed}` : ''}${location.hash}`);
    };
    const all = LIST.map(m => button(moves, m.name, () => { move = m; start(); go(1 / 60); tell(); }));
    const both = ['Scorpyst', 'Scorpeak'].map((n, i) => button(forms, n, () => { stage = i; form = FORMS_[i]; form.grow(seed); start(); go(1 / 60); tell(); }));
    const calm = button(pace, 'Slow motion', () => { slow = !slow; calm.setAttribute('aria-pressed', String(slow)); }); calm.setAttribute('aria-pressed', 'false');
    bar.prepend(forms, moves); tell(); Look.one(forms); Look.one(moves);
    const dock = document.getElementById('dock')!; let last = 0;
    Inspect({
      title: 'Moves', home, near: 3.5, distant: 22,
      draw(view, w, h) { const dt = last ? Math.min(.1, view.time - last) : 0; last = view.time; go(dt * (slow ? .2 : 1)); draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => [['km/h', Math.round(seen[16] * 3.6)]],
    });
    bar.append(pace);
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
