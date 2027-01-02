// Which attacks the player has: one of each type. A new one takes the place of one of its own type, so the controls never
// change. Whether the level is high enough is checked once more in Blood, here (`Strikes.choose`) and on every other device.

/** Mirrored in the book.blood of each creature's moves: the number of an attack, its type, and the level from which on it can be had. Every species has sixteen numbers. */
type AttackMove = { kind: number; name: string; place: number; level: number; /** The first form of its species that has it, if that is not the first of all. Mirrored in `open_to` in play/beasts.blood. */ form?: number; /** What stands on its card, see `Sign`. */ sign?: string };

const Attacks = (() => {
  const KEY = 'wildbeat.attacks', TYPES = ['Shot', 'Dash', 'Burst', 'Strike'], EACH = 16, ALL: AttackMove[] = Plugs.all.flatMap(p => p.moves), listeners: (() => void)[] = [];
  /** What a species has from the book of another one. Together with its own, the first of each type is what it begins with. */
  const BORROWS: Record<number, number[]> = Object.fromEntries(Plugs.all.flatMap(p => p.borrows ? [[p.family, p.borrows]] : [])), has = (species: number, kind: number) => Math.floor(kind / EACH) === species || !!BORROWS[species]?.includes(kind);
  // The device remembers it, for each species. Whoever falls back to a lower level has the first ones again until he is back up.
  let wish: number[] = []; try { const w: unknown = JSON.parse(Saved.get(KEY) ?? '[]'); if (Array.isArray(w)) wish = w.map(v => Number(v) || 0); } catch { /* Damaged: the first ones. */ }
  const open = (m: AttackMove) => m.level <= Collection.strength().level && (m.form ?? 0) <= Collection.form, mine = () => Beast.species(Collection.worn()), of = (place: number) => ALL.filter(m => m.place === place && has(mine(), m.kind));
  /** The one he has of this type. */
  const now = (place: number) => of(place).find(m => m.kind === wish[mine() * TYPES.length + place] && open(m)) ?? of(place)[0];
  const choose = (m: AttackMove) => { if (!open(m)) return; const n = mine() * TYPES.length + m.place; while (wish.length < n) wish.push(0); wish[n] = m.kind; try { Saved.set(KEY, JSON.stringify(wish)); } catch { /* For this visit only. */ } for (const f of listeners) f(); }, opened = (place: number) => of(place).filter(open);
  return {
    TYPES, of, open, now, choose, /** All of a type that he can have. */ opened,
    /** Takes the next one of a type, or with -1 the one before. Says whether there is another. */
    turn(place: number, by = 1) { const all = opened(place); if (all.length < 2) return false; choose(all[(all.indexOf(now(place)) + by + all.length) % all.length]); return true; },
    changed(tell: () => void) { listeners.push(tell); },
  };
})();
