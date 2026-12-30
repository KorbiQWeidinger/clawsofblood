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
  /** Called in every picture; the page is only touched when a number changes. */
  const set = (k: Ring, v: RingValue) => {
    now[k] = v; const p = percent(v), n = v.shown ?? p, key = `${p} ${n} ${v.worn}`; if (last[k] === key) return; last[k] = key;
    const e = at(k); e.hidden = false; e.style.setProperty('--part', String(p)); e.classList.toggle('worn', !!v.worn); e.lastElementChild!.textContent = String(n);
    e.setAttribute('aria-label', `${NAMES[k]} ${n}`);
  };
  /** The bars for the menu, with the numbers of this moment. */
  const bars = () => {
    const box = document.createElement('div'); box.className = 'bars';
    for (const k of Object.keys(NAMES) as Ring[]) {
      const v = now[k]; if (!v) continue; const e = document.createElement('div'), [a, b] = v.of ?? [percent(v), 100];
      e.className = `bar ${k}`; e.innerHTML = '<span></span><b></b><i></i>'; e.children[0].textContent = NAMES[k]; e.children[1].textContent = `${Math.round(a)} / ${Math.round(b)}`; e.style.setProperty('--part', String(percent(v))); box.append(e);
    }
    return box;
  };
  return { set, bars };
})();
