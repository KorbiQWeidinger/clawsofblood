// What your creature has left, as circles at the top right: level, stamina, health, always in this order and place. The
// number inside is a percentage; for the level it is the level, and its ring is the way to the next one. The menu shows the
// real numbers with a bar. A circle appears once something calls `Rings.set` for it, so level and health wait until they exist.
type Ring = 'level' | 'stamina' | 'health';
type RingValue = {
  /** How full the ring is, 0 to 1. */
  part: number;
  /** The number inside, if it is not the percentage. */
  shown?: number;
  /** What the menu says: so many of so many. */
  of?: [now: number, most: number];
  /** Used up: it has to fill before it can be used again. */
  worn?: boolean;
};

const Rings = (() => {
  const NAMES: Record<Ring, string> = { level: 'Level', stamina: 'Stamina', health: 'Health' }, now: Partial<Record<Ring, RingValue>> = {}, last: Record<string, string> = {};
  const at = (k: Ring) => document.getElementById(k)!, percent = (v: RingValue) => Math.round(Math.min(1, Math.max(0, v.part)) * 100);
  /** The bars of an open menu follow, because he flies on. */
  const shown: Partial<Record<Ring, HTMLElement>> = {};
  const fill = (k: Ring) => {
    const v = now[k]!, e = shown[k]!, [a, b] = v.of ?? [percent(v), 100], text = `${Math.round(a)} / ${Math.round(b)}`, part = String(percent(v));
    if (e.children[1].textContent !== text) e.children[1].textContent = text; if (e.style.getPropertyValue('--part') !== part) e.style.setProperty('--part', part);
  };
  /** Called in every picture; the page is only touched when a number changes. */
  const set = (k: Ring, v: RingValue) => {
    now[k] = v; if (shown[k]?.isConnected) fill(k); const p = percent(v), n = v.shown ?? p, key = `${p} ${n} ${v.worn}`; if (last[k] === key) return; last[k] = key;
    const e = at(k); e.hidden = false; e.style.setProperty('--part', String(p)); e.classList.toggle('worn', !!v.worn); e.lastElementChild!.textContent = String(n);
    e.setAttribute('aria-label', `${NAMES[k]} ${n}`);
  };
  /** The bars for the menu, with the numbers of this moment. */
  const bars = () => {
    const box = document.createElement('div'); box.className = 'bars';
    for (const k of Object.keys(NAMES) as Ring[]) {
      if (!now[k]) continue; const e = shown[k] = document.createElement('div');
      e.className = `bar ${k}`; e.innerHTML = '<span></span><b></b><i></i>'; e.children[0].textContent = NAMES[k]; fill(k); box.append(e);
    }
    return box;
  };
  return { set, bars };
})();
