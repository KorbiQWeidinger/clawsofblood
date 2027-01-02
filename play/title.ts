// The home screen and the way into the world. A drop of blood hangs there with your creature in it (drop.ts), beside the name
// of the game, and one chooses to play alone or with others. Then the drop bursts and its blood covers the picture, which hides
// that the world around the new place grows, the blood runs off, and he is born there in his own way (birth.ts). Korbi, 31 December
// 2026: "can we just pop the blood drop and spawn in with animation? No more warp animation".
// What each moment looks like is calculated in title.blood, where the player appears in spawn.blood. This file keeps the
// stages in order and draws the name and the blood.

/** What the thread of the network offers, once its script is on the page. Everything here works without it. */
type Friends = {
  /** The player said yes to being connected, now or on an earlier visit. */
  agreed: boolean; invited: boolean; words: string; total: number;
  /** The private game he is in, '' for the public one; whether it is a friendly one; the one whose link has just been opened; the one in which a fight waits for him, or null; his own one. */
  game: string; friendly: boolean; offered: string; declines(): void; owed: string | null; guest: boolean; own: { link: string; friendly: boolean }; begins: number; nearest: { x: number; z: number } | null; meet(link: string): void; mates(quick?: boolean): Promise<{ x: number; y: number; z: number }[]>;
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
  /** The one who left the team, `t` seconds after he appeared before the blood: how much of him is there, below 0 once he is gone. */
  parting(seed: number, t: number, dt: number, calm: number): number;
  /** He leaves the game for the home screen. */
  leaves(): void;
  /** After the farewell he is whole again and back where the home screen is. */
  home(): void;
  /** A place to be born at, moved to the ground nearby for somebody without wings. */
  land(at: number[]): number[];
  /** A place near a friend, about ten metres away if it is to be `close`, else about fifty. */
  beside(at: { x: number; y: number; z: number }, close: boolean): number[];
};

const Title = (() => {
  const $ = (id: string) => document.getElementById(id)!, page = document.documentElement;
  const friends = () => (window as unknown as { Together?: Friends }).Together;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
  // He has come to rest and the choice may appear, seconds after he set out. How long a slow device rides at most.
  const RESTED = calm ? .6 : 2.7, PATIENCE = 15;
  /** How many beads fly when the drop bursts; a number for each burst, and the colour of its blood: that of the drop, or of whoever comes when there is no drop. */
  const BEADS = 18; let burst = 0, dye: number[] = [0, 0, 0];
  /** Seconds: the world shrinks into the drop before its blood covers it, and how long the lost one takes to appear. How much of the name is seen, and where and in which game one was beaten. */
  const SHRINKS = .75, APPEARS = .6; let named = 1, grave: { x: number; z: number } | undefined, fell = '';
  /** HOME of spawn.blood, should the search fail. */
  const HOME = [-52.08, 13.39, -256.22, 2.45];
  /** `farewell` is after a defeat: on a black page hangs the drop with the lost one in it, until the player lets it fall. */
  type Kind = 'grow' | 'title' | 'ride' | 'farewell' | 'birth' | 'play';
  let kind: Kind = 'grow', t = 0, since = 0, full = 0, stage: Stage, x: PlayModule, who: Comer, placed = -1, frames = 0, opened = -1;
  /** The numbers of `Ride` in title.blood. */
  let ride = new Float32Array(4), again = false, alive = true, next: Promise<unknown> | null = null, born: ReturnType<typeof Births.begin> | null = null;
  /** He was there before, so he is not born. Whether the first forest has grown, and which way in this is. */
  let returns = false, grown = false, quits = false, trip = 0;
  /** Those who have left the team and were not seen leaving yet: who, what stands below him, how many stayed, and whether he can be drawn in full. */
  type Parted = { seed: number; name: string; kind: string; same: number; still: number; there: boolean };
  let parted: Parted[] = [], leaves = 0, part = 0, cuts = false;
  let ask = (_t: number, _open: number) => 0, draw = (_lens: Float32Array) => {}, write = (_w: number, _h: number) => {}, flows = (_dt: number) => {}, swish = () => {};

  // ---- what is drawn

  /** The room around the name in heights of its lower word, how large it is kept, and what drip.blood calls so, and how large the name is in that height. */
  const ROOM = .16, LARGE = 1.6, WELLS = 12, DRIP = 12, SIZE = LETTERS.blood.box[3] - LETTERS.blood.box[1], SPAN: [number, number] = [LETTERS.wide / SIZE, LETTERS.high / SIZE], ROWS = [LETTERS.claws, LETTERS.blood].map(({ box }) => (box[1] + box[3]) / 2 / SIZE) as [number, number];
  /** Seconds the blood has been running. */
  let clock = calm * 20;

  const home = () => kind === 'grow' || kind === 'title';
  const become = (comer: Comer) => { who = comer; page.style.setProperty('--tint', who.tint.map(v => Math.round(255 * v ** (1 / 2.2))).join(' ')); };
  /** The name as the distances to the edge of its letters, with some room around them, and which of its two words is the closer one; where its blood wells up, and a coarse copy to feel it with. */
  const engrave = (gl: WebGL2RenderingContext, from: At<Float32Array>) => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, unit = SIZE * LARGE, pad = Math.round(unit * ROOM), [w, h] = [c.width, c.height] = [Math.round(LETTERS.wide * LARGE) + 2 * pad, Math.round(LETTERS.high * LARGE) + 2 * pad];
    const n = w * h, at = x.blood_alloc(n * 4, 16) as At<Float32Array>, both = new Float32Array(n * 2); if (!at) throw Error('out of memory');
    const [upper, lower] = [LETTERS.claws, LETTERS.blood].map(({ path }) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(LARGE, 0, 0, LARGE, pad, pad); g.fill(new Path2D(path)); const seen = g.getImageData(0, 0, w, h).data, near = new Float32Array(x.memory.buffer, at >>> 0, n); for (let k = 0; k < n; k++) near[k] = seen[k * 4 + 3] / 255;
      x.play_field(at, n, w, h, unit); return new Float32Array(x.memory.buffer, at >>> 0, n).slice();
    });
    for (let k = 0; k < n; k++) { both[k * 2] = Math.max(upper[k], lower[k]); both[k * 2 + 1] = +(lower[k] > upper[k]); } new Float32Array(x.memory.buffer, at >>> 0, n).set(both.filter((_, k) => !(k % 2)));
    const wells = x.play_wells(from, 2 * WELLS, at, n, w, h, pad, unit), field = new Float32Array(x.memory.buffer, at >>> 0, n), STEP = 8, line = Math.ceil(w / STEP), coarse = new Float32Array(line * Math.ceil(h / STEP));
    for (let b = 0; b < h; b += STEP) for (let a = 0; a < w; a += STEP) coarse[b / STEP * line + a / STEP] = field[b * w + a];
    const tex = gl.createTexture()!; gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, both);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0);
    x.blood_free(at as At<unknown>, n * 4); return { tex, wells, margin: pad / unit, feels: ([a, b]: [number, number]) => { const i = Math.round((a * unit + pad) / STEP), j = Math.round((b * unit + pad) / STEP); return i >= 0 && i < line && (coarse[j * line + i] ?? -1) > -.02; } };
  };
  /** Where the name is on the page, and how long its unit is. */
  const lies = () => { const r = logo.getBoundingClientRect(); return { x: r.left, y: r.top, unit: r.width / SPAN[0] }; };
  const open = async (gl: WebGL2RenderingContext, module: PlayModule, paint: Painter, room: <A>(bytes: number) => At<A>, on: Stage, comer: Comer) => {
    x = module; stage = on; become(comer);
    const flood = paint(6, 7), none = gl.createVertexArray(), out = room<Float32Array>(60);
    const from = room<Float32Array>(8 * WELLS), blood = room<Float32Array>(4 * DRIP * WELLS), name = engrave(gl, from), film = Drop.film(...SPAN);
    // The blood of the name gives way to the finger, and a little to a mouse that only passes. A fast stroke throws some of it around, and so does a tap.
    const last = new Map<number, { at: [number, number]; time: number }>(), cover = $('cover'), place = (e: PointerEvent): [number, number] => { const { x, y, unit } = lies(); return [(e.clientX - x) / unit, (e.clientY - y) / unit]; };
    cover.addEventListener('pointerdown', e => { if (!home() || e.button) return; const at = place(e); last.set(e.pointerId, { at, time: e.timeStamp }); if (!name.feels(at)) return; film.tap(at); Drop.spatter(e.clientX, e.clientY, 0, -260); });
    cover.addEventListener('pointermove', e => {
      if (!home()) return; const at = place(e), was = last.get(e.pointerId); last.set(e.pointerId, { at, time: e.timeStamp }); if (!was || e.timeStamp - was.time > 200) return;
      const dt = Math.max(.004, (e.timeStamp - was.time) / 1000), mid: [number, number] = [(at[0] + was.at[0]) / 2, (at[1] + was.at[1]) / 2], { unit } = lies();
      if (film.stroke(was.at, at, dt, e.buttons & 1 ? 1 : .3) && (name.feels(mid) || name.feels(at))) Drop.spatter(e.clientX, e.clientY, (at[0] - was.at[0]) / dt * unit * .3, (at[1] - was.at[1]) / dt * unit * .3);
    });
    for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { last.delete((e as PointerEvent).pointerId); });
    cover.addEventListener('contextmenu', e => e.preventDefault());
    // One press on the controller: three claws sweep over the page and tear what they meet. On an upright page their way is bent, so that it leads through the drop and the name.
    const SWEEP = .5; let far = 9, path: number[] = [], large = 0;
    swish = () => {
      if (far < 1.5) return; const { x, y, unit } = lies(), [a, b, , d] = Drop.box, W = innerWidth, H = innerHeight, mid = y + unit * SPAN[1] / 2; far = 0; large = Math.min(W, H) * .15;
      path = a > x + unit * SPAN[0] ? [-.1 * W, mid - .22 * H, .45 * W, mid + .16 * H, 1.1 * W, b + d * .22] : [1.15 * W, b - d * .08, -.45 * W, (b + d * .2 + mid) / 2, 1.15 * W, mid + unit * .35];
    };
    /** Where claw `i` is, `t` of the way. The same as in the shader of the claws. */
    const tip = (i: number, t: number): [number, number] => {
      const s = t - .045 * Math.abs(i - 1), on = (k: number) => (1 - s) ** 2 * path[k] + 2 * s * (1 - s) * path[k + 2] + s * s * path[k + 4], go = (k: number) => (path[k + 2] - path[k]) * (1 - s) + (path[k + 4] - path[k + 2]) * s, long = Math.hypot(go(0), go(1)) || 1, off = ((i - 1) * .62 + .42) * large;
      return [on(0) - go(1) / long * off, on(1) + go(0) / long * off];
    };
    flows = dt => {
      if (far < 1.5) {
        const was = far, { x, y, unit } = lies(); far += dt / SWEEP;
        for (const i of [0, 1, 2]) if (was < 1.1) {
          const a = tip(i, was), b = tip(i, far), p = (v: [number, number]): [number, number] => [(v[0] - x) / unit, (v[1] - y) / unit];
          film.stroke(p(a), p(b), dt, 1); if (name.feels(p(b)) || name.feels(p([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))) Drop.spatter(b[0], b[1], (b[0] - a[0]) / dt * .2, (b[1] - a[1]) / dt * .2); if (i === 1) Drop.slice(a, b);
        }
      }
      film.step(dt);
    };
    ask = (at, wide) => { const n = x.play_ride(out, 4, at, wide); ride = new Float32Array(x.memory.buffer, out, 4).slice(); if (calm) ride[2] = 0; return n; };
    write = (w, h) => {
      const shown = Drop.out ** 3 * named; if (!shown || kind === 'play') return; const k = w / innerWidth, at = lies();
      x.play_drips(blood, DRIP * WELLS, from, 2 * WELLS, name.wells, clock, 0); const drips = new Float32Array(x.memory.buffer, blood, DRIP * name.wells); let low = 0; for (let i = 6; i < drips.length; i += DRIP) low = Math.max(low, drips[i] + .1);
      film.draw({ ...Drop.kind(w, h), x: at.x * k, y: at.y * k, unit: at.unit * k, span: SPAN, margin: name.margin, shape: name.tex, rows: ROWS, shown, drips, low }); if (far < 1.5) Drop.sweep(w, h, path, far, large);
    };
    draw = lens => {
      if (kind !== 'ride' && kind !== 'farewell') return;
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (ride[1] > 0) {
        gl.useProgram(flood.p); gl.uniform2f(flood.u('size'), gl.drawingBufferWidth, gl.drawingBufferHeight); gl.uniform4f(flood.u('ride'), ride[1], ride[2], burst, ride[3]); gl.uniform3fv(flood.u('tint'), dye); gl.uniform1i(flood.u('uDepth'), 4); gl.uniform1f(flood.u('around'), part > 0 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(null);
    };
  };
  /** Nothing of the forest is drawn while the blood hides all of it, so that the phone has its strength for growing. */
  const forest = (on: boolean) => { const p = window.voltwood?.parts; if (p) for (const k of Object.keys(p) as (keyof typeof p)[]) if (k !== 'bloom') p[k] = on ? 1 : 0; };

  // ---- who has left the team

  const PATIENT = 6, words = $('parted');
  /** Korbi's words, 31 December 2026. */
  const say = (p: Parted) => { words.children[0].textContent = `You lost ${/^[aeiou]/i.test(p.name) ? 'an' : 'a'} ${p.name}`; words.children[1].textContent = `${p.kind} ${p.same} left`; words.children[2].textContent = `A total of ${p.still} left`; };
  /** On the black page the lost one appears in the blood of his drop and stays. */
  const waits = (dt: number) => {
    const p = parted[0]; part = 0; cuts = false; ask(Math.max(0, t - SHRINKS), -1); if (ride[1] < 1) { stage.gone(dt); return; } forest(false); if (!p) { depart(); return; } if (!p.there && t < PATIENT) return;
    if (!leaves) say(p); leaves += dt; part = Math.max(0, stage.parting(p.seed, Math.min(leaves, APPEARS), dt, calm)); words.classList.add('on');
    // Should he never appear, the drop can be cut all the same.
    cuts = part > .99 || leaves > 2;
  };
  /** The player has let the drop fall: the next one who was lost, or the home screen with whoever is theirs now. */
  const depart = () => {
    const p = parted.shift(); if (p) stage.parting(p.seed, 99, 0, calm); part = leaves = 0; cuts = false; words.classList.remove('on'); if (parted.length) return;
    kind = 'title'; t = since = 0; ride = new Float32Array(4); stage.home(); forest(true);
  };
  /** Beaten at `old`: the world shrinks into the drop of the one who is lost, or the blood that covers it already draws back
   *  into it, and from there it goes on at the home screen. */
  const mourn = (old: typeof away, covered: boolean) => { kind = 'farewell'; again = false; grave = old; fell = `${Collection.side} ${friends()?.game ?? ''}`; trip++; t = covered ? SHRINKS + 9 : 0; leaves = 0; placed = opened = -1; spot = null; burst = Math.random(); ride = new Float32Array(4); page.classList.remove('ready'); page.classList.add('cover'); Left.home(); };

  // ---- where he appears

  let spot: number[] | null = null;
  /** The place he comes from, and whether he was beaten there; when he told the others where he goes, whether that is next to a friend, and how often he had to choose again. */
  let away: { x: number; z: number } | undefined, beaten = false, said = 0, visits = false, tries = 0, seeking = false;
  const seed = () => Math.floor(Math.random() * 1e6);
  const choose = async (quick = false) => {
    const f = friends(), within = <A>(p: Promise<A>, none: A) => Promise.race([p.catch(() => none), new Promise<A>(r => setTimeout(() => r(none), 11500))]);
    let friend: { x: number; y: number; z: number } | null = null, places: { x: number; z: number }[] = [];
    if (f?.agreed) { if (f.invited && !beaten) friend = await within(f.landing(), null); 
      // In a private game one begins next to the others. Whoever was beaten comes back there only if it is a friendly one.
      if (!friend && f.game && (f.friendly || !beaten)) { const all = await within(f.mates(quick), []), from = away; friend = all.sort((a, b) => from ? Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z) : 0)[0] ?? null; }
      if (!friend) places = await within(f.places(quick), []); }
    visits = !!friend; if (friend) return stage.beside(friend, !!f?.friendly); places = places.slice(0, 199); if (away) places.push(away); const n = places.length, at = x.blood_alloc(n * 16 + 32, 16) >>> 0;
    if (!at) throw Error('out of memory');
    const out = at as At<Float64Array>, all = (at + 32) as At<Float64Array>;
    new Float64Array(x.memory.buffer, all, n * 2).set(places.flatMap(p => [p.x, p.z]));
    x.play_spawn(out, 4, all, n * 2, away ? 1 : 0, f?.agreed && f.game && !n ? f.begins : seed());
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
  const AWAY = 25, free = () => {
    const f = friends(); if (!f?.agreed || returns) return true; if (seeking) return false;
    // A friend in a friendly game has flown on while the world grew here, so the place is moved after him.
    if (visits) { const n = f.nearest; if (!f.friendly || tries >= 3 || !n || Math.hypot(n.x - spot![0], n.z - spot![2]) < AWAY) return true; }
    else { if (t - said < 1) return false; if (tries >= 3 || !f.contested()) return true; }
    tries++; seeking = true; choose(true).catch(e => { console.error(e); return spot!; }).then(s => { if (!seeking) return; seeking = false; head(s); place(s); }); return false;
  };

  // ---- the page around it

  // Two buttons, and with a press on one of them it begins. "Multiplayer" is the player's yes to being connected, "Campaign" takes
  // an earlier yes back. Whoever was online last time is connected while the forest loads, so the number is known here.
  const box = $('choose'), logo = box.querySelector('.logo') as HTMLElement, heart = box.querySelector('.heart') as HTMLElement, told = $('told'), many = $('many'), [offline, online, open_, shut, joins, back] = ['offline', 'online', 'public', 'private', 'join', 'back'].map(k => $(`go-${k}`) as HTMLButtonElement), glide = Look.glide(box, true);
  const ready = () => kind === 'title' && since >= RESTED;
  /** A fight with others waits for him. */
  const owes = () => { const f = friends(); return !!f?.agreed && f.owed !== null; };
  const tell = () => { const f = friends(); told.textContent = Collection.sealed ? 'This page is older than your progress. Nothing is lost, but nothing new is kept.' : [owes() ? 'Your fight goes on.' : f?.offered && !joins.hidden ? f.offered.startsWith('friendly') ? 'You are invited to a friendly game.' : 'You are invited to a private game.' : '', f && !f.agreed ? `${joins.hidden ? 'Multiplayer: ' : ''}${f.words}` : ''].filter(Boolean).join(' '); many.textContent = f?.agreed && f.total ? `${f.total.toLocaleString('en')} online` : ''; };
  /** The choices that are there: campaign or multiplayer, then which game with others; or the private one whose link was opened or in which he was beaten. */
  const choices = (...all: HTMLButtonElement[]) => { for (const b of [offline, online, open_, shut, joins, back]) b.hidden = !all.includes(b); };
  const at = (e: HTMLButtonElement) => { tell(); e.focus({ preventScroll: true }); glide.to(e, true); };
  const first = (e: HTMLButtonElement) => { choices(offline, online); at(e); };
  const offer = () => { const f = friends(); page.classList.add('ready'); if (owes() || f?.offered || grave && f?.game) { choices(joins, back); at(joins); } else if (grave && f?.agreed) { choices(open_, shut, back); at(open_); } else first(f?.agreed || f?.invited ? online : offline); };
  const go = (together: boolean, game = '') => {
    if (!ready()) return; const f = friends(), owed = together ? f?.owed ?? null : null; if (owed !== null) game = owed; else { f?.declines(); if (together && (Left.fight(1)?.game ?? '') !== game) Left.over(1); }
    kind = 'ride'; t = 0; placed = opened = -1; spot = null; if (!grave) next = null; Left.here(); burst = Math.random(); dye = Drop.blood.clears.map(v => v ** 2.2);
    // Where he was beaten means something only in the same game.
    if (fell !== `${+together} ${game}`) grave = undefined;
    if (together) { f?.meet(game); void f?.join(); } else if (f?.agreed) f.leave();
    page.classList.remove('ready'); (document.activeElement as HTMLElement | null)?.blur();
    // The drop bursts: beads of it fly to all sides.
    if (!calm) { const [a, b, c, d] = Drop.box; for (let i = 0; i < BEADS; i++) { const turn = (i + Math.random()) / BEADS * 2 * Math.PI, fast = c * (2 + 3 * Math.random()); Drop.spatter(a + c / 2 + Math.cos(turn) * c * .3, b + d * .6 + Math.sin(turn) * c * .3, Math.cos(turn) * fast, Math.sin(turn) * fast - c); } }
    arrive(grave, !!grave); grave = undefined;
  };
  online.addEventListener('click', () => { if (!ready()) return; if (friends()?.guest) Account.first(() => go(true)); else { choices(open_, shut, back); at(open_); } });
  open_.addEventListener('click', () => { if (ready()) Account.first(() => go(true)); }); shut.addEventListener('click', () => { if (ready()) Account.first(() => Account.room(() => go(true, friends()!.own.link))); });
  joins.addEventListener('click', () => { const f = friends()!; if (ready()) Account.first(() => go(true, grave && f.game || f.offered || f.own.link)); }); back.addEventListener('click', () => { if (ready()) first(online); }); offline.addEventListener('click', () => go(false)); heart.addEventListener('click', e => { if (!e.detail) Drop.sever(); });
  // Only one window or device plays an account online. The older one comes back to the title and says so.
  if (Left.replaced) { const d = $('else') as HTMLDialogElement; d.querySelector('button')!.addEventListener('click', () => { d.close(); if (ready()) offer(); }); d.showModal(); }
  // Before anything else on the page hears of a key.
  addEventListener('keydown', e => {
    if (kind === 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('dialog[open]') || e.code === 'KeyM' || e.key === 'Tab' || e.key === 'Shift') return;
    // Once the player steers, the keys are theirs.
    if (kind === 'birth' && born && born.phase > 1 && e.key !== 'Escape') return;
    e.stopImmediatePropagation(); if (e.key === 'Escape') { if (ready() && !back.hidden) first(online); return; } e.preventDefault(); if (kind === 'farewell') { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) Drop.sever(); return; } if (!ready() || e.repeat) return;
    const way = Look.WAYS[e.key]; if (way) glide.step(...way); else if (e.key === 'Enter' || e.key === ' ') glide.press();
  }, true);
  const pad = () => {
    const pressed = Look.pad(ready()), over = document.querySelector('dialog[open]'); if (Account.pad(pressed)) return; if (over) { if (pressed.has('do') && over.contains(document.activeElement)) (document.activeElement as HTMLElement).click(); return; }
    if (kind === 'farewell') { if (pressed.has('do') || pressed.has('swish')) Drop.sever(); return; }
    for (const k of pressed) if (!ready()) return; else if (Look.WAYS[k]) glide.step(...Look.WAYS[k]); else if (k === 'do') glide.press(); else if (k === 'back' && !back.hidden) first(online); else if (k === 'swish') swish();
  };

  /** Moves the title on. Returns false once the game has taken over. */
  const step = (dt: number) => {
    // Before anything else in this picture, so that nothing of the game goes on after it.
    if (quits && kind === 'play') { stage.leaves(); mourn(undefined, false); } quits = false;
    Births.step(dt); if (kind === 'play') return false;
    pad(); t += dt; clock += calm ? 0 : dt; if (home() || Drop.out) flows(dt); named = kind === 'farewell' ? 0 : Math.min(1, named + dt * 2);
    if (kind === 'farewell') { waits(dt); return true; }
    if (kind === 'grow') { stage.title(-1, dt, calm); full = Math.max(full, Math.min(.9, window.voltwood?.grown ?? 0)); return true; }
    if (kind === 'title') { const was = ready(); since += dt; full += (1 - full) * Math.min(1, dt * 3); stage.title(since, dt, calm); if (!was && ready()) offer(); return true; }
    if (kind === 'ride') {
      if (opened >= 0) opened += dt;
      const over = ask(t, opened);
      // It turned out on the way that he was beaten while he was away.
      if (parted.length && ride[1] >= 1) { mourn(away, true); return true; }
      if (placed < 0) {
        if (again) stage.gone(dt); else { since += dt; stage.title(since, dt, calm); }
        if (ride[1] >= 1 && spot) { place(spot); forest(placed < 0); }
      } else {
        // The end opens once the forest around the place has grown. A slow device does not wait for the last of it.
        if (opened < 0 && grown && ++frames > 4 && over && (!window.voltwood?.growing || t - placed > PATIENCE) && free()) {
          opened = 0; forest(true); const [a, b, c, yaw] = spot!; if (returns) stage.resume();
          else born = Births.begin({ ...who, seed: seed() % 65536, x: a, y: b, z: c, yaw, at: Births.clock + .6 }); friends()?.enter();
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
    /** The same way, to a new place away from the old one, where `comer` is born once `ready`: after a defeat, or because
     *  he goes on as somebody else. Whoever is about to leave the title only becomes that one. */
    again(comer: Comer, old: { x: number; z: number }, ready: Promise<unknown>, beaten: boolean) {
      become(comer); next = ready; if (kind === 'grow' || kind === 'title' || kind === 'farewell' || this.leaving && !again) return;
        if (beaten && parted.length) { mourn(old, false); return; }
      kind = 'ride'; again = true; alive = !beaten; t = 0; placed = opened = -1; spot = null; burst = Math.random(); dye = who.tint; page.classList.add('cover'); forest(true); arrive(old, beaten);
    },
    /** The page was loaded again while the game ran: straight back into it, without the title. */
    resume() { const f = friends(); f?.changed(tell); if (f?.agreed) void f.join(); kind = 'ride'; again = true; t = 0; placed = opened = -1; spot = null; burst = Math.random(); dye = who.tint; arrive(); },
    /** The world shrinks into the drop of the home screen, where he chooses again. */
    quit() { quits = true; },
    /** He goes on as somebody else, because he has lost on the way. */
    become(comer: Comer, ready: Promise<unknown>) { become(comer); next = ready; },
    /** It turns out that he was beaten while he was away, at this place: the new one appears in the same kind of biome. */
    fell(old: { x: number; z: number }) { away = old; beaten = true; },
    /** Where he was beaten, while he is on his way from there. */
    get grave() { return beaten ? away : undefined; },
    /** Somebody has left the team. His drop hangs there until the player lets it fall. */
    lost(seed: number, name: string, kind: string, same: number, still: number, ready: Promise<unknown>) { const p = { seed, name, kind, same, still, there: false }; parted.push(p); void ready.then(() => { p.there = true; }); },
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
    get home() { return home() || kind === 'farewell'; },
    /** Whether the drop of somebody who was lost hangs there, and what the player does to it: he lets it fall. */
    get departs() { return kind === 'farewell'; }, get cuts() { return cuts; }, depart, get full() { return kind === 'grow' ? full * .8 : 1; },
    /** Lays the drop into the page beside the name. */
    lay() {
      const r = box.getBoundingClientRect(), beside = innerWidth >= innerHeight;
      if (kind === 'farewell') { dye = Drop.blood.clears.map(v => v ** 2.2); Drop.hang(0, 0, innerWidth, words.getBoundingClientRect().top, cuts); }
      else if (beside) Drop.hang(r.right, 0, innerWidth - r.right, innerHeight, ready()); else Drop.hang(0, 0, innerWidth, r.top, ready());
      const [a, b, c, d] = Drop.box; Object.assign(heart.style, { left: `${a}px`, top: `${b}px`, width: `${c}px`, height: `${d}px` }); Drop.chosen = ready() && heart.classList.contains('on');
    },
    /** The forest behind the title has grown. */
    grown() { grown = true; if (kind !== 'grow') return; kind = 'title'; t = since = 0; friends()?.changed(tell); },
    /** How much of him is there, from 0 to 1, and the light he turns into or comes from. */
    get whole() { return kind === 'play' || kind === 'title' ? 1 : kind === 'grow' || kind === 'farewell' ? 0 : placed < 0 ? again && !alive ? 0 : ride[0] : returns ? +(opened >= 0) : born?.whole ?? 0; }, get tint() { return who.tint; },
    /** His birth, while it goes on. */
    get birth() { return born; },
    get hidden() { return this.whole <= 0; }, get over() { return kind === 'play'; },
    /** For pictures: a moment of a stage. 0 is the title, 1 the blood, 2 the birth at a place. */
    pose(k: number, at: number, place: number[]) {
      full = 1; clock = 6 + at; page.classList.remove('ready'); if (!k && at >= RESTED) offer(); page.classList.toggle('cover', k < 2); born = null; placed = k ? 0 : -1;
      if (!k) { kind = at < 0 ? 'grow' : 'title'; since = at; for (let i = Math.min(90, Math.max(1, Math.round(at * 60))); i--;) stage.title(at < 0 ? at : at - i / 60, 1 / 60, calm); return; }
      const over = at - 1.1 /* RIDE in title.blood */; if (k === 1) { kind = 'ride'; dye = who.tint; ask(at, over); if (ride[1] < 1) { placed = -1; since = 5 + at; for (let i = 60; i--;) stage.title(since - i / 60, 1 / 60, calm); return; } } else kind = 'birth';
      stage.start(place[0], place[1], place[2], place[3]);
      const s = k === 1 ? over - .4 : at; born = Births.pose({ ...who, seed: 7, x: place[0], y: place[1], z: place[2], yaw: place[3] }, s);
      for (let i = 30; i--;) stage.born(0, 1, 1 / 60);
      for (let q = 4.9; q < s; q += 1 / 60) stage.born(1, 1, 1 / 60);
      stage.born(0, born.swing, 0);
    },
    skip() { kind = 'play'; grave = undefined; parted = []; part = leaves = 0; words.classList.remove('on'); page.classList.remove('cover'); forest(true); },
  };
})();
