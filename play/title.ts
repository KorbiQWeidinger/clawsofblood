// The home screen and the journey into the world. A drop of blood hangs there with your creature in it (drop.ts), beside the name
// of the game, and one chooses to play offline or online. Then one falls into the drop, he turns into light, one rides through a
// tunnel of lightning, which also hides that the forest around the new place grows, and he is born there (birth.ts).
// What each moment looks like is calculated in title.blood, where the player appears in spawn.blood. This file keeps the
// stages in order and draws the name and the tunnel.

/** What the thread of the network offers, once its script is on the page. Everything here works without it. */
type Friends = {
  /** The player said yes to being connected, now or on an earlier visit. */
  agreed: boolean; invited: boolean; words: string; total: number;
  join(): unknown; leave(): void; enter(): void; head(at: { x: number; y: number; z: number }): void; contested(): boolean; changed(tell: () => void): void;
  /** Where others are, and a place next to the friend whose invite was opened. */
  places(quick?: boolean): Promise<{ x: number; z: number }[]>; landing(): Promise<{ x: number; y: number; z: number } | null>;
};
/** What the title needs of the page that flies him. */
type Stage = {
  start(x: number, y: number, z: number, yaw: number): void;
  /** He on the title, `t` seconds after he set out. */
  title(t: number, dt: number, calm: number): void;
  /** He is being born: how far the camera stands in front of him, 1 to 0. Phase 0 he hangs there, 1 he flies off, 2 the player steers. */
  born(phase: number, swing: number, dt: number): void;
  /** He is gone after a defeat, and the world goes on around the place. */
  gone(dt: number): void;
  /** He is there: the page may show what belongs to flying. */
  arrived(): void;
  /** Where he goes on: in a fight he had left, or where he was when the page was loaded again. Null when he is born anew. */
  back(): Promise<number[] | null>;
  /** Puts him back there, or lets the time since then pass. When he was beaten or his fight is over he is born somewhere else after all. */
  resume(): 'on' | 'lost' | 'over';
  /** He is there but not to be seen yet, while the forest grows. */
  wait(dt: number): void;
  /** The one who left the team, `t` seconds after he appeared in the tunnel: how much of him is there, below 0 once he is gone. */
  parting(seed: number, t: number, dt: number, calm: number): number;
  /** A place to be born at, moved to the ground nearby for somebody without wings. */
  land(at: number[]): number[];
  aspect(): number;
  /** What the one who is worn is called, and his look. */
  called(): { name: string; look: string; rarity: string };
  /** His handle in play/root.blood. */
  readonly flight: bigint;
};

const Title = (() => {
  const $ = (id: string) => document.getElementById(id)!, page = document.documentElement;
  const friends = () => (window as unknown as { Together?: Friends }).Together;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
  // He has come to rest and the choice may appear, seconds after he set out. How long a slow device rides at most.
  const RESTED = calm ? .6 : 2.7, PATIENCE = 15;
  /** HOME of spawn.blood, should the search fail. */
  const HOME = [-52.08, 13.39, -256.22, 2.45];
  type Kind = 'grow' | 'title' | 'ride' | 'birth' | 'play';
  let kind: Kind = 'grow', t = 0, since = 0, full = 0, stage: Stage, x: PlayModule, who: Comer, placed = -1, frames = 0, opened = -1;
  /** The numbers of `Ride` in title.blood. */
  let ride = new Float32Array(5), again = false, alive = true, next: Promise<unknown> | null = null, born: ReturnType<typeof Births.begin> | null = null;
  /** He was there before, so he is not born. Whether the first forest has grown, and which journey this is. */
  let returns = false, grown = false, trip = 0;
  /** Those who have left the team and were not seen leaving yet: who, what stands below him, how many stayed, and whether he can be drawn in full. */
  let parted: { seed: number; look: string; rarity: string; still: number; there: boolean }[] = [], leaves = 0, part = 0;
  let ask = (_t: number, _open: number) => 0, draw = (_lens: Float32Array) => {}, write = (_w: number, _h: number) => {};

  // ---- what is drawn

  /** The room around the letters in their own heights, how large they are kept, and what drip.blood calls so. */
  const ROOM = .16, LARGE = 1.6, WELLS = 12, DRIP = 12, BONE = [.84, .79, .71];
  /** Seconds the blood has been running. */
  let clock = calm * 20, ink = [.7, .05, .05];

  const become = (comer: Comer) => { who = comer; page.style.setProperty('--tint', who.tint.map(v => Math.round(255 * v ** (1 / 2.2))).join(' ')); };
  /** A part of the name as the distances to the edge of its letters, with some room around them, and the places its blood wells up at. */
  const word = (gl: WebGL2RenderingContext, room: <A>(bytes: number) => At<A>, { box: [l, t, r, b], path }: { box: number[]; path: string }, bleeds: boolean) => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, high = Math.round((b - t) * LARGE), pad = Math.round(high * ROOM), wide = Math.round((r - l) * LARGE);
    c.width = wide + 2 * pad; c.height = high + 2 * pad; g.setTransform(LARGE, 0, 0, LARGE, pad - l * LARGE, pad - t * LARGE); g.fill(new Path2D(path));
    const n = c.width * c.height, seen = g.getImageData(0, 0, c.width, c.height).data, at = x.blood_alloc(n * 4, 16) as At<Float32Array>, from = room<Float32Array>(8 * WELLS); if (!at) throw Error('out of memory');
    const near = new Float32Array(x.memory.buffer, at >>> 0, n); for (let k = 0; k < n; k++) near[k] = seen[k * 4 + 3] / 255;
    x.play_field(at, n, c.width, c.height, high); const wells = bleeds ? x.play_wells(from, 2 * WELLS, at, n, c.width, c.height, pad) : 0;
    const tex = gl.createTexture()!; gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, c.width, c.height, 0, gl.RED, gl.FLOAT, new Float32Array(x.memory.buffer, at >>> 0, n));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0);
    x.blood_free(at as At<unknown>, n * 4); return { tex, from, wells, wide: wide / high, box: [l, t, r, b] };
  };
  const open = async (gl: WebGL2RenderingContext, module: PlayModule, paint: Painter, room: <A>(bytes: number) => At<A>, on: Stage, comer: Comer) => {
    x = module; stage = on; become(comer);
    const letters = paint(4, 5), tunnel = paint(6, 7), none = gl.createVertexArray(), out = room<Float32Array>(60);
    const words = [word(gl, room, LETTERS.claws, false), word(gl, room, LETTERS.blood, true)], blood = room<Float32Array>(4 * DRIP * WELLS);
    ask = (at, wide) => { const n = x.play_ride(out, 5, at, wide); ride = new Float32Array(x.memory.buffer, out, 5).slice(); if (calm) { ride[2] *= .1; ride[3] = 0; } return n; };
    write = (w, h) => {
      const shown = Drop.out ** 3; if (!shown) return; const k = w / innerWidth, at = logo.getBoundingClientRect(), one = at.width / LETTERS.wide;
      gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(letters.p); gl.uniform1i(letters.u('letters'), 0); gl.activeTexture(gl.TEXTURE0);
      for (const p of words) {
        const [l, t, r, b] = p.box, wet = p.wells > 0, half = [(r - l) / 2 * one, (b - t) / 2 * one], mid = [at.left + (l + r) / 2 * one, at.top + (t + b) / 2 * one];
        x.play_drips(blood, DRIP * WELLS, p.from, 2 * WELLS, p.wells, clock, 0); const drips = new Float32Array(x.memory.buffer, blood, DRIP * p.wells); let low = 1.1; for (let i = 6; i < drips.length; i += DRIP) low = Math.max(low, drips[i] + .1);
        gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.uniform4f(letters.u('word'), mid[0] * k / w * 2 - 1, 1 - mid[1] * k / h * 2, half[0] * k / w * 2, half[1] * k / h * 2); gl.uniform1f(letters.u('wide'), p.wide); gl.uniform1f(letters.u('low'), low);
        gl.uniform3fv(letters.u('ink'), wet ? ink : BONE); gl.uniform1f(letters.u('wet_'), +wet); gl.uniform1f(letters.u('shown'), shown); gl.uniform1f(letters.u('clock'), clock); gl.uniform1f(letters.u('room'), ROOM); gl.uniform1i(letters.u('count'), p.wells); if (wet) gl.uniform4fv(letters.u('drips'), drips);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
    };
    draw = lens => {
      if (kind !== 'ride') return;
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (ride[1] > 0) {
        gl.useProgram(tunnel.p); gl.uniform2f(tunnel.u('size'), gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform4f(tunnel.u('ride'), ride[1], ride[2], ride[3], ride[4]); gl.uniform3fv(tunnel.u('tint'), who.tint); gl.uniform1i(tunnel.u('uDepth'), 4); gl.uniform1f(tunnel.u('around'), part > 0 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(null);
    };
  };
  /** Nothing of the forest is drawn while the tunnel hides all of it, so that the phone has its strength for growing. */
  const forest = (on: boolean) => { const p = window.voltwood?.parts; if (p) for (const k of Object.keys(p) as (keyof typeof p)[]) if (k !== 'bloom') p[k] = on ? 1 : 0; };

  // ---- who has left the team

  const PATIENT = 6, words = $('parted');
  /** In the closed tunnel the player sees whom the defeat has cost him, one after the other if there are several. */
  const parting = (dt: number) => {
    const p = parted[0]; part = 0; if (!p || ride[1] < 1 || opened >= 0 || !p.there && t < PATIENT) return;
    forest(false); if (!leaves) { words.children[1].firstChild!.textContent = p.look; words.children[1].lastElementChild!.textContent = p.rarity; words.children[2].textContent = p.still ? `${p.still} still with you` : 'That was your last one'; }
    leaves += dt; part = stage.parting(p.seed, leaves, dt, calm); if (part < 0) { part = leaves = 0; parted.shift(); }
    words.classList.toggle('on', part > 0 && leaves < 3.3);
  };

  // ---- where he appears

  let spot: number[] | null = null;
  /** The place he comes from, and whether he was beaten there; when he told the others where he goes, whether that is next to a friend, and how often he had to choose again. */
  let away: { x: number; z: number } | undefined, beaten = false, said = 0, visits = false, tries = 0, seeking = false;
  const seed = () => Math.floor(Math.random() * 1e6);
  const choose = async (quick = false) => {
    const f = friends(), within = <A>(p: Promise<A>, none: A) => Promise.race([p.catch(() => none), new Promise<A>(r => setTimeout(() => r(none), 11500))]);
    let friend: { x: number; y: number; z: number } | null = null, places: { x: number; z: number }[] = [];
    if (f?.agreed) { if (f.invited && !beaten) friend = await within(f.landing(), null); if (!friend) places = await within(f.places(quick), []); }
    places = places.slice(0, 199); visits = !!friend; if (away) places.push(away); const n = places.length, at = x.blood_alloc(n * 16 + 32, 16) >>> 0;
    if (!at) throw Error('out of memory');
    const out = at as At<Float64Array>, all = (at + 32) as At<Float64Array>;
    new Float64Array(x.memory.buffer, all, n * 2).set(places.flatMap(p => [p.x, p.z]));
    if (friend) x.play_beside(out, 4, friend.x, friend.y, friend.z, seed()); else x.play_spawn(out, 4, all, n * 2, away ? 1 : 0, seed());
    const found = stage.land([...new Float64Array(x.memory.buffer, out, 4)]); x.blood_free(at as At<unknown>, n * 16 + 32); return found;
  };

  /** Finds the place, and waits until whoever is born there has grown. */
  const arrive = (from?: typeof away, lost = false) => {
    away = from; beaten = lost; tries = 0; seeking = returns = false; const mine = ++trip;
    void (async () => { const s = await stage.back(); if (mine === trip) returns = !!s; return s ?? await choose(); })().then(async s => { await next; return s; }).catch(e => { console.error(e); if (mine === trip) returns = false; return HOME; }).then(s => { if (mine === trip) head(s); });
  };
  const head = (s: number[]) => { spot = s; said = t; const f = friends(); if (f?.agreed) f.head({ x: s[0], y: s[1], z: s[2] }); };
  const place = (s: number[]) => {
    placed = t; frames = 0; stage.start(s[0], s[1], s[2], s[3]); if (!returns) return; const how = stage.resume(); if (how === 'on') return;
    placed = -1; spot = null; if (how === 'lost') arrive({ x: s[0], z: s[2] }, true); else arrive();
  };
  /** Two who set out at the same moment do not know of each other yet when they choose. So everyone tells where he goes, waits
   *  for a second whether somebody else is going there, and then one of the two chooses again. */
  const free = () => {
    const f = friends(); if (!f?.agreed || visits || returns) return true; if (seeking || t - said < 1) return false; if (tries >= 3 || !f.contested()) return true;
    tries++; seeking = true; choose(true).catch(e => { console.error(e); return spot!; }).then(s => { if (!seeking) return; seeking = false; head(s); place(s); }); return false;
  };

  // ---- the page around it

  // Two buttons, and with a press on one of them it begins. "Online" is the player's yes to being connected, "Offline" takes
  // an earlier yes back. Whoever was online last time is connected while the forest loads, so the number is known here.
  const box = $('choose'), logo = box.querySelector('.logo') as HTMLElement, heart = box.querySelector('.heart') as HTMLElement, whose = box.querySelector('.whose')!, told = $('told'), online = $('go-online') as HTMLButtonElement, offline = $('go-offline') as HTMLButtonElement, glide = Look.glide(box, true);
  const ready = () => kind === 'title' && since >= RESTED;
  const tell = () => { const f = friends(); told.textContent = Collection.sealed ? 'This page is older than your progress. Nothing is lost, but nothing new is kept.' : !f ? '' : !f.agreed ? `Online: ${f.words}` : f.total ? `${f.total.toLocaleString('en')} online` : ''; };
  const offer = () => { const f = friends(), e = f?.agreed || f?.invited ? online : offline; page.classList.add('ready'); tell(); e.focus({ preventScroll: true }); glide.to(e, true); };
  const go = (together: boolean) => {
    if (!ready()) return;
    kind = 'ride'; t = 0; placed = opened = -1; spot = next = null; Left.here();
    const f = friends(); if (together) void f?.join(); else if (f?.agreed) f.leave();
    page.classList.remove('ready'); (document.activeElement as HTMLElement | null)?.blur();
    arrive();
  };
  online.addEventListener('click', () => { if (ready()) Account.first(() => go(true)); }); offline.addEventListener('click', () => go(false)); heart.addEventListener('click', e => { if (!e.detail) Drop.sever(); });
  // Only one window or device plays an account online. The older one comes back to the title and says so.
  if (Left.replaced) { const d = $('else') as HTMLDialogElement; d.querySelector('button')!.addEventListener('click', () => { d.close(); if (ready()) offer(); }); d.showModal(); }
  // Before anything else on the page hears of a key.
  addEventListener('keydown', e => {
    if (kind === 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || e.code === 'KeyM' || e.key === 'Tab' || e.key === 'Shift') return;
    // Once the player steers, the keys are theirs.
    if (kind === 'birth' && born && born.phase > 1 && e.key !== 'Escape') return;
    e.stopImmediatePropagation(); if (e.key === 'Escape') return; e.preventDefault(); if (!ready() || e.repeat) return;
    const way = Look.WAYS[e.key]; if (way) glide.step(...way); else if (e.key === 'Enter' || e.key === ' ') glide.press();
  }, true);
  const pad = () => {
    const pressed = Look.pad(ready()), over = document.querySelector('dialog[open]'); if (Account.pad(pressed)) return; if (over) { if (pressed.has('do') && over.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); return; }
    for (const k of pressed) if (!ready()) return; else if (Look.WAYS[k]) glide.step(...Look.WAYS[k]); else if (k === 'do') glide.press();
  };

  /** Moves the title on. Returns false once the game has taken over. */
  const step = (dt: number) => {
    Births.step(dt); if (kind === 'play') return false;
    pad(); t += dt; clock += calm ? 0 : dt;
    if (kind === 'grow') { stage.title(-1, dt, calm); full = Math.max(full, Math.min(.9, window.voltwood?.grown ?? 0)); return true; }
    if (kind === 'title') { const was = ready(); since += dt; full += (1 - full) * Math.min(1, dt * 3); stage.title(since, dt, calm); if (!was && ready()) offer(); return true; }
    if (kind === 'ride') {
      if (opened >= 0) opened += dt;
      const over = ask(t, opened); parting(dt);
      if (placed < 0) {
        if (again) stage.gone(dt); else { since += dt; stage.title(since, dt, calm); }
        if (ride[1] >= 1 && spot) { place(spot); forest(placed < 0 && !parted.length); }
      } else {
        // The end opens once the forest around the place has grown. A slow device does not wait for the last of it.
        if (opened < 0 && !parted.length && grown && ++frames > 4 && over && (!window.voltwood?.growing || t - placed > PATIENCE) && free()) {
          opened = 0; forest(true); const [a, b, c, yaw] = spot!; if (returns) stage.resume();
          else born = Births.begin({ ...who, seed: seed() % 65536, x: a, y: b, z: c, yaw, at: Births.clock + .4 }); friends()?.enter();
        }
        if (over === 2) { kind = 'birth'; page.classList.remove('cover'); }
      }
    }
    if (placed >= 0) {
      if (!returns) stage.born(born?.phase ?? 0, born?.swing ?? 1, dt); else if (opened < 0) stage.wait(dt); else stage.born(2, 0, dt);
      if (returns ? kind === 'birth' : born && born.phase > 2) { kind = 'play'; born = null; stage.arrived(); }
    }
    return true;
  };
  return {
    open, step,
    /** The same journey, to a new place away from the old one, where `comer` is born once `ready`: after a defeat, or because
     *  he goes on as somebody else. Whoever is about to leave the title only becomes that one. */
    again(comer: Comer, old: { x: number; z: number }, ready: Promise<unknown>, beaten: boolean) {
      become(comer); next = ready; if (kind === 'grow' || kind === 'title' || this.leaving && !again) return;
      kind = 'ride'; again = true; alive = !beaten; t = 0; placed = opened = -1; spot = null; page.classList.add('cover'); forest(true); arrive(old, beaten);
    },
    /** The page was loaded again while the game ran: straight back into it, without the title. */
    resume() { const f = friends(); f?.changed(tell); if (f?.agreed) void f.join(); kind = 'ride'; again = true; t = 0; placed = opened = -1; spot = null; arrive(); },
    /** He goes on as somebody else, because he has lost on the way. */
    become(comer: Comer, ready: Promise<unknown>) { become(comer); next = ready; },
    /** It turns out that he was beaten while he was away, at this place: the new one appears in the same kind of biome. */
    fell(old: { x: number; z: number }) { away = old; beaten = true; },
    /** Where he was beaten, while he is on his way from there. */
    get grave() { return beaten ? away : undefined; },
    /** Somebody has left the team. He is seen leaving on the next journey. */
    lost(seed: number, look: string, rarity: string, still: number, ready: Promise<unknown>) { const p = { seed, look, rarity, still, there: false }; parted.push(p); void ready.then(() => { p.there = true; }); },
    /** How much of the one who is just leaving is there, 0 when nobody is, and who it is. */
    get part() { return part; }, get parting() { return parted[0]?.seed ?? 0; },
    /** Whether he was on his way from one place in the game to another, or is there. */
    get begun() { return kind !== 'grow' && kind !== 'title'; }, get returns() { return returns; },
    /** On the way, and not seen any more or soon not: the new look is put on at the new place. */
    get leaving() { return kind === 'ride' && placed < 0; },
    glow(lens: Float32Array) { draw(lens); },
    /** Writes the name of the game over the finished picture. */
    write(w: number, h: number) { write(w, h); },
    /** Whether the home screen is there, and how far its world has grown. */
    get home() { return kind === 'grow' || kind === 'title'; }, get full() { return kind === 'grow' ? full * .8 : 1; },
    /** Lays the drop into the page beside the name, and the name of who is in it below that. */
    lay() {
      const r = box.getBoundingClientRect(), beside = r.right < innerWidth * .7; if (beside) Drop.hang(r.right, 0, innerWidth - r.right, innerHeight, ready()); else Drop.hang(0, 0, innerWidth, r.top, ready());
      const [a, b, c, d] = Drop.box; Object.assign(heart.style, { left: `${a}px`, top: `${b}px`, width: `${c}px`, height: `${d}px` }); Drop.chosen = ready() && heart.classList.contains('on');
      const { name, look, rarity } = stage.called(); [name, look, rarity].forEach((t, i) => { const e = whose.children[i]; if (e.textContent !== t) e.textContent = t; }); (whose as HTMLElement).style.opacity = page.classList.contains('ready') ? String(Drop.clear) : '';
    },
    /** The forest behind the title has grown. */
    grown() { grown = true; if (kind !== 'grow') return; kind = 'title'; t = since = 0; friends()?.changed(tell); },
    /** How much of him is there, from 0 to 1, and the light he turns into or comes from. */
    get whole() { return kind === 'play' || kind === 'title' ? 1 : kind === 'grow' ? 0 : placed < 0 ? again && !alive ? 0 : ride[0] : returns ? +(opened >= 0) : born?.whole ?? 0; }, get tint() { return who.tint; },
    /** His birth, while it goes on. */
    get birth() { return born; },
    get hidden() { return this.whole <= 0; }, get over() { return kind === 'play'; },
    /** For pictures: a moment of a stage. 0 is the title, 1 the ride, 2 the birth at a place. */
    pose(k: number, at: number, place: number[]) {
      full = 1; clock = 6 + at; page.classList.remove('ready'); if (!k && at >= RESTED) offer(); page.classList.toggle('cover', k < 2); born = null; placed = k ? 0 : -1;
      if (!k) { kind = at < 0 ? 'grow' : 'title'; since = at; for (let i = Math.min(90, Math.max(1, Math.round(at * 60))); i--;) stage.title(at < 0 ? at : at - i / 60, 1 / 60, calm); return; }
      const over = at - 3.4; if (k === 1) { kind = 'ride'; ask(at, over); if (ride[1] < 1) { placed = -1; since = 5 + at; for (let i = 60; i--;) stage.title(since - i / 60, 1 / 60, calm); return; } } else kind = 'birth';
      stage.start(place[0], place[1], place[2], place[3]);
      const s = k === 1 ? over - .4 : at; born = Births.pose({ ...who, seed: 7, x: place[0], y: place[1], z: place[2], yaw: place[3] }, s);
      for (let i = 30; i--;) stage.born(0, 1, 1 / 60);
      for (let q = 4.9; q < s; q += 1 / 60) stage.born(1, 1, 1 / 60);
      stage.born(0, born.swing, 0);
    },
    skip() { kind = 'play'; parted = []; part = leaves = 0; words.classList.remove('on'); page.classList.remove('cover'); forest(true); },
  };
})();
