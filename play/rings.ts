// What your creature has left, as circles at the top right: level, stamina, health, always in this order and place. The
// number inside is what is left; for the level it is the level, and its ring is the way to the next one. The menu also shows
// how much there can be, with a bar. A circle appears once something calls `Rings.set` for it, so nothing is shown before it exists.
type Ring = 'level' | 'stamina' | 'health';
type RingValue = {
  /** How full the ring is, 0 to 1. */
  part: number;
  /** The number inside, if it is not what is left. */
  shown?: number;
  /** So many of so many: the circle shows the first, the menu both. */
  of?: [now: number, most: number];
  /** Used up: it has to fill before it can be used again. */
  worn?: boolean;
};

const Rings = (() => {
  const NAMES: Record<Ring, string> = { level: 'Level', stamina: 'Stamina', health: 'Health' }, now: Partial<Record<Ring, RingValue>> = {}, last: Record<string, string> = {}, drawn: Partial<Record<Ring, HTMLElement>> = {}, calm: Partial<Record<Ring, number>> = {};
  const at = (k: Ring) => document.getElementById(k)!, percent = (v: RingValue) => Math.round(Math.min(1, Math.max(0, v.part)) * 100);
  /** The bar in the menu goes on with the game. */
  const tell = (k: Ring) => { const e = drawn[k], v = now[k]!; if (!e?.isConnected) return; const [a, b] = v.of ?? [percent(v), 100], text = `${Math.round(a)}/${Math.round(b)}`; if (k === 'level') e.children[0].textContent = `${NAMES[k]} ${v.shown}`; if (e.children[1].textContent !== text) { e.children[1].textContent = text; e.style.setProperty('--part', String(percent(v))); } };
  /** Called in every picture; the page is only touched when a number changes. */
  const set = (k: Ring, v: RingValue) => {
    now[k] = v; tell(k); const p = percent(v), n = v.shown ?? (v.of ? Math.round(v.of[0]) : p), key = `${p} ${n} ${v.worn}`; if (last[k] === key) return; last[k] = key;
    const e = at(k); e.hidden = false; e.style.setProperty('--part', String(p)); e.classList.toggle('worn', !!v.worn); e.lastElementChild!.textContent = String(n);
    e.setAttribute('aria-label', `${NAMES[k]} ${n}`);
  };
  /** Something was asked for that there is too little left for: the circle shakes and is red for a moment. */
  const deny = (k: Ring) => { const e = at(k); e.classList.remove('denied'); void e.offsetWidth; e.classList.add('denied'); clearTimeout(calm[k]); calm[k] = window.setTimeout(() => e.classList.remove('denied'), 600); };
  /** Attack and speed never run low, so they only have a bar in the menu and no circle. */
  let steady: [name: string, value: number][] = [];
  /** The bars for the menu, with the numbers of this moment. */
  const bars = () => {
    const box = document.createElement('div'); box.className = 'bars';
    for (const k of Object.keys(NAMES) as Ring[]) {
      const v = now[k]; if (!v) continue; const e = document.createElement('div'), [a, b] = v.of ?? [percent(v), 100];
      e.className = `bar ${k}`; e.innerHTML = '<span></span><b></b><i></i>'; e.children[0].textContent = k !== 'level' ? NAMES[k] : `${NAMES[k]} ${v.shown}`; e.children[1].textContent = `${Math.round(a)}/${Math.round(b)}`; e.style.setProperty('--part', String(percent(v))); box.append(e); drawn[k] = e;
    }
    for (const [name, value] of steady) { const e = document.createElement('div'); e.className = 'bar steady'; e.innerHTML = '<span></span><b></b><i></i>'; e.children[0].textContent = name; e.children[1].textContent = String(value); e.style.setProperty('--part', String(value)); box.append(e); }
    return box;
  };
  /** A small circle to put beside somebody else: the number is the level, the ring what is left of the health, 0 to 1. */
  const small = (look: string) => {
    const e = document.createElement('div'); let last = ''; e.className = `ring ${look}`; e.innerHTML = '<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="21.3"/><circle cx="23" cy="23" r="21.3" pathLength="100"/></svg><b></b>';
    return { e, set(level: number, health: number) { const p = percent({ part: health }), key = `${level} ${p}`; if (key === last) return; last = key; e.style.setProperty('--part', String(p)); e.lastElementChild!.textContent = String(level); e.setAttribute('aria-label', `Level ${level}, health ${p}`); } };
  };
  const foe = () => small('foe');
  /** What stands above another person: the name, if there is one, and the same circle in yellow. */
  const person = () => {
    const e = document.createElement('div'), b = document.createElement('b'), ring = small('human'); e.className = 'person'; e.append(b, ring.e);
    return { e, set(level: number, name: string, health: number) { if (b.textContent !== name) b.textContent = name; ring.set(level, health); } };
  };
  return { set, deny, bars, foe, person, set steady(v: typeof steady) { steady = v; } };
})();
