// The page of Magmole's moves: pick one, and look at it from all sides, also in slow motion. What happens is calculated in
// show.blood; this file starts the move that is picked and draws what it is given. The address keeps it: ?move=burrow.

/** The module of the moves, in base64, put into the page by bundle.blood. */
declare const MOLE_MOVES: string;

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const x = (await WebAssembly.instantiate(bytesOf(MOLE_MOVES), {})).instance.exports as unknown as MagmoleMovesModule; x.__wasm_call_ctors?.();
    const read = reader(x as unknown as BloodModule), text = (id: number) => read((at, n) => x.magmole_moves_shader(id, at, n)), program = (id: number) => programOf(gl, text(id), text(id + 1));
    const stones = program(0), cracks = program(2), lights = program(10), land = program(12), rock = program(14), none = gl.createVertexArray();
    /** What each attack sounds like, by its number in book.blood. */
    const CRIES: Record<number, string> = { 34: 'snake.wave', 35: 'snake.eruption', 80: 'magmole.toss', 81: 'magmole.burrow', 82: 'magmole.shell', 83: 'magmole.quake' };
    // `id` is the number in show.blood, for attacks the one in the book.
    const LIST = [{ id: 0, key: 'rest', name: 'Rest' }, { id: 1, key: 'walk', name: 'Walk and run' }, { id: 2, key: 'hill', name: 'Over a hill' }, { id: 3, key: 'water', name: 'At the water' }];
    for (let i = 0, id = 0; (id = x.magmole_moves_number(i)); i++) LIST.push({ id, key: read((at, n) => x.magmole_moves_book(i, 1, at, n)), name: read((at, n) => x.magmole_moves_book(i, 0, at, n)) });
    const SEEN = 356, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
    const q = new URLSearchParams(location.search), seed = Number(/^\d{1,9}$/.exec(q.get('seed') ?? '')?.[0] ?? 0), form = await Form(gl, 'magmole'), kin = form.kin(seed); form.grow(seed);
    let move = LIST.find(m => m.key === q.get('move')) ?? LIST[1], id = 0n, slow = false, clock = 0, seen = new Float32Array(SEEN);
    const start = () => { if (id) x.magmole_moves_end(id); id = x.magmole_moves_start(move.id); if (!id) throw Error('no such move'); };
    const go = (dt: number) => {
      for (let left = dt; left > 0; left -= .1) { x.magmole_moves_go(id, Math.min(left, .1)); if (!x.magmole_moves_see(id, at, SEEN)) throw Error('the move is gone'); }
      seen = new Float32Array(x.memory.buffer, at, SEEN).slice(); clock += dt; if (seen[15] && !Inspect.held) window.Sound?.play(CRIES[seen[15]]);
    };
    start(); go(1 / 60); for (const name of Object.values(CRIES)) window.Sound?.prepare(name);

    const home = { yaw: 1.0, pitch: .16, far: 10, focus: [0, 0, 0] as Vec3 };
    /** The same camera for one who stands elsewhere. */
    const from = (l: Lens, p: Vec3): Lens => { const lens = l.lens.slice(); for (let r = 0; r < 4; r++) lens[12 + r] += lens[r] * p[0] + lens[4 + r] * p[1] + lens[8 + r] * p[2]; return { ...l, lens, eye: [l.eye[0] - p[0], l.eye[1] - p[1], l.eye[2] - p[2]] }; };
    // What throws a shadow: a joint, a place on it when he stands still, and how wide it is.
    const SHADES = [[0, 0, .45, -.55, .5], [1, 0, .5, 0, .58], [2, 0, .4, .7, .30], [4, 0, .35, -1.15, .22], [7, .56, .05, .5, .24], [10, -.56, .05, .5, .24], [13, .39, .05, -.5, .2], [16, -.39, .05, -.5, .2]];
    const draw = (view: View, w: number, h: number, free = 1) => {
      const m = seen, far = view.far / 10 * m[8] / .72 / Math.max(.75, free), l = lensAt(view.yaw, Math.max(.02, view.pitch), far, [m[5], m[6] + .35 + .03 * m[8], m[7]], w, h, 1 - free), place: Vec3 = [m[0], m[1], m[2]], mine = from(l, place);
      const s = standing(1); s[Stance.yaw] = m[3]; s[Stance.charge] = m[4]; s[Stance.blink] = blink(clock); s.set(m.subarray(32, 68), Stance.rig);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(mine, s, seed, clock, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      const world = (p: Program) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, l.lens); gl.uniform3fv(p.u('eye'), l.eye); gl.uniform1f(p.u('now'), clock); gl.uniform4fv(p.u('kin'), kin); gl.bindVertexArray(none); };
      if (m[31]) world(rock);
      for (let i = 0; i < m[31]; i++) { const [a, b, c, since, last] = m.subarray(16 + i * 5); gl.uniform4f(rock.u('stone'), a, b, c, .8); gl.uniform2f(rock.u('hit'), since, last); gl.drawArrays(gl.TRIANGLES, 0, 2304); }
      const fires = m.subarray(68, 212), rubble = m.subarray(212, 356);
      if (m[13]) { world(stones); gl.uniform4fv(stones.u('L'), rubble); gl.uniform2f(stones.u('hill'), m[10], 0); gl.drawArrays(gl.TRIANGLES, 0, 1728 * m[13]); }
      // The land, dark below him and lit by his fires.
      const shade = new Float32Array(48), glow = new Float32Array(16), joints = form.joints(s, clock)!, sn = Math.sin(m[3]), cs = Math.cos(m[3]);
      SHADES.forEach(([j, a, b, c, r], i) => {
        const [qx, qy, qz, qw, tx, ty, tz] = joints.subarray(j * 8), u = qy * c - qz * b + qw * a, v = qz * a - qx * c + qw * b, z = qx * b - qy * a + qw * c;
        const px = a + 2 * (qy * z - qz * v) + tx, py = b + 2 * (qz * u - qx * z) + ty, pz = c + 2 * (qx * v - qy * u) + tz;
        shade.set([m[0] + px * cs + pz * sn, m[2] - px * sn + pz * cs, py > -.1 && py < 1.4 ? r * (1 - .5 * Math.max(0, py - b)) : 0], i * 3);
      });
      let g = 0;
      for (let i = 0; i < m[12] && g < 4; i++) { const [what, strong, , , a, b, c, size] = fires.subarray(i * 12, i * 12 + 8); if (what > 5) continue; glow.set([a, b + .5, c, strong * Math.min(3, .8 + size)], g++ * 4); }
      world(land); gl.uniform3f(land.u('focus'), m[5], m[6], m[7]); gl.uniform2f(land.u('scene'), m[10], m[11]); gl.uniform3fv(land.u('shade'), shade); gl.uniform4fv(land.u('glow'), glow); gl.drawArrays(gl.TRIANGLES, 0, 86400);
      form.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (m[12]) {
        world(cracks); gl.uniform4fv(cracks.u('L'), fires); gl.uniform2f(cracks.u('hill'), m[10], 0); gl.drawArrays(gl.TRIANGLES, 0, 576 * m[12]);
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
    const moves = box('Moves'), pace = box('Pace'); moves.classList.add('long');
    const tell = () => {
      LIST.forEach((m, i) => all[i].setAttribute('aria-pressed', String(m === move)));
      const b = all[LIST.indexOf(move)]; moves.scrollTo({ left: b.offsetLeft - (moves.clientWidth - b.offsetWidth) / 2 });
      history.replaceState(null, '', `${location.pathname}?move=${move.key}${seed ? `&seed=${seed}` : ''}${location.hash}`);
    };
    const all = LIST.map(m => button(moves, m.name, () => { move = m; start(); go(1 / 60); tell(); }));
    const calm = button(pace, 'Slow motion', () => { slow = !slow; calm.setAttribute('aria-pressed', String(slow)); }); calm.setAttribute('aria-pressed', 'false');
    bar.prepend(moves); tell(); Look.one(moves);
    const dock = document.getElementById('dock')!; let last = 0;
    Inspect({
      title: 'Moves', home, near: 3.5, distant: 22,
      draw(view, w, h) { const dt = last ? Math.min(.1, view.time - last) : 0; last = view.time; go(dt * (slow ? .2 : 1)); draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => [['km/h', Math.round(seen[9] * 3.6)]],
    });
    bar.append(pace);
  } catch (e) { console.error(e); Inspect.fail(`The moves could not be drawn: ${(e as Error).message}`); }
})();
