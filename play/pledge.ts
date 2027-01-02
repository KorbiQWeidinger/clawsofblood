// What holds when somebody leaves in the middle of a fight. When two players begin to fight, each signs a pledge for the
// other: this is me, I am fighting you, and this is the number of my newest stone (chain.ts). If one of them leaves, the
// other one's device lets the computer go on in his place (duels.ts) and writes under the pledge how it ended. Many players
// keep that (net/end.blood), and whoever left gets it when he is back. Without his own pledge nobody can hang a defeat on him.
const Pledge = (() => {
  type Bytes = Uint8Array<ArrayBuffer>;
  /** What came of a fight, for the one who left. `HOW` in net/end.blood. */
  const GOES_ON = 0, LOST = 1, WON = 2, OVER = 3;
  // Both keys, the number and the time, then his signature; what came of it, and the other one's signature.
  const KEY = 32, FRONT = 2 * KEY + 8, HEAD = FRONT + 64, BODY = 160, LONG = BODY + 64, KIND = 33;
  // He comes back into a fight that still went on so many seconds ago.
  const FRESH = 60;
  const label = new TextEncoder(), said = (what: string, b: Uint8Array) => { const w = label.encode(`wildbeat ${what} `), out = new Uint8Array(w.length + b.length); out.set(w); out.set(b, w.length); return out; };
  const now = () => Math.floor(Date.now() / 1000), equal = (a: Uint8Array, b: Uint8Array) => a.every((v, i) => v === b[i]), bytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], v => parseInt(v, 16));
  /** Pledges of others by the id of this visit, and with which number of mine I have pledged to whom. */
  const held = new Map<string, Bytes>(), given = new Map<string, number>(), closed = new Set<Bytes>(), settled = new Set<number>();
  type Place = { x: number; y: number; z: number; part: number; at: number };
  let me: Bytes | null = null, waiting: DataView<ArrayBuffer>[] = [], back: Place | null = null, newest: Place | null = null, again = false, does = { lost() {}, won(_who: number, _level: number) {}, hurt: (_part: number) => false };
  // The device remembers when he last fought, so that a page that is loaded again waits for what the others say about it.
  const KEEP = 'wildbeat.fight'; let left = false, told = -1, marked = 0, game = ''; try { const [at, where = ''] = (Saved.get(KEEP) ?? '').split(' '); marked = Number(at) || 0; game = where; left = Date.now() - marked < FRESH * 1000; } catch { /* Then he is not waited for. */ }
  const written = async (his: Bytes, end: Bytes) => { const sign = await Player.sign(said('end', end.slice(0, BODY))); if (!sign || closed.has(his) && end[HEAD] === GOES_ON) return null; end.set(sign, BODY); return end; };

  setInterval(() => {
    // His newest stone has to be there first, so that nothing counts twice or for an older state.
    if (!waiting.length || !Chain.settled) return; const all = waiting; waiting = [];
    for (const e of all) {
      const number = e.getUint32(2 * KEY, true); if (number < Chain.number || settled.has(number)) continue; settled.add(number); back = null;
      if (e.getUint8(HEAD) === LOST) does.lost(); else does.won(Beast.of(e.getUint8(HEAD + 6), e.getUint32(HEAD + 1, true)), e.getUint8(HEAD + 5));
    }
  }, 500);

  return {
    GOES_ON, LOST, WON, OVER, KIND,
    /** What the page does when a fight he had left has ended for him, and when one still goes on and only this part of his health is left. `hurt` tells whether he is in the world already. */
    on(f: typeof does) { does = f; },
    /** For somebody he fights: sent directly, once, and again when there is a newer stone. */
    async give(id: string, his: string) {
      if (Date.now() - marked > 1000) { marked = Date.now(); game = Together.game; try { Saved.set(KEEP, `${marked} ${game}`); } catch { /* As above. */ } }
      const number = Chain.number; if (given.get(id) === number) return null; given.set(id, number); me ??= await Player.open(); if (!me) return null;
      const b = new Uint8Array(1 + 8 + 64), front = new Uint8Array(FRONT), look = new DataView(front.buffer); front.set(me); front.set(bytes(his), KEY); look.setUint32(2 * KEY, number, true); look.setUint32(2 * KEY + 4, now(), true);
      const sign = await Player.sign(said('fight', front)); if (!sign) return null; b[0] = KIND; b.set(front.subarray(2 * KEY), 1); b.set(sign, 9); return b;
    },
    async take(id: string, his: string, b: Bytes) {
      me ??= await Player.open(); if (b.length !== 73 || !me) return; const p = new Uint8Array(HEAD); p.set(bytes(his)); p.set(me, KEY); p.set(b.subarray(1), 2 * KEY);
      if (await Player.signed(p.slice(0, KEY), said('fight', p.subarray(0, FRONT)), p.slice(FRONT))) held.set(id, p);
    },
    of: (id: string) => held.get(id),
    /** Writes under a pledge how it stands or has ended: for a win which creature and which level he has beaten, else 0. */
    async write(his: Bytes, what: number, who: number, level: number, at: ArrayLike<number>, part: number) {
      if (closed.has(his)) return null; if (what === LOST || what === WON) closed.add(his); const end = new Uint8Array(LONG), to = new DataView(end.buffer); end.set(his); end[HEAD] = what; to.setUint32(HEAD + 1, Beast.seed(who), true); end[HEAD + 5] = level; end[HEAD + 6] = Beast.species(who); to.setUint32(HEAD + 7, now(), true);
      for (let i = 0; i < 3; i++) to.setInt32(HEAD + 11 + 4 * i, Math.round(at[i] * 100), true); end[HEAD + 23] = Math.max(1, Math.round(part * 255)); return written(his, end);
    },
    /** Both signatures are right. */
    async good(e: Bytes) {
      return e.length === LONG && !equal(e.subarray(0, KEY), e.subarray(KEY, 2 * KEY)) && await Player.signed(e.slice(0, KEY), said('fight', e.subarray(0, FRONT)), e.slice(FRONT, HEAD)) && await Player.signed(e.slice(KEY, 2 * KEY), said('end', e.subarray(0, BODY)), e.slice(BODY));
    },
    /** The network has found how a fight of his stands that he had left. */
    ended(e: Bytes) {
      const v = new DataView(e.buffer, e.byteOffset, e.length); told = e[HEAD]; if (e[HEAD] !== GOES_ON) { waiting.push(v); return; }
      if (v.getUint32(2 * KEY, true) < Chain.number || Math.abs(now() - v.getUint32(HEAD + 7, true)) > 600) return;
      const [x, y, z] = [0, 1, 2].map(i => v.getInt32(HEAD + 11 + 4 * i, true) / 100); const there = { x, y, z, part: e[HEAD + 23] / 255, at: performance.now() }; newest = there;
      if (does.hurt(there.part) || again) return; back = there;
    },
    /** Where the computer has flown him by now. */
    get newest(): Place | null { return newest; },
    /** The fight that waits for him, as long as it is news. */
    get back() { return back && performance.now() - back.at < FRESH * 1000 ? back : null; },
    /** Whether the page was closed in a fight a moment ago, until it is known how that stands, and what the others have told of it, -1 for nothing yet. */
    get left() { return left; }, set left(on: boolean) { left = on; }, get told() { return told; },
    /** In which game that was. */
    get game() { return game; },
    /** He leaves the others without closing the page. Coming back is then the same as after loading it again. */
    away() { left = Date.now() - marked < FRESH * 1000; told = -1; again = false; back = newest = null; given.clear(); },
    /** He comes into the world here. Back in his fight he has only the part of his health that was left, elsewhere all of it. */
    returned(x: number, z: number) { const b = this.back; if (!b || Math.hypot(b.x - x, b.z - z) > 200) return 1; back = null; again = true; return b.part; },
  };
})();
