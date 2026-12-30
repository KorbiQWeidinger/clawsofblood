// The title screen and the way into the world. The forest behind it is the real one, at night, with a red heartbeat in it;
// any press starts. What each moment looks like is calculated in title.blood, where the player appears in spawn.blood.
// This file keeps the stages in order, draws the stroke, the vessels and the sparks, and shows the name.
//
// Everything is lit in the colour of the creature that is about to come, and each species comes in its own way: `WAYS`.

/** How a species appears: the shader that draws its particles (play/look.blood), how many there are, and what is heard. */
type Way = { shader: number; count: number; sound: string };
// A new species adds a line here and its shader; `arriving` in title.blood keeps the time.
const WAYS: Record<string, Way> = { hoozap: { shader: 2, count: 1100, sound: 'hoozap.hello' } };
/** Who comes: the species, and the colour of its light, 0 to 1. */
type Comer = { species: string; tint: [number, number, number] };

/** What the thread of the network offers, once its script is on the page. Everything here works without it. */
type Friends = {
  /** The player said yes to being connected, now or on an earlier visit. */
  agreed: boolean; invited: boolean; words: string; total: number;
  join(): unknown; enter(): void; changed(tell: () => void): void;
  /** Where others are, and a place next to the friend whose invite was opened. */
  places(): Promise<{ x: number; z: number }[]>; landing(): Promise<{ x: number; y: number; z: number } | null>;
};
/** What the title needs of the page that flies him. */
type Stage = {
  start(x: number, y: number, z: number, yaw: number): void;
  /** Points the camera while there is nobody to follow. */
  watch(from: Float32Array): void;
  /** How far the camera stands in front of him, 1 to 0, and moves everything on by `dt`; `free` once the player steers. */
  follow(swing: number, dt: number, free: boolean): void;
  /** He is there: the page may show what belongs to flying. */
  arrived(): void;
  pad(): Gamepad | null; aspect(): number;
};

const Title = (() => {
  const PIECES = 6000, BAR = 3.63636, MOMENT = 14, GLADE = [2.6, -.6] as const;
  const $ = (id: string) => document.getElementById(id)!, page = document.documentElement;
  const friends = () => (window as unknown as { Together?: Friends }).Together;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
  type Place = { x: number; y: number; z: number };
  /** What the forest gets, see HEART in biomes/voltwood/shaders.blood. */
  const numbers = new Float32Array(12), heart: Place = { x: GLADE[0], y: 0, z: GLADE[1] }, birth: Place = { x: 0, y: 0, z: 0 };
  // The numbers of title.blood, in its order.
  let m = new Float32Array(MOMENT); let tint: Comer['tint'] = [0, 0, 0], way: Way; const time = () => m[6], night = () => m[7], dyed = () => m[8], stroke = () => m[9], born = () => m[13];
  type Kind = 'grow' | 'title' | 'dive' | 'wait' | 'arrive' | 'play';
  let kind: Kind = 'grow', t = 0, since = 0, pressed = false, stage: Stage, x: PlayModule, show = (_kind: number, _t: number) => 0, move = (_x: number, _y: number, _z: number) => {}, spot: number[] | null = null, waited = 0, sounded = false;
  let draw = (_lens: Float32Array, _high: number, _cam: Place) => {};

  // ---- what is drawn

  type Paint = { p: WebGLProgram; u(n: string): WebGLUniformLocation | null };
  const open = (gl: WebGL2RenderingContext, module: PlayModule, paint: (v: number, f: number) => Paint, room: <A>(bytes: number) => At<A>, on: Stage, who: Comer) => {
    x = module; stage = on; way = WAYS[who.species]; tint = who.tint; page.style.setProperty('--tint', tint.map(v => Math.round(255 * v ** (1 / 2.2))).join(' '));
    const line = paint(0, 1), spark = paint(way.shader, 1), bed = room<Float32Array>(PIECES * 32), momentAt = room<Float32Array>(MOMENT * 4), none = gl.createVertexArray();
    show = (k, at) => { const over = x.play_show(momentAt, MOMENT, k, at, since, stage.aspect(), calm); m = new Float32Array(x.memory.buffer, momentAt, MOMENT).slice(); return over; };
    const ribbons = () => {
      const va = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      return { va, n: 0, fill(n: number) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, bed, n * 8), gl.STATIC_DRAW); this.n = n; } };
    };
    const vessels = ribbons(), bolt = ribbons(); let struck = NaN;
    // The heart moves with the player: from the glade of the title to the ground below where he appears.
    move = (a, b, c) => { heart.x = a; heart.z = c; heart.y = Math.max(-13, x.play_ground(a, b, c)); vessels.fill(x.play_vessels(bed, PIECES * 8, a, heart.y, c, 7)); struck = NaN; };
    move(GLADE[0], 9, GLADE[1]); show(0, 0);
    draw = (lens, high, cam) => {
      const late = born() > -1.2 && born() < 2.6; if (night() <= .002 && !late) return;
      gl.blendEquation(gl.MAX);
      if (night() > .002) {
        const bar = Math.max(-1, Math.floor(time() / BAR)); if (bar !== struck) { struck = bar; bolt.fill(x.play_stroke(bed, PIECES * 8, bar + 1)); }
        gl.useProgram(line.p); gl.uniform1i(line.u('uDepth'), 4); gl.uniformMatrix4fv(line.u('lens'), false, lens);
        gl.uniform4f(line.u('heart'), heart.x - cam.x, heart.y - cam.y, heart.z - cam.z, high); gl.uniform4f(line.u('beats'), time() < 0 ? -1 : time() - bar * BAR, night(), stroke(), 0); gl.uniform3fv(line.u('tint'), tint);
        for (const r of [vessels, bolt]) {
          // On the title the stroke hits the ground; when he comes it hits him.
          if (r === bolt && late) gl.uniform4f(line.u('heart'), birth.x - cam.x, birth.y - cam.y, birth.z - cam.z, high);
          gl.bindVertexArray(r.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.n);
        }
      }
      if (late) {
        gl.useProgram(spark.p); gl.uniform1i(spark.u('uDepth'), 4); gl.uniformMatrix4fv(spark.u('lens'), false, lens); gl.uniform1f(spark.u('born'), born()); gl.uniform3fv(spark.u('tint'), tint);
        gl.uniform4f(spark.u('heart'), birth.x - cam.x, birth.y - cam.y, birth.z - cam.z, high); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, way.count);
      }
      gl.blendEquation(gl.FUNC_ADD); gl.bindVertexArray(null);
    };
  };

  // ---- where he appears

  const choose = async () => {
    const f = friends(), seed = Math.floor(Math.random() * 1e6), within = <A>(p: Promise<A>, none: A) => Promise.race([p.catch(() => none), new Promise<A>(r => setTimeout(() => r(none), 3500))]);
    let friend: Place | null = null, places: { x: number; z: number }[] = [];
    if (f?.agreed) { if (f.invited) friend = await within(f.landing(), null); if (!friend) places = await within(f.places(), []); }
    const n = Math.min(places.length, 200), at = x.blood_alloc(n * 16 + 32, 16) >>> 0;
    if (!at) throw Error('out of memory');
    const out = at as At<Float64Array>, all = (at + 32) as At<Float64Array>;
    new Float64Array(x.memory.buffer, all, n * 2).set(places.slice(0, n).flatMap(p => [p.x, p.z]));
    if (friend) x.play_beside(out, 4, friend.x, friend.y, friend.z, seed); else x.play_spawn(out, 4, all, n * 2, seed);
    const found = [...new Float64Array(x.memory.buffer, out, 4)]; x.blood_free(at as At<unknown>, n * 16 + 32); return found;
  };
  const appear = () => { spot = null; kind = 'wait'; t = waited = 0; sounded = false; choose().catch(e => { console.error(e); return [0, 17, 34, 0]; }).then(s => { spot = s; }); };

  // ---- the page around it

  const veil = $('veil'), halo = $('halo'), foot = $('together'), pane = $('ask') as HTMLDialogElement;
  let veiled = -1, lit = -1;
  const paintPage = () => {
    if (Math.abs(m[11] - veiled) > .003 || m[11] === 0 && veiled !== 0) { veiled = m[11]; veil.style.opacity = String(veiled); veil.hidden = !veiled; }
    if (Math.abs(m[10] - lit) > .01) { lit = m[10]; halo.style.opacity = String(.25 + .75 * lit); }
  };
  const count = () => { const f = friends(); foot.hidden = !f || kind !== 'title' || f.agreed && !f.total; if (f) foot.textContent = f.agreed ? `${f.total.toLocaleString('en')} online` : 'Play together'; (foot as HTMLButtonElement).disabled = !!f?.agreed; };
  const ask = () => { const f = friends(); if (!f) return; $('words').textContent = f.words; pane.showModal(); };
  const press = () => {
    if (pressed || kind !== 'grow' && kind !== 'title' || pane.open) return;
    const f = friends(); if (f?.invited && !f.agreed && !asked) { asked = true; ask(); return; }
    pressed = true; page.classList.add('pressed'); if (kind === 'title') dive();
  };
  let asked = false;
  const dive = () => { since = t; t = 0; kind = 'dive'; count(); window.Sound?.play('forest.thunder', { metres: 60, wait: true }); };
  $('cover').addEventListener('click', press); foot.addEventListener('click', e => { e.stopPropagation(); asked = true; ask(); });
  $('yes').addEventListener('click', () => { friends()?.join(); pane.close(); count(); if (friends()?.invited) press(); });
  $('no').addEventListener('click', () => { pane.close(); if (friends()?.invited) press(); });
  // Before anything else on the page hears of a key.
  addEventListener('keydown', e => {
    if (kind === 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (pane.open || e.code === 'KeyM' || e.key === 'Tab' || e.key === 'Shift') return;
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === foot) return;
    e.stopImmediatePropagation(); if (e.key !== 'Escape' && !e.repeat) { e.preventDefault(); press(); }
  }, true);
  let down = true;
  const pad = () => {
    const g = stage.pad(), now = !!g && [0, 1, 2, 3, 9].some(i => g.buttons[i]?.pressed), first = now && !down; down = now; if (!first) return;
    if (pane.open) (g!.buttons[0].pressed ? (document.activeElement as HTMLElement) : $('no')).click(); else press();
  };

  /** Moves the title on. Returns false once the game has taken over. */
  const step = (dt: number) => {
    if (kind === 'play') return false;
    pad(); t += dt;
    if (kind === 'grow' || kind === 'title') { if (kind === 'grow') t = 0; show(0, t); stage.watch(m); }
    else if (kind === 'dive') { const over = show(1, t); stage.watch(m); if (over) { appear(); page.classList.add('gone'); } }
    else if (kind === 'wait') {
      show(2, 0); m[11] = 1; waited += dt;
      if (spot) {
        // The forest around his place grows behind the veil. A slow device does not wait for the last of it.
        const [a, b, c, yaw] = spot; if (waited < 1e6) { waited = 1e6; t = 0; [birth.x, birth.y, birth.z] = spot; stage.start(a, b, c, yaw); move(a, b, c); }
        stage.follow(m[12], 0, false); if (t > .25 && (!window.voltwood?.growing || t > 9)) { kind = 'arrive'; t = 0; }
      } else stage.watch(m);
    } else {
      const over = show(2, t), there = born() >= 0;
      if (there && !sounded) { sounded = true; window.Sound?.play(way.sound, { wait: true }); friends()?.enter(); }
      stage.follow(m[12], there ? dt : 0, born() > 1.5);
      if (over) { kind = 'play'; m[7] = m[8] = m[11] = m[12] = 0; stage.arrived(); page.classList.remove('cover'); }
    }
    paintPage(); return true;
  };
  return {
    numbers, open, step,
    glow: (lens: Float32Array, high: number, cam: Place) => draw(lens, high, cam),
    /** Sets the forest's numbers for a camera. */
    feel(cam: Place) { numbers.set([heart.x - cam.x, heart.y - cam.y, heart.z - cam.z, night(), Math.max(-1, time()), night(), dyed(), stroke(), ...tint, 0]); },
    /** The forest behind the title has grown. */
    grown() { if (kind !== 'grow') return; kind = 'title'; t = 0; page.classList.add('grown'); friends()?.changed(count); count(); if (pressed) { t = 1.4; dive(); } },
    /** The way into the world once more, from the menu. */
    again() { if (kind !== 'play') return; page.classList.add('cover', 'gone'); appear(); },
    /** Whether he can be seen yet, and whether there is a title at all. */
    get hidden() { return kind !== 'play' && born() < 0; }, get watching() { return kind === 'grow' || kind === 'title' || kind === 'dive' || kind === 'wait' && !(waited >= 1e6); }, get over() { return kind === 'play'; },
    /** For pictures: a moment of a stage, 0 the title, 1 the ride, 2 he comes. */
    pose(k: number, at: number, place?: number[]) { kind = k === 2 ? 'arrive' : k ? 'dive' : 'title'; t = at; since = 5; page.classList.add('grown'); page.classList.toggle('gone', k > 0); if (k === 2 && place) { [birth.x, birth.y, birth.z] = place; move(place[0], place[1], place[2]); } show(k, at); paintPage(); return m; },
    skip() { kind = 'play'; m.fill(0); m[13] = 9; page.classList.remove('cover'); veil.hidden = true; },
  };
})();
