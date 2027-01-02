// Which creature the player can be, and in which of its forms. Every form is open from its level on, and he can change to any
// of them whenever he likes, but not in a fight. What a form gives is lost with it: play/powers.blood adds it, here is only
// the choice. A form has one number for the whole game, see families.blood: three for every species.

/** Mirrored in the facts of each creature's moves and in play/families.blood: the package that draws it, its name, the level from which on it can be had, metres to a unit of its mesh, and how large it looks, where 1 is the first form of the owls.
 * `stage` is which form of its package it is. `soles` is how far its soles are below the middle of its mesh, `sizes` how many triangles it has in each detail, and `veil` says that its shine also holds what is laid over the picture: cloud, flames, water. `walks` is for those without wings, `swims` for those of them that can swim. `unsorted` says that its triangles are drawn in the order in which they grow: sorting them, and marking the skin below, only pays for those that hide a lot of themselves. */
type GameForm = { key: string; name: string; level: number; unit: number; large: number; from: string; stage: number; soles: number; sizes: [number, number, number]; veil?: boolean; walks?: boolean; swims?: boolean; unsorted?: true };
/** The names of the looks of a species and how rare each is, by the numbers in its shape/looks.blood. */
type SpeciesLooks = { name: string; rarity: number }[];

const Forms = (() => {
  // A family that is not in the game leaves its three places empty.
  const KEY = 'wildbeat.forms', EACH = 3, NEWEST = -1, ALL: (GameForm | undefined)[] = Array.from({ length: EACH * (1 + Math.max(...Plugs.all.map(p => p.family))) }, (_, i) => Plugs.all.find(p => p.family === Math.floor(i / EACH))?.forms[i % EACH]);
  /** The species there are in the game. */
  const SPECIES = ALL.flatMap((f, i) => f && i % EACH === 0 ? [i / EACH] : []);
  const of = (which: number) => ALL[which] ?? Plugs.all[0].forms[0], plug = (which: number) => Plugs.of(Math.floor(which / EACH));
  // The device remembers it, for each species and for offline and online each: the form he stays in, or that he takes every
  // new one, and the highest one he has seen himself become, both counted within the species. It is a choice and no progress,
  // so nobody has to sign it.
  const kept = ALL.slice(0, ALL.length / EACH * 2).map(() => ({ stays: NEWEST, seen: 0 }));
  try { const w: unknown = JSON.parse(Saved.get(KEY) ?? '[]'); if (Array.isArray(w) && !Collection.trial) kept.forEach((k, i) => { k.stays = Math.max(NEWEST, Math.min(2, Math.floor(Number(w[i * 2] ?? NEWEST)) || 0)); k.seen = Math.max(0, Math.min(2, Math.floor(Number(w[i * 2 + 1])) || 0)); }); } catch { /* Damaged: as on the first visit. */ }
  const keep = () => { try { Saved.set(KEY, JSON.stringify(kept.flatMap(k => [k.stays, k.seen]))); } catch { /* For this visit only. */ } };
  const now = () => Beast.species(Collection.worn()), at = (species: number) => kept[species * 2 + Collection.side], mine = () => at(now());
  const /** The highest form somebody of a species and level can have, counted within the species. */ top = (species: number, level: number) => [0, 1, 2].reduce((n, i) => (ALL[species * EACH + i]?.level ?? Infinity) <= level ? i : n, 0), highest = () => top(now(), Collection.strength().level);
  return {
    SPECIES, of,
    /** The creature a form belongs to, as it is plugged in. */
    plug,
    /** The type of a species: its name, and blood in its light for a drop. */
    type(species: number): { name: string; blood: Blood } { const n = Plugs.of(species).element; return { name: Look.typeName(n), blood: Look.typeBlood(n) }; },
    /** The first form of the package a form comes from: they share a module and its shaders. */
    base: (which: number) => ALL.findIndex(f => f?.from === of(which).from),
    /** The first form of its species. */
    first: (which: number) => which - which % EACH,
    /** The species of a form. */
    species: (which: number) => Math.floor(which / EACH),
    /** The looks of a species. */
    looks: (species: number) => Plugs.of(species).looks,
    /** All that are open to him in his species, the first one first, with their numbers. */
    open: () => Array.from({ length: highest() + 1 }, (_, i) => now() * EACH + i),
    /** The one he should have now. */
    want() { const k = mine(); return now() * EACH + Math.min(highest(), k.stays === NEWEST ? k.seen : k.stays); },
    /** The one this creature of his would have. */
    wants(who: number) { const s = Beast.species(who), k = at(s); return s * EACH + Math.min(top(s, Collection.levelOf(s)), k.stays === NEWEST ? k.seen : k.stays); },
    /** The next one he evolves into, or 0. Whoever stays in a form of his choice does not. */
    due() { const k = mine(); return k.stays === NEWEST && k.seen < highest() ? now() * EACH + k.seen + 1 : 0; },
    /** He has evolved into this one. */
    became(which: number) { const k = mine(); k.seen = Math.max(k.seen, which % EACH); keep(); },
    /** Whoever chooses the highest one takes the next one too as soon as it opens. */
    choose(which: number) { const k = mine(), i = which % EACH; if (i > highest()) return; k.stays = i === highest() ? NEWEST : i; k.seen = Math.max(k.seen, i); keep(); },
    /** A species is taken in the highest form it has reached, also before he is one of them. What it can still evolve into comes by itself. */
    grown(species: number) { const k = at(species); k.stays = NEWEST; keep(); },
    /** Somebody else plays online here from now on. */
    forget() { kept.forEach((k, i) => { if (i % 2) { k.stays = NEWEST; k.seen = 0; } }); keep(); },
    /** One is gone, and with the last one of a species its level: it begins again from the first form. */
    fell() { for (const s of SPECIES) { const k = at(s), t = top(s, Collection.levelOf(s)); if (t && k.seen <= t) continue; k.seen = t; k.stays = NEWEST; } keep(); },
  };
})();
