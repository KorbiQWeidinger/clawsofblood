// Which attacks the player has: one of each type. A new one takes the place of one of its own type, so the controls never
// change. Whether the level is high enough is checked once more in Blood, here (`Strikes.choose`) and on every other device.

/** Mirrored in the book.blood of each creature's moves: the number of an attack, its type, and the level from which on it can be had. Every species has sixteen numbers. */
type AttackMove = { kind: number; name: string; place: number; level: number; /** The first form of its species that has it, if that is not the first of all. Mirrored in `open_to` in play/beasts.blood. */ form?: number };

const Attacks = (() => {
  const KEY = 'wildbeat.attacks', TYPES = ['Shot', 'Dash', 'Burst', 'Strike'], EACH = 16, ALL: AttackMove[] = [
    { kind: 2, name: 'Feather Volley', place: 0, level: 1 }, { kind: 5, name: 'Static Feather', place: 0, level: 5 },
    { kind: 1, name: 'Thunder Jump', place: 1, level: 1 }, { kind: 6, name: 'Storm Dive', place: 1, level: 10 },
    { kind: 3, name: 'Storm Burst', place: 2, level: 1 }, { kind: 7, name: 'Static Shield', place: 2, level: 20 },
    { kind: 4, name: 'Lightning Strike', place: 3, level: 1 }, { kind: 8, name: 'Chain Lightning', place: 3, level: 30 },
    { kind: 16, name: 'Drop Shot', place: 0, level: 1 }, { kind: 17, name: 'Wave Dash', place: 1, level: 1 },
    { kind: 18, name: 'Ring Wave', place: 2, level: 1 }, { kind: 20, name: 'Whirlpool', place: 2, level: 15, form: 4 },
    { kind: 19, name: 'Tide Jet', place: 3, level: 1 }, { kind: 21, name: 'Tsunami', place: 3, level: 40, form: 5 },
    { kind: 32, name: 'Ember Spit', place: 0, level: 1 }, { kind: 37, name: 'Flame Breath', place: 0, level: 25, form: 7 },
    { kind: 33, name: 'Blaze Lunge', place: 1, level: 1 }, { kind: 36, name: 'Fire Portal', place: 1, level: 15, form: 7 },
    { kind: 34, name: 'Heat Wave', place: 2, level: 1 },
    { kind: 35, name: 'Eruption', place: 3, level: 1 }, { kind: 38, name: 'Meteor', place: 3, level: 40, form: 8 },
    { kind: 48, name: 'Spark Claws', place: 0, level: 1 }, { kind: 50, name: 'Tail Orb', place: 0, level: 5 }, { kind: 49, name: 'Branch Pounce', place: 1, level: 1 },
    { kind: 80, name: 'Rock Toss', place: 0, level: 1 }, { kind: 81, name: 'Burrow', place: 1, level: 1 },
    { kind: 82, name: 'Basalt Shell', place: 2, level: 10 }, { kind: 83, name: 'Quake', place: 3, level: 25 },
    { kind: 128, name: 'Canyon Charge', place: 1, level: 1 }, { kind: 131, name: 'Rock Step', place: 1, level: 12 },
    { kind: 129, name: 'Stone Ring', place: 2, level: 1 },
    { kind: 130, name: 'Horn Hammer', place: 3, level: 1 }, { kind: 132, name: 'Mountainfall', place: 3, level: 40, form: 25 },
    { kind: 144, name: 'Prism Beam', place: 0, level: 1 }, { kind: 145, name: 'Wall Dart', place: 1, level: 1 },
    { kind: 146, name: 'Geode Burst', place: 2, level: 1 }, { kind: 148, name: 'Geode Guard', place: 2, level: 10 },
    { kind: 147, name: 'Tail Spike', place: 3, level: 1 },
  ], listeners: (() => void)[] = [];
  /** What a species has from the book of another one. Together with its own, the first of each type is what it begins with. */
  const BORROWS: Record<number, number[]> = { 3: [3, 4, 7, 8], 5: [34, 35], 8: [80, 83], 9: [83, 131] }, has = (species: number, kind: number) => Math.floor(kind / EACH) === species || !!BORROWS[species]?.includes(kind);
  // The device remembers it, for each species. Whoever falls back to a lower level has the first ones again until he is back up.
  let wish: number[] = []; try { const w: unknown = JSON.parse(Saved.get(KEY) ?? '[]'); if (Array.isArray(w)) wish = w.map(v => Number(v) || 0); } catch { /* Damaged: the first ones. */ }
  const open = (m: AttackMove) => m.level <= Collection.strength().level && (m.form ?? 0) <= Collection.form, mine = () => Beast.species(Collection.worn()), of = (place: number) => ALL.filter(m => m.place === place && has(mine(), m.kind)).sort((a, b) => a.level - b.level);
  /** The one he has of this type. */
  const now = (place: number) => of(place).find(m => m.kind === wish[mine() * TYPES.length + place] && open(m)) ?? of(place)[0];
  return {
    TYPES, of, open, now,
    choose(m: AttackMove) { if (!open(m)) return; const n = mine() * TYPES.length + m.place; while (wish.length < n) wish.push(0); wish[n] = m.kind; try { Saved.set(KEY, JSON.stringify(wish)); } catch { /* For this visit only. */ } for (const f of listeners) f(); },
    changed(tell: () => void) { listeners.push(tell); },
  };
})();
