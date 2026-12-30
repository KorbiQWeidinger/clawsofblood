// What the player has: the Hoozaps that are theirs, the one worn, and the level. The rules and the way all this is written
// down are in play/kept.blood; this file holds it for the page and tells everyone who listens when it changes.
//
// chain.ts takes the note after every change, has other players sign it, and gives it back at the next visit.

/** The five things a level can go into, in the order of `Powers.plus` in play/powers.blood. */
type Power = 0 | 1 | 2 | 3 | 4;
/** How strong the player is, see `kept_state` in play/root.blood. `now` and `next` hold most health, most stamina, how much of each comes back in a second, and speed in percent; `next` with one more point. */
type Strength = { level: number; experience: number; needed: number; points: number; now: number[]; next: number[] };

/** Hoozaps are named by their numbers. These are never shown to players. */
const Collection = (() => {
  const FIRST = 'wildbeat.hoozap', STATE = 14, listeners: (() => void)[] = [], hold = location.hash === '#hold';
  let m: PlayModule | null = null, id = 0n, note: number[] = [], list: number[] = [], state: Strength = { level: 1, experience: 0, needed: 1, points: 0, now: [], next: [] };
  // Who the player is has to be known at once, for the title, long before the rules are there: drawn by chance on the first
  // visit. The device remembers it, because it is a look and no progress. Pictures and tests always begin as the plain one.
  const seed = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 2 ** 32;
  const remember = (n: number) => { if (!hold) try { localStorage.setItem(FIRST, String(n)); } catch { /* A page without storage begins as somebody else each time. */ } };
  const first = () => {
    if (hold) return 0;
    try { const n = localStorage.getItem(FIRST); if (n && seed(Number(n))) return Number(n); } catch { /* As on the first visit. */ }
    const n = crypto.getRandomValues(new Uint32Array(1))[0]; remember(n); return n;
  };
  let worn = first();
  /** Room for `bytes` during one call. */
  const lent = <A, R>(m: PlayModule, bytes: number, use: (at: At<A>) => R) => {
    const size = Math.max(16, bytes), at = (m.blood_alloc(size, 16) >>> 0) as At<A>; if (!at) throw Error('out of memory');
    try { return use(at); } finally { m.blood_free(at, size); }
  };
  const read = (m: PlayModule) => {
    const n = lent<Float64Array, number>(m, 0, at => m.play_kept_note(id, at, 0));
    note = lent<Float64Array, number[]>(m, n * 8, at => { m.play_kept_note(id, at, n); return Array.from(new Float64Array(m.memory.buffer, at, n)); });
    worn = note[1]; list = []; for (let i = 10; i < note.length; i += 3) list.push(note[i]);
    const s = lent<Float32Array, number[]>(m, STATE * 4, at => { m.play_kept_state(id, at, STATE); return Array.from(new Float32Array(m.memory.buffer, at, STATE)); });
    state = { level: s[0], experience: s[1], needed: s[2], points: s[3], now: s.slice(4, 9), next: s.slice(9, 14) };
  };
  const keep = () => { read(m!); for (const f of listeners) f(); };
  const begin = (module: PlayModule, note: number[]) => {
    const old = id; id = lent<Float64Array, bigint>(module, note.length * 8, at => { new Float64Array(module.memory.buffer, at, note.length).set(note); return module.play_kept_open(at, note.length, worn); });
    if (!id) { id = old; throw Error('no room for the collection'); } if (old) module.play_kept_close(old);
    m = module; keep();
  };
  return {
    /** All that are there, the first one first. */
    list: () => [...list], worn: () => worn, strength: () => state,
    /** Changes to the look of one of them. False when he is not there, or in a fight. */
    wear(seed: number) { if (Fights.on || !m || !m.play_kept_wear(id, seed)) return false; keep(); return true; },
    /** The player has beaten a wild one: he is theirs now, and it counts as experience. */
    beat(seed: number, level: number) { if (!m) return; m.play_kept_beat(id, seed, level, Date.now()); keep(); },
    /** The player has died and loses one, by chance. `met` says how often one that looks like this is met. Who the player is from now on is `worn`. */
    lose(met: (seed: number) => number) {
      if (!m) return; const n = list.length, left = list; lent<Float32Array, void>(m, n * 4, at => { new Float32Array(m!.memory.buffer, at, n).set(left.map(met)); m!.play_kept_lose(id, at, n, Date.now()); });
      keep(); if (!left.includes(worn)) remember(worn);
    },
    /** Puts one point into one of the five. */
    spend(on: Power) { if (!m || !m.play_kept_spend(id, on)) return false; keep(); return true; },
    /** Everything, as others keep it, and back again. */
    note: () => [...note], take(note: number[]) { if (!m) return; begin(m, note); remember(worn); },
    /** Whether a note can honestly follow another within so many seconds. An empty `before` is a new player. */
    fair(before: number[], after: number[], seconds: number) {
      return !!m && lent<Float64Array, boolean>(m, (before.length + after.length) * 8, at => { new Float64Array(m!.memory.buffer, at, before.length + after.length).set([...before, ...after]); return m!.play_kept_fair(at, before.length, (at + before.length * 8) as At<Float64Array>, after.length, seconds) === 1; });
    },
    changed(tell: () => void) { listeners.push(tell); },
    open(module: PlayModule) { begin(module, []); },
  };
})();
