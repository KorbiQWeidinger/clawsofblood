// Which attacks the player has: one of each type. A new one takes the place of one of its own type, so the controls never
// change. Whether the level is high enough is checked once more in Blood, here (`Strikes.choose`) and on every other device.

/** Mirrored in creatures/hoozap/moves/book.blood: the number of an attack, its type, and the level from which on it can be had. */
type AttackMove = { kind: number; name: string; place: number; level: number };

const Attacks = (() => {
  const KEY = 'wildbeat.attacks', TYPES = ['Shot', 'Dash', 'Burst', 'Strike'], ALL: AttackMove[] = [
    { kind: 2, name: 'Feather Volley', place: 0, level: 1 }, { kind: 5, name: 'Static Feather', place: 0, level: 5 },
    { kind: 1, name: 'Thunder Jump', place: 1, level: 1 }, { kind: 6, name: 'Storm Dive', place: 1, level: 10 },
    { kind: 3, name: 'Thunder Shock', place: 2, level: 1 }, { kind: 7, name: 'Static Shield', place: 2, level: 20 },
    { kind: 4, name: 'Lightning Strike', place: 3, level: 1 }, { kind: 8, name: 'Chain Lightning', place: 3, level: 30 },
  ], listeners: (() => void)[] = [];
  // The device remembers it. Whoever falls back to a lower level has the first ones again until he is back up.
  let wish = [0, 0, 0, 0]; try { const w: unknown = JSON.parse(Saved.get(KEY) ?? '[]'); if (Array.isArray(w)) wish = wish.map((_, i) => Number(w[i]) || 0); } catch { /* Damaged: the first ones. */ }
  const open = (m: AttackMove) => m.level <= Collection.strength().level, of = (place: number) => ALL.filter(m => m.place === place);
  /** The one he has of this type. */
  const now = (place: number) => of(place).find(m => m.kind === wish[place] && open(m)) ?? of(place)[0];
  return {
    TYPES, of, open, now,
    choose(m: AttackMove) { if (!open(m)) return; wish[m.place] = m.kind; try { Saved.set(KEY, JSON.stringify(wish)); } catch { /* For this visit only. */ } for (const f of listeners) f(); },
    changed(tell: () => void) { listeners.push(tell); },
  };
})();
