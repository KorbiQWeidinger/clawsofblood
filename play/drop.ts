// The drop of blood at the heart of the menu. When the menu opens, one leaves the world through the skin of a drop, which then
// hangs from a claw in the dark with the living game inside. Whoever severs it, with a finger, the mouse, a key or a button,
// lets it fall, and the next drop that swells holds another creature of theirs. How blood flows and looks is in engine/drops.

/** What the drop has to know about the game. */
type DropGame = {
  /** The blood of the creature that is worn. */
  blood(): Blood;
  /** Whether he may be changed now, which is not so in a fight. Then the blood holds, whatever one does to it. */
  free(): boolean;
  /** Puts on another creature, if there is one. */
  next(): void;
  /** Whether the one that is worn is the one to be seen. */
  there(): boolean;
};

const Drop = (() => {
  const FULL = 1.25, TIP = .30, MID = 1.30, LONG = 2.75, CLAW = 1.05, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gl: WebGL2RenderingContext, x: DropsModule, drops: ReturnType<typeof Drops>, game: DropGame, id = 0n, ready = false;
  type Picture = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number }; const pictures: (Picture | undefined)[] = []; let live = 0;
  let chosen = 0, picked = false, out = 0, time = 0, torn = 0, murk = 0, waits = 0, full = true, blood: Blood = { clears: [.93, .12, .1], body: [.42, .01, .02], metal: 0 };
  /** The free part of the page, and where the drop hangs in it, in points of the page. */
  let rest = { x: 0, y: 0, unit: 100 }, goes = rest, shade = 0, dark = 0, before = { middle: [0, 0] as [number, number], unit: 100, blood };

  const picture = (i: number, w: number, h: number) => {
    const old = pictures[i]; if (old && old.w === w && old.h === h) return old; if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); }
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return pictures[i] = { t, f, w, h };
  };
  const ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k;
  /** Where the drop is right now, in points of the page: from far around the screen to where it hangs. */
  const place = () => {
    const k = ease(out), far = Math.hypot(innerWidth, innerHeight) * 1.5, unit = Math.exp(mix(Math.log(far), Math.log(rest.unit), k)), m = ease(Math.min(1, out * 1.15));
    const a = mix(innerWidth / 2, rest.x, m), b = mix(innerHeight / 2, rest.y + MID * rest.unit, m); return { x: a, y: b - MID * unit, unit, middle: [a, b] as [number, number] };
  };
  const units = (a: number, b: number): [number, number] => { const p = place(); return [(a - p.x) / p.unit, (b - p.y) / p.unit]; };

  // ---- the finger

  /** The way of the finger: whether it came from outside, and where it is. */
  let open = false, way: { id: number; holds: boolean; at: [number, number]; from: [number, number]; since: number } | null = null;
  let tugs = 0, slash: [number, number] = [0, 0], slant = 0, since = 0;
  const sever = (at = -1, u = 4.5, v = 2) => { if (!ready || out < .9 || murk > .3) return; if (game.free()) { const y = at < 0 ? x.drops_neck(id) : at; if (x.drops_cut(id, at, u, v)) { slash = [y, Math.max(-.8, Math.min(.8, v / (Math.abs(u) + .5) * Math.sign(u)))]; since = time; } } else { x.drops_hold(id, 1, 0, 1.3); x.drops_hold(id, 2, .5, 1.3); tugs = .16; } };
  const down = (e: PointerEvent) => {
    if (!ready || !open || out < .9 || way || (e.target as Element).closest('button:not(.heart),a,input,textarea,.pane')) return; const at = units(e.clientX, e.clientY), holds = drops.touches(...at);
    way = { id: e.pointerId, holds, at, from: at, since: performance.now() }; if (holds) x.drops_hold(id, 1, at[0], at[1]);
  };
  const move = (e: PointerEvent) => {
    if (!way || e.pointerId !== way.id) return; const at = units(e.clientX, e.clientY), [a, b] = way.at;
    if (way.holds) game.free() ? x.drops_hold(id, 2, at[0] - way.from[0], at[1]) : x.drops_hold(id, 2, Math.max(-.5, Math.min(.5, at[0] - way.from[0])), Math.min(at[1], way.from[1] + .1));
    // From the outside through its middle: that is a cut, at the height where it goes through.
    else if (a * at[0] < 0 || Math.abs(at[0]) < .02) { const y = b + (at[1] - b) * (a / ((a - at[0]) || 1)); const u = at[0] - a, v = at[1] - b, fast = 5.5 / (Math.hypot(u, v) || 1); if (y > 0 && y < drops.end) sever(y, u * fast, v * fast); }
    way.at = at;
  };
  const up = (e: PointerEvent) => {
    if (!way || e.pointerId !== way.id) return; const w = way; way = null; if (!w.holds) return; x.drops_hold(id, 0, 0, 0);
    // A short press is a cut as well.
    if (e.type === 'pointerup' && performance.now() - w.since < 260 && Math.hypot(w.at[0] - w.from[0], w.at[1] - w.from[1]) < .15) sever();
  };

  return {
    async open(of: WebGL2RenderingContext, module: DropsModule, g: DropGame, page: HTMLElement) {
      gl = of; x = module; game = g; drops = Drops(gl, x); id = x.drops_open(TIP, FULL); if (!id) throw Error('no room for a drop'); drops.see(id); ready = true;
      page.addEventListener('pointerdown', down); page.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel'] as const) addEventListener(k, up);
    },
    /** Hangs it into the free part of the page. Without room for it, it fades into the dark behind the page. `cuts` is whether it can be severed there. */
    hang(left: number, top: number, wide: number, high: number, cuts: boolean) {
      open = cuts; dark = high < 200 ? 1 : 0; if (dark) return;
      const unit = Math.max(40, Math.min(wide * .43, high / (CLAW + LONG))); goes = { x: left + wide / 2, y: top + (high - (CLAW + LONG) * unit) / 2 + CLAW * unit, unit };
    },
    /** Where it is on the page: left, top, width and height. */
    get box() { const { x, y, unit } = goes; return [x - .9 * unit, y, 1.8 * unit, 2.6 * unit]; },
    /** How clearly the creature is seen, 0 to 1. */
    get clear() { return 1 - murk; },
    /** Whether it is selected, as a button is. */
    set chosen(on: boolean) { picked = on; },
    /** The part of the picture the creature has to itself, for `Camera.front`. */
    get free() { const u = rest.unit; return { x: rest.x / innerWidth * 2 - 1, y: 1 - (rest.y + (MID + .08) * u) / innerHeight * 2, wide: 1.8 * u / innerWidth * 2, high: 1.75 * u / innerHeight * 2 }; },
    /** Lets time pass; `shown` is whether the menu is open. */
    step(dt: number, shown: boolean) {
      if (!ready) return; const was = out, moves = was > 0 && !calm; out = calm ? +shown : Math.max(0, Math.min(1, out + (shown ? dt / .75 : -dt / .5))); time += dt; const by = moves ? Math.min(1, dt * 9) : 1; rest = { x: mix(rest.x, goes.x, by), y: mix(rest.y, goes.y, by), unit: mix(rest.unit, goes.unit, by) }; shade = mix(shade, dark, by); chosen += (+picked - chosen) * Math.min(1, dt * 9); if (!out) { if (way) { way = null; x.drops_hold(id, 0, 0, 0); } if (was) for (const p of pictures.splice(0)) if (p) { gl.deleteTexture(p.t); gl.deleteFramebuffer(p.f); } return; }
      if (!was) murk = 0; const to = game.blood(), k = was ? Math.min(1, dt * 7) : 1, near = (a: Rgb, b: Rgb) => a.map((v, i) => mix(v, b[i], k)) as Rgb; blood = { clears: near(blood.clears, to.clears), body: near(blood.body, to.body), metal: mix(blood.metal, to.metal, k) };
      // What is new is murky until somebody is there to be seen. Whoever can't be loaded is not waited for for ever.
      if (tugs > 0 && (tugs -= dt) <= 0 && !way) x.drops_hold(id, 0, 0, 0); if (!full) { waits += dt; full = waits > .45 && game.there() || waits > 9; } murk = full ? Math.max(0, murk - dt / .6) : 1;
      const t = x.drops_step(id, dt, FULL, 1);
      if (t !== torn) {
        const p = place(); torn = t; way = null;
        // What is left of a drop that was cut in its middle falls a little later, and that is no second cut.
        if (murk > .3) { drops.see(id); return; } live = 1 - live; before = { middle: p.middle, unit: p.unit, blood }; if (game.free()) game.next(); waits = 0; murk = 1; full = false;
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
      const k = w / innerWidth, p = place(), scale = (m: [number, number]): [number, number] => [m[0] * k, m[1] * k], old = pictures[1 - live] ?? pictures[live]!;
      drops.draw({ w, h, time, x: p.x * k, y: p.y * k, unit: p.unit * k, murk, chosen, shade, slash: [slash[0], slant], out: ease(Math.min(1, out * 1.3)), live: pictures[live]!.t, blood, old: old.t, oldBlood: before.blood, middle: scale(p.middle), oldMiddle: scale(before.middle), oldUnit: before.unit * k });
    },
  };
})();
