// Which of his forms the player has. Every form is open from its level on, and he can change to any of them whenever he likes,
// but not in a fight. What a form gives is lost with it: play/powers.blood adds it, here is only the choice.

/** Mirrored in creatures/hoozap/moves/creature.blood: the package that draws him, his name, the level from which on he can be had, metres to a unit of his mesh, and how large he looks next to Hoozap. */
type HoozapForm = { key: string; name: string; level: number; unit: number; large: number };

const Forms = (() => {
  const KEY = 'wildbeat.forms', ALL: HoozapForm[] = [
    { key: 'hoozap', name: 'Hoozap', level: 1, unit: .30, large: 1 }, { key: 'hoovolt', name: 'Hoovolt', level: 15, unit: .34, large: 1.33 }, { key: 'thunderhoo', name: 'Thunderhoo', level: 40, unit: .56, large: 1.96 },
  ], NEWEST = -1;
  // The device remembers it, for offline and online each: the form he stays in, or that he takes every new one, and the
  // highest one he has seen himself become. It is a choice and no progress, so nobody has to sign it.
  const kept = [{ stays: NEWEST, seen: 0 }, { stays: NEWEST, seen: 0 }];
  try { const w: unknown = JSON.parse(Saved.get(KEY) ?? '[]'); if (Array.isArray(w) && !Collection.trial) kept.forEach((k, i) => { k.stays = Math.max(NEWEST, Math.min(2, Math.floor(Number(w[i * 2] ?? NEWEST)) || 0)); k.seen = Math.max(0, Math.min(2, Math.floor(Number(w[i * 2 + 1])) || 0)); }); } catch { /* Damaged: as on the first visit. */ }
  const keep = () => { try { Saved.set(KEY, JSON.stringify(kept.flatMap(k => [k.stays, k.seen]))); } catch { /* For this visit only. */ } };
  const mine = () => kept[Collection.side], highest = () => { const l = Collection.strength().level; return ALL.reduce((n, f, i) => f.level <= l ? i : n, 0); };
  return {
    ALL,
    /** All that are open to him, the first one first. */
    open: () => ALL.slice(0, highest() + 1),
    /** The one he should have now. */
    want() { const k = mine(); return Math.min(highest(), k.stays === NEWEST ? k.seen : k.stays); },
    /** The next one he evolves into, or 0. Whoever stays in a form of his choice does not. */
    due() { const k = mine(); return k.stays === NEWEST && k.seen < highest() ? k.seen + 1 : 0; },
    /** He has evolved into this one. */
    became(which: number) { const k = mine(); k.seen = Math.max(k.seen, which); keep(); },
    /** Whoever chooses the highest one takes the next one too as soon as it opens. */
    choose(which: number) { const k = mine(), top = highest(); if (which > top) return; k.stays = which === top ? NEWEST : which; k.seen = Math.max(k.seen, which); keep(); },
    /** Somebody else plays online here from now on. */
    forget() { kept[1] = { stays: NEWEST, seen: 0 }; keep(); },
    /** He has lost everything and begins again from the first level. */
    fell() { const k = mine(), top = highest(); if (top && k.seen <= top) return; k.seen = top; k.stays = NEWEST; keep(); },
  };
})();
