// The Hoozaps the player has won, and the one worn. The rules and the way they are written down are in play/kept.blood;
// this file keeps the note on the device and tells everyone who listens when it changes.
//
// The device is only a place for now: later the devices of other players hold the note, signed, and nobody can edit it.

/** Numbers of Hoozaps. They are never shown to players. */
type Collection = {
  /** The one the player began as, drawn by chance on the first visit. He can always be worn and is not in the list. */
  own(): number;
  /** Those that were won, the first one first. */
  list(): number[];
  worn(): number;
  /** Changes to the look of `own` or of one in the list. False when he is not there. */
  wear(seed: number): boolean;
  changed(tell: () => void): void;
};

const Collection: Collection & { open(m: PlayModule): void; add(seed: number): boolean } = (() => {
  const KEY = 'wildbeat.collection', FIRST = 'wildbeat.hoozap', listeners: (() => void)[] = [];
  let m: PlayModule | null = null, id = 0n, own = 0, worn = 0, list: number[] = [];
  const saved = (): number[] => { if (location.hash === '#hold') return []; try { const n: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(n) ? n.map(Number) : []; } catch { return []; } };
  // Who the player is has to be known at once, for the title, long before the rules are there. They check the note in `open`.
  // Pictures and tests always begin as the plain one, with nothing saved.
  const seed = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 2 ** 32;
  const first = () => {
    if (location.hash === '#hold') return 0;
    try { const n = localStorage.getItem(FIRST); if (n && seed(Number(n))) return Number(n); } catch {}
    const n = crypto.getRandomValues(new Uint32Array(1))[0]; try { localStorage.setItem(FIRST, String(n)); } catch {} return n;
  };
  const early = saved(); if (early[0] === 1 && seed(early[1]) && seed(early[2])) [, worn, own] = early; else worn = own = first();
  /** Hands `n` numbers over for the time of one call. */
  const lent = <R>(m: PlayModule, n: number, use: (at: At<Float64Array>) => R) => {
    const size = Math.max(1, n) * 8, at = (m.blood_alloc(size, 16) >>> 0) as At<Float64Array>; if (!at) throw Error('out of memory');
    try { return use(at); } finally { m.blood_free(at, size); }
  };
  const read = (m: PlayModule) => {
    const n = lent(m, 0, at => m.play_kept_note(id, at, 0));
    const note = lent(m, n, at => { m.play_kept_note(id, at, n); return Array.from(new Float64Array(m.memory.buffer, at, n)); });
    [, worn, own] = note; list = []; for (let i = 4; i < note.length; i += 3) list.push(note[i]);
    return note;
  };
  const keep = () => { const note = read(m!); try { localStorage.setItem(KEY, JSON.stringify(note)); } catch {} for (const f of listeners) f(); };
  return {
    own: () => own, list: () => [...list], worn: () => worn,
    wear(seed) { if (!m || !m.play_kept_wear(id, seed)) return false; keep(); return true; },
    add(seed) { if (!m || !m.play_kept_add(id, seed, Date.now())) return false; keep(); return true; },
    changed(tell) { listeners.push(tell); },
    open(module) {
      const note = saved(), began = own;
      id = lent(module, note.length, at => { new Float64Array(module.memory.buffer, at, note.length).set(note); return module.play_kept_open(at, note.length, began); });
      if (!id) throw Error('no room for the collection');
      m = module; read(module); for (const f of listeners) f();
    },
  };
})();
