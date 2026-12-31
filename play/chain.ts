// What the player has reached, so that nobody can simply write himself a level. Every few seconds in which something has
// changed, the page writes a stone: all of it, numbered, with the mark of the stone before, signed by the player. It counts
// only once other players have signed it too, and they do that only if it can honestly follow the one before. The newest
// finished stone lies on this device and with many other players. Who asks whom and who keeps what is in net/keep.blood;
// this file writes, signs and checks. What it can't prevent is in docs/together.md.
const Chain = (() => {
  type Bytes = Uint8Array<ArrayBuffer>;
  type Stone = { key: Bytes; number: number; time: number; before: Bytes; note: number[]; whole: Bytes; body: number; by: { key: Bytes; sign: Bytes }[] };
  /** What the network lends. */
  type Net = { name(key: Bytes, login: number, oath: Bytes): void; own(stone: Bytes): void; lay(last: Bytes, fresh: Bytes, mark: Bytes): void; trust(from: bigint, message: Bytes, mark: Bytes): void; send(to: bigint, message: Bytes): void; links(): number };
  const KEEP = 'wildbeat.chain', LOGIN = 'wildbeat.login', KEY = 32, SIGN = 64, MARK = 16, HEAD = 1 + KEY + 8 + MARK + 2, NONE = new Uint8Array(0);
  const STONE = 9, CRY = 10, TALE = 11, VOUCH = 13, CHECK = 9, SIGNS = 10, MINE = 11, ELSEWHERE = 12, ENDED = 14, END = 16;
  // Clocks may differ by ten minutes. However long nobody has seen him, he can't have done more than an hour's work.
  const CLOCK = 600, LONGEST = 3600, SETTLED = 8, PAUSE = 8, GIVEN_UP = 500;
  const now = () => Math.floor(Date.now() / 1000), label = new TextEncoder(), equal = (a: ArrayLike<number>, b: ArrayLike<number>) => a.length === b.length && Array.prototype.every.call(a, (v, i) => v === b[i]);
  const join = (...all: ArrayLike<number>[]) => { const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of all) { out.set(a, at); at += a.length; } return out; };
  const said = (what: string, ...all: ArrayLike<number>[]) => join(label.encode(`wildbeat ${what} `), ...all);
  const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };

  // A note is whole numbers. Each takes seven bits a byte, the lowest first.
  const write = (note: number[]) => { const out: number[] = []; for (let n of note) { if (!Number.isSafeInteger(n) || n < 0) return null; for (; n > 127; n = Math.floor(n / 128)) out.push(n % 128 | 128); out.push(n); } return out.length <= 7800 ? out : null; };
  const read = (b: Bytes) => { const out: number[] = []; let n = 0, by = 1; for (const v of b) { n += (v & 127) * by; by *= 128; if (v < 128) { out.push(n); n = 0; by = 1; } } return out; };

  // The bytes of a stone are laid out in `read_stone` of net/keep.blood.
  const open = (whole: Bytes): Stone | null => {
    if (whole.length < HEAD + SIGN + 1 || whole[0] !== 1) return null; const look = new DataView(whole.buffer, whole.byteOffset), body = HEAD + look.getUint16(HEAD - 2, true), rest = body + SIGN + 1, by = [];
    if (whole.length !== rest + whole[rest - 1] * (KEY + SIGN)) return null;
    for (let i = rest; i < whole.length; i += KEY + SIGN) by.push({ key: whole.slice(i, i + KEY), sign: whole.slice(i + KEY, i + KEY + SIGN) });
    return { key: whole.slice(1, 1 + KEY), number: look.getUint32(1 + KEY, true), time: look.getUint32(5 + KEY, true), before: whole.slice(9 + KEY, 9 + KEY + MARK), note: read(whole.slice(HEAD, body)), whole, body, by };
  };
  /** What the others sign: the stone with its owner's signature. Its first bytes are the mark. */
  const print = async (s: Stone) => new Uint8Array(await crypto.subtle.digest('SHA-256', s.whole.slice(0, s.body + SIGN)));
  const byOwner = (s: Stone) => Player.signed(s.key, said('stone', s.whole.subarray(0, s.body)), s.whole.slice(s.body, s.body + SIGN));
  /** Every signature is right, and at least one is somebody else's. */
  const good = async (s: Stone | null) => {
    if (!s || !s.by.length || s.time > now() + CLOCK || !await byOwner(s)) return false; const p = await print(s), seen = [s.key];
    for (const b of s.by) { if (seen.some(k => equal(k, b.key)) || !await Player.signed(b.key, said('vouch', p), b.sign)) return false; seen.push(b.key); }
    return true;
  };

  let net: Net | null = null, me: Bytes | null = null, login = 0, last: Stone | null = null, laid: { print: Bytes; at: number; ask: Bytes } | null = null, first: number[] | null = null, give = false, since = 0, waiting = 0, begun = Infinity;
  const real = WILD && location.hash !== '#hold' && !Collection.trial;
  const keep = (s: Stone) => { last = s; laid = null; Helper.keep(s.whole, Together.total < FEW); try { Saved.set(KEEP, btoa(String.fromCharCode(...s.whole))); } catch { /* The others have it. */ } };
  // What the device has from last time counts right away, also without anybody else.
  const had = (async () => {
    me = await Player.open(); if (!me || !real) { const c = Collection.carried(0); if (c) Collection.take(c.note); return; }
    try { const s = open(Uint8Array.from(atob(Saved.get(KEEP) ?? ''), c => c.charCodeAt(0))); if (s && equal(s.key, me) && await good(s) && s.number > ((last as Stone | null)?.number ?? 0)) { last = s; give = true; } } catch { /* Nothing there, or damaged. */ }
    const c = Collection.carried(last?.number ?? 0); if (c) { give = false; if (!last && Array.isArray(c.first)) first = c.first; Collection.take(c.note); } else if (give) { give = false; Collection.take(last!.note); }
  })();

  /** What a message has to fulfil before the rules may act on it. The mark is that of a stone to vouch for. */
  const check = async (b: Bytes): Promise<Bytes | null> => {
    if (b[0] === STONE) return await good(open(b.slice(2))) ? NONE : null;
    if (b[0] === TALE) return await good(open(b.slice(9))) ? NONE : null;
    if (b[0] === CRY) return await Player.signed(b.slice(10, 10 + KEY), said('login', b.subarray(42, 50)), b.slice(50)) ? NONE : null;
    if (b[0] === END) return await Pledge.good(b.slice(10)) ? NONE : null;
    if (b[0] === VOUCH) return laid && await Player.signed(b.slice(1 + MARK, 1 + MARK + KEY), said('vouch', laid.print), b.slice(1 + MARK + KEY)) ? NONE : null;
    // What is left is somebody who asks me to vouch: the stone he has, if any, and the new one.
    const long = b[1] | b[2] << 8, old = long ? open(b.slice(3, 3 + long)) : null, s = open(b.slice(3 + long));
    if (!s || long && !old || Math.abs(s.time - now()) > CLOCK || !await byOwner(s)) return null;
    if (old ? !await good(old) || !equal(s.before, (await print(old)).subarray(0, MARK)) : s.before.some(v => v)) return null;
    return Collection.fair(old?.note ?? [], s.note, old ? Math.min(s.time - old.time, LONGEST) : 0, old?.time ?? 0, s.time) ? (await print(s)).slice(0, MARK) : null;
  };

  const lay = async () => {
    const n = net, note = Collection.note(); if (!n || !me || laid || since < SETTLED || last && equal(last.note, note)) return;
    // Everybody's first stone is what he began with. What he has done since then follows from it.
    const next = last ? note : first!, bytes = write(next), time = now(), old = last;
    if (!bytes || old && !Collection.fair(old.note, next, Math.min(time - old.time, LONGEST), old.time, time)) return;
    since = SETTLED - PAUSE; const body = join([1], me, u32((old?.number ?? 0) + 1), u32(time), old ? (await print(old)).subarray(0, MARK) : new Uint8Array(MARK), [bytes.length & 255, bytes.length >> 8], bytes), sign = await Player.sign(said('stone', body)); if (!sign) return;
    const fresh = open(join(body, sign, [0]))!, p = await print(fresh); if (net !== n || last !== old || laid) return;
    const long = old?.whole.length ?? 0; laid = { print: p, at: performance.now(), ask: join([VOUCH, long & 255, long >> 8], old?.whole ?? NONE, fresh.whole) }; n.lay(old?.whole ?? NONE, fresh.whole, p.slice(0, MARK));
  };
  /** Whoever is nearly alone has nobody else to sign, and whoever has waited too long gets nothing from the others. */
  const FEW = 5, LATE = 20;
  if (real) setInterval(() => {
    if (laid && Helper.up && (Together.total < FEW || performance.now() - laid.at > LATE * 1000)) Helper.vouch(laid.ask);
    if (give && last) { give = false; Collection.take(last.note); return; }
    const note = Collection.note(); if (!note.length) return; first ??= note;
    since = net?.links() || Helper.up ? since + 1 : Math.min(since, 0); if (laid && performance.now() - laid.at > GIVEN_UP * 1000) laid = null; void lay();
  }, 1000);

  return {
    /** There is something that another code would take away. */
    get any() { return !!last; },
    /** The number of his newest stone, 0 without one, and whether the others have had the time to send him a newer one. */
    get number() { return last?.number ?? 0; }, /** When it was written, in seconds since 1970. */ get time() { return last?.time ?? 0; }, get settled() { return !!net && !give && performance.now() - begun > 3000; },
    /** What he began with, as long as he has no stone, and the moment from which on it is known what this device has. */
    get first() { return last ? null : first; }, had,
    /** The player is in the network now. */
    async begin(n: Net) {
      await had; if (!me || !real) return; let known = 0; try { known = Number(Saved.get(LOGIN)) || 0; } catch { /* Then the clock alone counts. */ }
      login = Math.max(Date.now(), known + 1); const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(login), true);
      const oath = await Player.sign(said('login', b)); if (!oath) return; net = n; begun = performance.now(); since = 0; laid = null; n.name(me, login, oath); if (last) n.own(last.whole);
    },
    end() { net = null; laid = null; },
    /** What the helper says: that it signs the new stone, or his newest one that it knows. */
    async helped(b: Bytes) {
      const n = net; if (!n || !me) return; if (b[0] === VOUCH) { if (await check(b) && net === n) n.trust(0n, b, NONE); return; }
      const s = open(b); if (s && equal(s.key, me) && s.number > (last?.number ?? 0) && await good(s) && net === n && s.number > (last?.number ?? 0)) { keep(s); give = true; n.own(s.whole); }
    },
    /** A task of the network that needs a key. False if it is none. */
    task(kind: number, to: bigint, b: Bytes) {
      const n = net; if (kind < CHECK || kind > ENDED) return false; if (!n) return true;
      if (kind === CHECK) {
        // Whoever sends more than can be checked is not heard.
        if (waiting < 400) { waiting++; void check(b).then(mark => { if (mark && net === n) n.trust(to, b, mark); }, () => {}).finally(() => { waiting--; }); }
      } else if (kind === SIGNS) {
        const s = open(b); if (s) void print(s).then(async p => { const sign = await Player.sign(said('vouch', p)); if (sign && net === n) n.send(to, join([VOUCH], p.subarray(0, MARK), me!, sign)); });
      } else if (kind === ELSEWHERE) {
        try { Saved.set(LOGIN, String(new DataView(b.buffer).getBigUint64(0, true))); } catch { /* The clock will do. */ }
        Together.stop(); Left.replace();
      } else if (kind === ENDED) Pledge.ended(b); else { const s = open(b); if (s && s.number > (last?.number ?? 0)) { keep(s); if (kind === MINE) give = true; } }
      return true;
    },
    /** Goes on as the player of these twelve words. False if they are not right. */
    async become(words: string) {
      const bits = await Twelve.read(words); if (!bits) return false;
      Player.become(bits); Saved.set(KEEP, ''); Saved.set(LOGIN, ''); Collection.forget(); Left.over(1); Account.known(); sessionStorage.clear(); location.reload(); return true;
    },
  };
})();
