// What your creature has left, as drops of blood at the top right: level, stamina, health, always in this order and place. A
// drop is as full as there is left, and what is lost drips out of it; the number inside is what is left. For the level it is the
// level, and its drop fills on the way to the next one. In the menu the same drops show how much there can be. A drop appears
// once something calls `Rings.set` for it, so nothing is shown before it exists. How it moves and looks is in engine/drops.
type Ring = 'level' | 'stamina' | 'health';
type RingValue = {
  /** How full the drop is, 0 to 1. */
  part: number;
  /** The number inside, if it is not what is left. */
  shown?: number;
  /** So many of so many: the drop shows the first, the menu both. */
  of?: [now: number, most: number];
  /** Used up: it has to fill before it can be used again. */
  worn?: boolean;
};
/** Seconds since somebody was hit, and how many times as much as an even hit it took; and seconds since an attack at him hit nobody. */
type Hit = { since: number; met: number; slipped: number };
/** One of the six values a point can go into. Only health and stamina run low, so only they have a drop. */
type Value = { name: string; on: Power; ring?: Ring; value: number; end: number };

const Rings = (() => {
  const NAMES: Record<Ring, string> = { level: 'Level', stamina: 'Stamina', health: 'Health' }, now: Partial<Record<Ring, RingValue>> = {}, last: Record<string, string> = {}, calm: Partial<Record<Ring, number>> = {};
  const at = (k: Ring) => document.getElementById(k)!, percent = (v: RingValue) => Math.round(Math.min(1, Math.max(0, v.part)) * 100);
  // ---- the drops

  type Kind = Blood | (() => Blood);
  type Pool = { e: HTMLElement; blood: Kind; inside: boolean; chosen: number; part: number; shown: number; alarm: number; worn: number; anew: boolean; angry: () => boolean; drop?: ReturnType<typeof Drop.vessel> };
  const GOLD: Blood = { clears: [1, .72, .20], body: [.62, .33, .05], metal: 1 }, GREEN: Blood = { clears: [.25, .95, .45], body: [.02, .34, .12], metal: 0 }, RED: Blood = { clears: [.95, .14, .12], body: [.46, .010, .018], metal: 0 };
  const pools = new Map<HTMLElement, Pool>(), BLOODS: Record<Ring, Blood> = { level: GOLD, stamina: GREEN, health: RED }; let time = 0, yaw = 0, turn = 0, veil = 0;
  /** How full the drop at the place of `e` is. With `anew` it is that at once, and nothing drips. */
  const fill = (e: HTMLElement, blood: Kind, part: number, anew = false) => { let p = pools.get(e); if (!p) pools.set(e, p = { e, blood, inside: false, chosen: 0, part, shown: 0, alarm: 0, worn: 0, anew, angry: () => e.classList.contains('strikes') || e.classList.contains('denied') }); p.part = part; p.anew ||= anew || !p.shown; };
  /** Lets time pass. `to` is where the camera looks: when it turns, the blood swings. */
  const step = (dt: number, to: number) => {
    if (!dt) return; time += dt; const by = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) / dt, push = Math.max(-25, Math.min(25, (by - turn) * 9)); yaw = to; turn += (by - turn) * Math.min(1, dt * 10); const covered = document.documentElement.classList.contains('cover'), open = Menu.isOpen; veil = covered ? 0 : Math.max(0, Math.min(1, veil + (open ? dt : -dt) / .4));
    for (const p of pools.values()) {
      if (p.inside && !open && !p.shown && p.drop) { p.drop.close(); p.drop = undefined; }
      if (!p.e.isConnected) { p.drop?.close(); pools.delete(p.e); continue; }
      p.inside = !!p.e.closest('#menu'); const on = !covered && p.inside === open && !p.e.closest('[hidden]') && (!p.e.classList.contains('foe') || p.e.classList.contains('on')), near = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k);
      p.shown = covered ? 0 : Math.max(0, Math.min(1, p.shown + (on ? dt : -dt) / .3)); p.alarm = near(p.alarm, +p.angry(), 14); p.worn = near(p.worn, +p.e.classList.contains('worn'), 6); p.chosen = near(p.chosen, +(p.inside && !!p.e.closest('.vial.on')), 16); if (!p.shown) continue; if (p.anew) { p.drop?.close(); p.drop = undefined; p.anew = false; } (p.drop ??= Drop.vessel(p.part)).step(dt, p.part, push);
    }
  };
  /** Draws them over the game, those of the menu on the dark behind it and only as far as its page goes. */
  const draw = (w: number, h: number) => {
    const k = w / innerWidth; if (veil) Drop.dark(w, h, ...Menu.edge, veil * veil * (3 - 2 * veil)); const view = veil ? document.getElementById('page')!.getBoundingClientRect() : null;
    for (const p of pools.values()) if (p.drop && p.shown) {
      const r = p.e.getBoundingClientRect(), unit = r.width / 2 * k; if (!unit || p.inside && view && (r.top < view.top - 2 || r.bottom > view.bottom + 2)) continue;
      p.drop.draw({ w, h, time, x: (r.left + r.width / 2) * k, y: r.top * k + 1.8 * unit, unit, blood: typeof p.blood === 'function' ? p.blood() : p.blood, shown: p.shown, alarm: p.alarm, worn: p.worn, chosen: p.chosen });
    }
  };

  // ---- the numbers

  /** The drop in the menu goes on with the game. */
  const tell = (k: Ring) => { const v = now[k]!, e = vials.get(NAMES[k]); if (!e?.isConnected) return; hold(e, NAMES[k], v, BLOODS[k]); };
  /** In the menu the number is how much there can be, and the blood how much of it is left. */
  const hold = (e: HTMLElement, name: string, v: RingValue, blood: Kind) => {
    const ring = e.firstElementChild as HTMLElement, n = String(v.shown ?? Math.round(v.of?.[1] ?? 0)); fill(ring, blood, v.part);
    if (ring.lastElementChild!.textContent !== n) ring.lastElementChild!.textContent = n; const says = `${e instanceof HTMLButtonElement ? 'Raise ' : ''}${name} ${v.shown ?? v.of?.map(Math.round).join(' of ')}`; if (e.getAttribute('aria-label') !== says) e.setAttribute('aria-label', says); e.dataset.name = name;
  };
  /** Called in every picture; the page is only touched when a number changes. */
  const set = (k: Ring, v: RingValue) => {
    const before = now[k]?.shown; now[k] = v; tell(k); fill(at(k), BLOODS[k], v.part, before !== v.shown); const p = percent(v), n = v.shown ?? (v.of ? Math.round(v.of[0]) : p), key = `${p} ${n} ${v.worn}`; if (last[k] === key) return; last[k] = key;
    const e = at(k); e.hidden = false; e.classList.toggle('worn', !!v.worn); e.lastElementChild!.textContent = String(n);
    e.setAttribute('aria-label', `${NAMES[k]} ${n}`);
  };
  /** Something was asked for that there is too little left for: the drop shakes and is red for a moment. */
  const deny = (k: Ring) => { const e = at(k); e.classList.remove('denied'); void e.offsetWidth; e.classList.add('denied'); clearTimeout(calm[k]); calm[k] = window.setTimeout(() => e.classList.remove('denied'), 600); };
  /**
   * The drops for the menu: the level, then each of `values`. While there are `points` to spend, every value that can still
   * grow is a button that puts one into it. They are the same ones each time, so their blood goes on when a page is built again.
   */
  const vials = new Map<string, HTMLElement>(), LIGHT: Partial<Record<Power, Blood>> = { 3: { clears: [.62, 1, .78], body: [.13, .46, .29], metal: 0 }, 2: { clears: [1, .58, .50], body: [.56, .14, .11], metal: 0 } }, own = () => Drop.blood;
  const all = (values: Value[], points: number, spend: (on: Power) => void) => {
    const box = document.createElement('div'); box.className = 'vials';
    const vial = (name: string, mark: string, more: boolean, go: () => void) => {
      let e = vials.get(name); if (!e || (e instanceof HTMLButtonElement) !== more) { e = more ? Look.button('', '', go) : document.createElement('div'); e.innerHTML = '<div class="ring"><i></i><b></b></div><span></span>'; const old = vials.get(name)?.firstElementChild; if (old) e.replaceChild(old, e.firstChild!); vials.set(name, e); }
      e.classList.add('vial'); e.classList.toggle('more', more); e.firstElementChild!.firstElementChild!.className = more ? 'plus' : mark; e.lastElementChild!.textContent = name; box.append(e); return e;
    };
    hold(vial('Level', 'step', false, () => {}), 'Level', now.level ?? { part: 0, shown: 1 }, GOLD);
    if (points) vials.get('Level')!.lastElementChild!.textContent = points > 1 ? `${points} points` : '1 point';
    for (const { name, on, ring, value, end } of values) {
      const more = points > 0 && value < end, e = vial(name, ring === 'stamina' || on === 3 ? 'flash' : ring === 'health' || on === 2 ? 'cross' : on === 5 ? 'claw' : 'wing', more, () => spend(on));
      hold(e, name, ring && now[ring] ? now[ring]! : { part: value / end, of: [value, value] }, ring ? BLOODS[ring] : LIGHT[on] ?? own); 
    }
    return box;
  };
  /**
   * How a hit met the element of whoever it hit, see `Fighter.met` in play/fight.blood: for a moment `1.25×` or `0.8×` stands in
   * place of the level, green when that is good for the player and red when it is bad. After an even hit there is nothing.
   * After an attack at him that hit nobody it is `miss`.
   */
  const MOMENT = 1.2;
  const factor = (e: HTMLElement, level: number, hit: Hit | undefined, mine: boolean) => {
    const miss = !!hit && hit.slipped < Math.min(MOMENT, hit.since), on = miss || !!hit && hit.since < MOMENT && Math.abs(hit.met - 1) > .01, text = miss ? 'miss' : on ? `${Number(hit!.met.toFixed(2))}×` : String(level), good = on && (miss ? mine : (hit!.met > 1) !== mine), b = e.lastElementChild!;
    if (b.textContent !== text) b.textContent = text; e.classList.toggle('good', good); e.classList.toggle('bad', on && !good);
  };
  /** The same for the player, called in every picture. */
  const struck = (hit: Hit) => { const v = now.level; if (v) factor(at('level'), v.shown ?? 0, hit, true); };
  /** A small drop to put beside somebody else: the number is the level, the blood what is left of the health, 0 to 1. `who` it is about, if that can change. */
  const small = (look: string) => {
    const e = document.createElement('div'); let last = '', whose = 0; e.className = `ring ${look}`; e.innerHTML = '<b></b>';
    return { e, set(level: number, health: number, hit?: Hit, who = 0) { factor(e, level, hit, false); fill(e, RED, health, who !== whose); whose = who; const p = percent({ part: health }), key = `${level} ${p}`; if (key === last) return; last = key; e.setAttribute('aria-label', `Level ${level}, health ${p}`); } };
  };
  const foe = () => small('foe');
  /** What stands above another person: the name, if there is one, and the same drop with a yellow level. */
  const person = () => {
    const e = document.createElement('div'), b = document.createElement('b'), ring = small('human'); e.className = 'person'; e.append(b, ring.e);
    return { e, set(level: number, name: string, health: number, hit?: Hit) { if (b.textContent !== name) b.textContent = name; ring.set(level, health, hit); } };
  };
  /** The drop he looks out of himself, with only a little of his own blood at its very bottom (Korbi, 31 December 2026). */
  const me = (e: HTMLElement) => fill(e, own, .1);
  /** A full small drop in the blood of something, such as a type. */
  const full = (e: HTMLElement, blood: Kind) => fill(e, blood, 1);
  return { set, step, draw, deny, struck, all, foe, person, me, full };
})();
