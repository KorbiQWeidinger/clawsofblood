// What your creature has left, as drops of blood at the top right: level, stamina, health, always in this order and place. A
// drop is as full as there is left, and what is lost drips out of it; the number inside is what is left. For the level it is the
// level, and its drop fills on the way to the next one. The menu also shows how much there can be, with a bar. A drop appears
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
  const NAMES: Record<Ring, string> = { level: 'Level', stamina: 'Stamina', health: 'Health' }, now: Partial<Record<Ring, RingValue>> = {}, last: Record<string, string> = {}, drawn: Partial<Record<Ring, HTMLElement>> = {}, calm: Partial<Record<Ring, number>> = {};
  const at = (k: Ring) => document.getElementById(k)!, percent = (v: RingValue) => Math.round(Math.min(1, Math.max(0, v.part)) * 100);
  // ---- the drops

  type Pool = { e: HTMLElement; blood: Blood; part: number; shown: number; alarm: number; worn: number; anew: boolean; angry: () => boolean; drop?: ReturnType<typeof Drop.vessel> };
  const GOLD: Blood = { clears: [1, .72, .20], body: [.62, .33, .05], metal: 1 }, GREEN: Blood = { clears: [.25, .95, .45], body: [.02, .34, .12], metal: 0 }, RED: Blood = { clears: [.95, .14, .12], body: [.46, .010, .018], metal: 0 };
  const pools = new Map<HTMLElement, Pool>(), BLOODS: Record<Ring, Blood> = { level: GOLD, stamina: GREEN, health: RED }; let time = 0, yaw = 0, turn = 0;
  /** How full the drop at the place of `e` is. With `anew` it is that at once, and nothing drips. */
  const fill = (e: HTMLElement, blood: Blood, part: number, anew = false) => { let p = pools.get(e); if (!p) pools.set(e, p = { e, blood, part, shown: 0, alarm: 0, worn: 0, anew, angry: () => e.classList.contains('strikes') || e.classList.contains('denied') }); p.part = part; p.anew ||= anew || !p.shown; };
  /** Lets time pass. `to` is where the camera looks: when it turns, the blood swings. */
  const step = (dt: number, to: number) => {
    if (!dt) return; time += dt; const by = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) / dt, push = Math.max(-25, Math.min(25, (by - turn) * 9)); yaw = to; turn += (by - turn) * Math.min(1, dt * 10); const covered = document.documentElement.classList.contains('cover'), off = Menu.isOpen || covered;
    for (const p of pools.values()) {
      if (!p.e.isConnected) { p.drop?.close(); pools.delete(p.e); continue; }
      const on = !off && !p.e.closest('[hidden]') && (!p.e.classList.contains('foe') || p.e.classList.contains('on')), near = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k);
      p.shown = covered ? 0 : Math.max(0, Math.min(1, p.shown + (on ? dt : -dt) / .3)); p.alarm = near(p.alarm, +p.angry(), 14); p.worn = near(p.worn, +p.e.classList.contains('worn'), 6); if (!p.shown) continue; if (p.anew) { p.drop?.close(); p.drop = undefined; p.anew = false; } (p.drop ??= Drop.vessel(p.part)).step(dt, p.part, push);
    }
  };
  /** Draws them over the game. */
  const draw = (w: number, h: number) => { const k = w / innerWidth; for (const p of pools.values()) if (p.drop && p.shown) { const r = p.e.getBoundingClientRect(), unit = r.width / 2 * k; p.drop.draw({ w, h, time, x: (r.left + r.width / 2) * k, y: r.top * k + 1.8 * unit, unit, blood: p.blood, shown: p.shown, alarm: p.alarm, worn: p.worn }); } };

  // ---- the numbers

  /** The bar in the menu goes on with the game. */
  const tell = (k: Ring) => { const e = drawn[k], v = now[k]!; if (!e?.isConnected) return; const [a, b] = v.of ?? [percent(v), 100], text = `${Math.round(a)}/${Math.round(b)}`; if (k === 'level') e.children[0].textContent = `${NAMES[k]} ${v.shown}`; if (e.children[1].textContent !== text) { e.children[1].textContent = text; e.style.setProperty('--part', String(percent(v))); } };
  /** Called in every picture; the page is only touched when a number changes. */
  const set = (k: Ring, v: RingValue) => {
    const before = now[k]?.shown; now[k] = v; tell(k); fill(at(k), BLOODS[k], v.part, before !== v.shown); const p = percent(v), n = v.shown ?? (v.of ? Math.round(v.of[0]) : p), key = `${p} ${n} ${v.worn}`; if (last[k] === key) return; last[k] = key;
    const e = at(k); e.hidden = false; e.classList.toggle('worn', !!v.worn); e.lastElementChild!.textContent = String(n);
    e.setAttribute('aria-label', `${NAMES[k]} ${n}`);
  };
  /** Something was asked for that there is too little left for: the drop shakes and is red for a moment. */
  const deny = (k: Ring) => { const e = at(k); e.classList.remove('denied'); void e.offsetWidth; e.classList.add('denied'); clearTimeout(calm[k]); calm[k] = window.setTimeout(() => e.classList.remove('denied'), 600); };
  /**
   * The bars for the menu, with the numbers of this moment: the level, then each of `values`. While there are `points` to
   * spend they stand beside the level, and every value that can still grow is a button that puts one into it.
   */
  const bars = (values: Value[], points: number, spend: (on: Power) => void) => {
    const box = document.createElement('div'); box.className = 'bars';
    const bar = (e: HTMLElement, look: string, name: string, k?: Ring, value = 0) => {
      const v = k && now[k], [a, b] = v?.of ?? [value, 0]; e.className = `bar ${look}`; e.innerHTML = '<span></span><b></b><i></i>';
      e.children[0].textContent = v && k === 'level' ? `${name} ${v.shown}` : name; e.children[1].textContent = b ? `${Math.round(a)}/${Math.round(b)}` : String(value);
      e.style.setProperty('--part', String(v ? percent(v) : value)); if (v) drawn[k] = e; box.append(e);
    };
    const level = document.createElement('div'); bar(level, 'level', NAMES.level, 'level');
    if (points) { const left = document.createElement('em'); left.textContent = points > 1 ? `${points} points` : '1 point'; level.append(left); }
    for (const { name, on, ring, value, end } of values) {
      const more = points > 0 && value < end, e = more ? Look.button('', '', () => spend(on)) : document.createElement('div'); if (more) e.setAttribute('aria-label', `Raise ${name}`);
      bar(e, `${ring ?? 'steady'}${more ? ' more' : ''}`, name, ring, value);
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
  return { set, step, draw, deny, struck, bars, foe, person };
})();
