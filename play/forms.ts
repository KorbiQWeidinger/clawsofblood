// Which creature the player can be, and in which of its forms. Every form is open from its level on, and he can change to any
// of them whenever he likes, but not in a fight. What a form gives is lost with it: play/powers.blood adds it, here is only
// the choice. A form has one number for the whole game, see families.blood: three for every species.

/** Mirrored in creatures/hoozap/moves/creature.blood and play/families.blood: the package that draws it, its name, the level from which on it can be had, metres to a unit of its mesh, and how large it looks next to Hoozap.
 * `stage` is which form of its package it is. `soles` is how far its soles are below the middle of its mesh, `sizes` how many triangles it has in each detail, and `veil` says that its shine also holds what is laid over the picture: cloud, flames, water. `walks` is for those without wings, `swims` for those of them that can swim. */
type GameForm = { key: string; name: string; level: number; unit: number; large: number; from: string; stage: number; soles: number; sizes: [number, number, number]; veil?: boolean; walks?: boolean; swims?: boolean };
/** The names of the looks of a species and how rare each is, by the numbers in its shape/looks.blood. */
type SpeciesLooks = { name: string; rarity: number }[];

const Forms = (() => {
  const KEY = 'wildbeat.forms', EACH = 3, NEWEST = -1, ALL: (GameForm | undefined)[] = [
    { key: 'hoozap', name: 'Hoozap', level: 1, unit: .30, large: 1, from: 'hoozap', stage: 0, soles: 1.36, sizes: [98000, 25000, 9000] },
    { key: 'hoovolt', name: 'Hoovolt', level: 15, unit: .34, large: 1.33, from: 'hoovolt', stage: 0, soles: 2.06, sizes: [105000, 27000, 10700] },
    { key: 'thunderhoo', name: 'Thunderhoo', level: 40, unit: .56, large: 1.96, from: 'thunderhoo', stage: 0, soles: 1.29, sizes: [128000, 39500, 15800], veil: true },
    { key: 'puddrake', name: 'Puddrake', level: 1, unit: .30, large: 1, from: 'puddrake', stage: 0, soles: 1.35, sizes: [55000, 15600, 6800], walks: true, swims: true },
    { key: 'wavern', name: 'Wavern', level: 15, unit: .37, large: 1.35, from: 'puddrake', stage: 1, soles: 1.65, sizes: [67700, 19300, 8500] },
    { key: 'tsunagon', name: 'Tsunagon', level: 40, unit: .478, large: 1.8, from: 'puddrake', stage: 2, soles: 1.65, sizes: [96000, 29600, 12200], veil: true },
    { key: 'slizzle', name: 'Slizzle', level: 1, unit: 1, large: .95, from: 'slizzle', stage: 0, soles: 0, sizes: [39000, 10000, 4000], veil: true, walks: true },
    { key: 'scorchiss', name: 'Scorchiss', level: 15, unit: 1, large: 1.26, from: 'slizzle', stage: 1, soles: 0, sizes: [41000, 10500, 4200], veil: true, walks: true },
    { key: 'infernaconda', name: 'Infernaconda', level: 40, unit: 1, large: 1.86, from: 'slizzle', stage: 2, soles: 0, sizes: [50000, 12500, 5000], veil: true, walks: true },
    { key: 'joltlynx', name: 'Joltlynx', level: 1, unit: .30, large: 1, from: 'joltlynx', stage: 0, soles: 1.5, sizes: [59400, 18000, 7100], walks: true }, undefined, undefined,
    undefined, undefined, undefined,
    { key: 'magmole', name: 'Magmole', level: 1, unit: 1, large: 1.1, from: 'magmole', stage: 0, soles: 0, sizes: [75000, 19000, 7500], veil: true, walks: true }, undefined, undefined,
    ...Array<undefined>(6),
    { key: 'pebbleat', name: 'Pebbleat', level: 1, unit: 1, large: .75, from: 'pebbleat', stage: 0, soles: 0, sizes: [38600, 15200, 6400], veil: true, walks: true },
    { key: 'ramolith', name: 'Ramolith', level: 25, unit: 1, large: 1.5, from: 'pebbleat', stage: 1, soles: 0, sizes: [63300, 25800, 11500], veil: true, walks: true },
    undefined,
    { key: 'scorpyst', name: 'Scorpyst', level: 1, unit: 1, large: 1, from: 'scorpyst', stage: 0, soles: 0, sizes: [49500, 13200, 6000], walks: true },
    { key: 'scorpeak', name: 'Scorpeak', level: 20, unit: 1, large: 1.5, from: 'scorpyst', stage: 1, soles: 0, sizes: [59200, 16600, 7700], walks: true },
    undefined,
  ];
  const LOOKS: Record<string, SpeciesLooks> = {
    hoozap: LOOK_NAMES.map((name, i) => ({ name, rarity: rarityOf(i) })),
    puddrake: [['Blue', 0], ['Jade', 1], ['Lilac', 1], ['Abyss', 2], ['Pearl', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
    slizzle: [['Ember', 0], ['Amber', 1], ['Violet', 1], ['Black with blue fire', 2], ['White and gold', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
    joltlynx: [['Gold', 0], ['Silver', 1], ['Ember', 1], ['Night', 2], ['Snow', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
    magmole: [['Plum', 0], ['Sand', 1], ['Slate with violet fire', 1], ['Black with blue fire', 2], ['White and gold', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
    pebbleat: [['Slate', 0], ['Sandstone', 1], ['Jade', 1], ['Obsidian', 2], ['Marble', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
    scorpyst: [['Amethyst', 0], ['Rose quartz', 1], ['Emerald', 1], ['Black with citrine', 2], ['White marble with aquamarine', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  };
  /** The species there are in the game. */
  const SPECIES = ALL.flatMap((f, i) => f && i % EACH === 0 ? [i / EACH] : []);
  const of = (which: number) => ALL[which] ?? ALL[0]!;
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
    /** The first form of the package a form comes from: they share a module and its shaders. */
    base: (which: number) => ALL.findIndex(f => f?.from === of(which).from),
    /** The species of a form. */
    species: (which: number) => Math.floor(which / EACH),
    /** The looks of a species. */
    looks: (species: number) => LOOKS[of(species * EACH).key],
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
    /** Somebody else plays online here from now on. */
    forget() { kept.forEach((k, i) => { if (i % 2) { k.stays = NEWEST; k.seen = 0; } }); keep(); },
    /** One is gone, and with the last one of a species its level: it begins again from the first form. */
    fell() { for (const s of SPECIES) { const k = at(s), t = top(s, Collection.levelOf(s)); if (t && k.seen <= t) continue; k.seen = t; k.stays = NEWEST; } keep(); },
  };
})();
