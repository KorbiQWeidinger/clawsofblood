// The drop of blood on the home screen. It grows while the world loads, hangs from a claw in the dark, and the living creature is
// seen inside. Whoever severs it, with a finger, the mouse, a key or a button, lets it fall, and the next drop that swells
// holds another creature of theirs. At the start one falls into it. After a defeat the one who was lost hangs in it, and
// severing it is the farewell (play/title.ts). How blood flows and looks is in engine/drops.

/** What the drop has to know about the game. */
type DropGame = {
  /** The blood of the creature that is worn. */
  blood(): Blood;
  /** How far the world has grown, 0 to 1, and with it the first drop. */
  grown(): number;
  /** Puts on another creature, if there is one. */
  next(): void;
  /** Whether the one that is worn is the one to be seen. */
  there(): boolean;
};

const Drop = (() => {
  const FULL = 1.25, TIP = .30, MID = 1.30, LONG = 2.75, CLAW = 1.05, SEED = .10, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl: WebGL2RenderingContext, x: DropsModule, drops: ReturnType<typeof Drops>, game: DropGame, id = 0n, ready = false;
  type Picture = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number }; const pictures: (Picture | undefined)[] = []; let live = 0;
  let chosen = 0, picked = false, first = true, out = 0, time = 0, flow = 0, torn = 0, murk = 0, waits = 0, full = true, blood: Blood = { clears: [.93, .12, .1], body: [.42, .01, .02], metal: 0 };
  /** The free part of the page, and where the drop hangs in it, in points of the page. */
  let rest = { x: 0, y: 0, unit: 100 }, goes = rest, before = { middle: [0, 0] as [number, number], unit: 100, blood };

  const picture = (i: number, w: number, h: number) => {
    const old = pictures[i]; if (old && old.w === w && old.h === h) return old; if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); }
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return pictures[i] = { t, f, w, h };
  };
  let glows = '', since2 = 1;
  const ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k;
  /** Where the drop is right now, in points of the page: from far around the screen to where it hangs. */
  const place = () => {
    const k = ease(out), far = Math.hypot(innerWidth, innerHeight) * 1.5, unit = Math.exp(mix(Math.log(far), Math.log(rest.unit), k)), m = ease(Math.min(1, out * 1.15));
    const a = mix(innerWidth / 2, rest.x, m), b = mix(innerHeight / 2, rest.y + MID * rest.unit, m); return { x: a, y: b - MID * unit, unit };
  };
  /** What of the picture is seen through its middle. Outside it is the square around him, in the world all of it. */
  const lens = () => { const k = ease(out), near = Math.min(innerWidth, innerHeight) / 2.15; return { middle: [innerWidth / 2, innerHeight / 2] as [number, number], unit: Math.exp(mix(Math.log(place().unit), Math.log(near), k)) }; };
  const units = (a: number, b: number): [number, number] => { const p = place(); return [(a - p.x) / p.unit, (b - p.y) / p.unit]; };

  // ---- the finger

  /** The way of the finger: whether it came from outside, and where it is. */
  let open = false, meant = false, way: { id: number; holds: boolean; at: [number, number]; from: [number, number]; since: number } | null = null;
  let slash: [number, number] = [0, 0], slant = 0, since = 0;
  const sever = (at = -1, u = 4.5, v = 2) => { if (!ready || !open || out < .9 || murk > .3) return; const y = at < 0 ? x.drops_neck(id) : at; if (x.drops_cut(id, at, u, v)) { meant = true; slash = [y, Math.max(-.8, Math.min(.8, v / (Math.abs(u) + .5) * Math.sign(u)))]; since = time; } };
  /** Something sharp goes from one place to another. From the outside through its middle, that is a cut at the height where it goes through. */
  const through = ([a, b]: [number, number], [c, d]: [number, number]) => { if (a * c >= 0 && Math.abs(c) >= .02) return; const y = b + (d - b) * (a / ((a - c) || 1)), u = c - a, v = d - b, fast = 5.5 / (Math.hypot(u, v) || 1); if (y > 0 && y < drops.end) sever(y, u * fast, v * fast); };
  const down = (e: PointerEvent) => {
    if (e.button || !ready || !open || out < .9 || way || (e.target as Element).closest('button:not(.heart),dialog')) return; const at = units(e.clientX, e.clientY), holds = drops.touches(...at);
    way = { id: e.pointerId, holds, at, from: at, since: performance.now() }; if (holds) { meant = true; x.drops_hold(id, 1, at[0], at[1]); }
  };
  const move = (e: PointerEvent) => {
    if (!way || e.pointerId !== way.id) return; if (!e.buttons) return up(e); const at = units(e.clientX, e.clientY);
    if (way.holds) x.drops_hold(id, 2, at[0] - way.from[0], at[1]);
    else through(way.at, at);
    way.at = at;
  };
  const up = (e: PointerEvent) => {
    if (!way || e.pointerId !== way.id) return; const w = way; way = null; if (!w.holds) return; x.drops_hold(id, 0, 0, 0);
    // A short press is a cut as well.
    if (e.type === 'pointerup' && performance.now() - w.since < 260 && Math.hypot(w.at[0] - w.from[0], w.at[1] - w.from[1]) < .15) sever();
  };

  return {
    async open(of: WebGL2RenderingContext, module: DropsModule, g: DropGame, page: HTMLElement) {
      gl = of; x = module; game = g; drops = Drops(gl, x); id = x.drops_open(TIP, SEED); if (!id) throw Error('no room for a drop'); drops.see(id); ready = true; document.documentElement.classList.add('bled');
      page.addEventListener('pointerdown', down); page.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel'] as const) addEventListener(k, up);
    },
    /** Hangs it into this part of the page. `cuts` is whether it can be severed now. */
    hang(left: number, top: number, wide: number, high: number, cuts: boolean) {
      open = cuts; const unit = Math.max(40, Math.min(wide * .46, high / (CLAW + LONG))); goes = { x: left + wide / 2, y: top + (high - (CLAW + LONG) * unit) / 2 + CLAW * unit, unit };
    },
    /** Where it is on the page: left, top, width and height. */
    get box() { const { x, y, unit } = goes; return [x - .9 * unit, y, 1.8 * unit, 2.6 * unit]; },
    /** Blood of the same kind that lies in a shape, see `film` in drops.ts, and a few beads of it, thrown from a place of the page. */
    film: (wide: number, high: number) => drops.film(wide, high),
    spatter(a: number, b: number, u: number, v: number) { const at = units(a, b), k = place().unit; x.drops_spatter(id, at[0], at[1], u / k, v / k); },
    /** A drop that shows how much there is of something, see `vessel` in drops.ts. */
    vessel: (full: number) => drops.vessel(full),
    /** The dark behind the menu, in this blood, see `dark` in drops.ts. */
    dark: (w: number, h: number, left: number, top: number, shown: number) => { if (ready) drops.dark(w, h, flow, blood, left, top, shown); },
    /** The blood of the creature one is. */
    get blood() { return blood; },
    /** Something sharp that goes from one place of the page to another. */
    slice: (a: [number, number], b: [number, number]) => through(units(...a), units(...b)),
    /** Three claws on their way, see `sweep` in drops.ts, in points of the page. */
    sweep(w: number, h: number, path: number[], far: number, large: number) { const k = w / innerWidth; drops.sweep(w, h, path.map(v => v * k), far, large * k, blood); },
    /** What a film needs to be drawn as this blood, with the same world behind it. */
    kind(w: number, h: number) { const k = w / innerWidth, s = lens(); return { w, h, time: flow, murk, live: pictures[live]!.t, blood, middle: [s.middle[0] * k, s.middle[1] * k] as [number, number], seen: s.unit * k }; },
    /** Whether it is selected, as a button is. */
    set chosen(on: boolean) { picked = on; },
    /** Lets time pass; `shown` is whether the home screen or the menu is there. In the menu it is `plain`: whoever is in it is seen at once. */
    step(dt: number, shown: boolean, plain = false) {
      if (!ready) return; if (plain) first = false; const was = out, moves = was > 0 && !calm; out = calm || first ? +shown : Math.max(0, Math.min(1, out + (shown ? dt / .75 : -dt / .5))); time += dt; if (!calm) flow += dt; const by = moves ? Math.min(1, dt * 9) : 1; rest = { x: mix(rest.x, goes.x, by), y: mix(rest.y, goes.y, by), unit: mix(rest.unit, goes.unit, by) }; chosen += (+picked - chosen) * Math.min(1, dt * 9); // The menu and what stands on the page have the blood of whoever he is now, also far from the title.
      if (!out && (since2 += dt) > .4) { since2 = 0; blood = game.blood(); } const glow = blood.clears.map(v => Math.round(v * 255)).join(' '); if (glow !== glows) document.documentElement.style.setProperty('--blood', glows = glow);
      if (!out) { if (way) { way = null; x.drops_hold(id, 0, 0, 0); } if (was) for (const p of pictures.splice(0)) if (p) { gl.deleteTexture(p.t); gl.deleteFramebuffer(p.f); } return; }
      if (!was) { murk = plain ? 0 : 1; full = plain; waits = 0; } const to = game.blood(), k = was ? Math.min(1, dt * 7) : 1, near = (a: Rgb, b: Rgb) => a.map((v, i) => mix(v, b[i], k)) as Rgb; blood = { clears: near(blood.clears, to.clears), body: near(blood.body, to.body), metal: mix(blood.metal, to.metal, k) };
      // What is new is murky until somebody is there to be seen. Whoever can't be loaded is not waited for for ever.
      first = false; const grows = game.grown(); if (!full) { waits += dt; full = grows >= 1 && (waits > .45 && game.there() || waits > 9); if (grows < 1) waits = 0; } murk = full ? Math.max(0, murk - dt / .6) : 1;
      const t = x.drops_step(id, dt, mix(SEED, FULL, grows), 1);
      if (t !== torn) {
        torn = t; way = null;
        // What is left of a drop that was cut in its middle can fall a little later. That is no second cut, and the same one comes back.
        if (murk > .3) { drops.see(id); return; } live = 1 - live; before = { ...lens(), blood }; if (meant && shown) game.next(); meant = false; waits = 0; murk = 1; full = false;
      }
      drops.see(id);
      // The slant comes with the blade and is gone soon after both ends have sprung back, or when the blood has held.
      if (!murk && time - since > 1) slash = [slash[0], 0];
      slant = murk ? slant * Math.exp(-dt * 7) : mix(slant, slash[1], Math.min(1, dt * 30)); if (murk && slant * slant < 1e-4) slash = [slash[0], 0];
    },
    sever,
    /** How far one is out of the world, 0 to 1. */
    get out() { return ease(out); },
    /** Where the forest puts its finished picture, or null when it goes straight to the screen. */
    into(w: number, h: number) { return ready && out > 0 ? picture(live, w, h).f : null; },
    draw(w: number, h: number) {
      if (!ready || out <= 0) return;
      const k = w / innerWidth, p = place(), seen = lens(), scale = (m: [number, number]): [number, number] => [m[0] * k, m[1] * k], old = pictures[1 - live] ?? pictures[live]!;
      drops.draw({ w, h, time: flow, x: p.x * k, y: p.y * k, unit: p.unit * k, murk, chosen, slash: [slash[0], slant], out: ease(Math.min(1, out * 1.3)), live: pictures[live]!.t, blood, old: old.t, oldBlood: before.blood, middle: scale(seen.middle), seen: seen.unit * k, oldMiddle: scale(before.middle), oldUnit: before.unit * k });
    },
  };
})();
