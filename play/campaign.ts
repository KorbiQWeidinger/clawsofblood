// The campaign belongs to the account, so it goes on wherever the twelve words are used. This device keeps it and plays it
// without anybody, as before; the helper keeps a copy for the other devices. It is sealed with a key made from the same bits
// as the words, so the helper can't read it, and signed, so that nobody else can put something in its place. Nobody checks
// what is in it: it counts for nobody else. Other players never hear of it.
//
// Every copy has a number. Whoever saves says on which one he builds. When another device has gone on in the meantime the
// helper keeps what it has and gives it back: then this device takes it, or if both went on the player chooses.
const Campaign = (() => {
  type Bytes = Uint8Array<ArrayBuffer>;
  /** What is kept: the progress as in `Collection`, his name, and the species he has come across. */
  type Copy = { note: number[]; name: string; met: number[] };
  /** The copy this device and the helper had in common last, its number, and of which world it is. */
  type Common = { rev: number; note: string; name: string; world: string };
  const KEEP = 'wildbeat.campaign', KIND = 1, HEAD = 1 + 32 + 4 + 4, SIGN = 64, IV = 12, LATER = 60, PATIENCE = 4000, at = Helper.campaign, enc = new TextEncoder();
  const said = (b: Uint8Array) => { const w = enc.encode('wildbeat campaign '), out = new Uint8Array(w.length + b.length); out.set(w); out.set(b, w.length); return out; };
  const none = (): Common => ({ rev: 0, note: '[]', name: '', world: Saved.world });
  let common = none(); try { const c = JSON.parse(Saved.get(KEEP) || '{}') as Partial<Common>; if (Number.isInteger(c.rev) && typeof c.note === 'string' && typeof c.name === 'string' && c.world === Saved.world) common = c as Common; } catch { /* As on a new device. */ }
  const agree = (rev: number, c: Copy) => { common = { rev, note: JSON.stringify(c.note), name: c.name, world: Saved.world }; try { Saved.set(KEEP, JSON.stringify(common)); } catch { /* Asked again next time. */ } };
  const here = (): Copy => ({ note: Collection.alone, name: Player.name, met: Collection.met }), played = () => JSON.stringify(Collection.alone) !== common.note, changed = () => played() || Player.name !== common.name;

  let key: Promise<CryptoKey> | null = null, busy: Promise<boolean> | null = null, timer = 0, other = false, stopped = false;
  const sealed = async (c: Copy) => { const iv = crypto.getRandomValues(new Uint8Array(IV)), shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await (key ??= Player.seal('campaign')), enc.encode(JSON.stringify(c)))), out = new Uint8Array(IV + shut.length); out.set(iv); out.set(shut, IV); return out; };
  const open = async (b: Bytes): Promise<Copy | null> => {
    try {
      const c = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, IV) }, await (key ??= Player.seal('campaign')), b.slice(IV)))) as Copy, numbers = (a: unknown) => Array.isArray(a) && a.every(v => typeof v === 'number');
      return numbers(c.note) && numbers(c.met) && typeof c.name === 'string' ? c : null;
    } catch { return null; }
  };
  /** Asks the helper for its copy, or gives it a new one that builds on number `rev`. Returns what it has then, or null without a connection. `same` says whether that is the one it was given. */
  const ask = async (rev: number, copy: Copy | null): Promise<{ rev: number; blob: Bytes; same: boolean } | null> => {
    const me = await Player.open(); if (!me) return null; const blob = copy ? await sealed(copy) : new Uint8Array(0), b = new Uint8Array(HEAD + blob.length), look = new DataView(b.buffer);
    b[0] = copy ? KIND + 1 : KIND; b.set(me, 1); look.setUint32(33, Math.floor(Date.now() / 1000), true); look.setUint32(37, rev, true); b.set(blob, HEAD);
    const sign = await Player.sign(said(b)); if (!sign) return null; const whole = new Uint8Array(b.length + SIGN); whole.set(b); whole.set(sign, b.length);
    try {
      const r = await fetch(at, { method: 'POST', body: whole, keepalive: true, signal: AbortSignal.timeout(8000) }); if (!r.ok) return null;
      const got = new Uint8Array(await r.arrayBuffer()); if (got.length < 5) return null; return { same: got[0] === 1, rev: new DataView(got.buffer).getUint32(1, true), blob: got.slice(5) };
    } catch { return null; }
  };
  /** Both know other species and maybe another name. */
  const merged = (c: Copy): Copy => ({ note: c.note, name: Player.name && Player.name !== common.name ? Player.name : c.name || Player.name, met: [...new Set([...c.met, ...Collection.met])] });
  const takes = (rev: number, from: Copy) => { const c = merged(from); agree(rev, from); Player.name = c.name; for (const s of c.met) Collection.meet(s); Collection.adopt(c.note); Left.over(0); Account.named(); };
  /** He is in the campaign, so he is not asked anything before he is back at the title. */
  let inside = false, chosen: Promise<void> = Promise.resolve();
  const choose = (rev: number, copy: Copy) => {
    other = true; chosen = new Promise(done => { Account.choose(Collection.about(Collection.alone), Collection.about(copy.note), mine => { other = false; if (mine) { common = { ...common, rev }; void sync(); } else takes(rev, copy); done(); }); });
  };
  const turn = async (): Promise<boolean> => {
    if (Collection.sealed) return true;
    for (let tries = 0; tries < 3; tries++) {
      const had = here(), saves = changed() && (had.note.length > 0 || common.rev > 0), got = await ask(common.rev, tries || saves ? had : null); if (!got) return false;
      if (got.same) { agree(got.rev, had); return true; }
      if (got.rev === common.rev) { if (!changed() || !Collection.alone.length && !common.rev) return true; continue; }
      // The helper has less than this device knew of: it begins again with what is here.
      if (got.rev < common.rev || !got.blob.length) { common = { ...common, rev: got.rev }; continue; }
      const copy = await open(got.blob); if (!copy) return false; const same = JSON.stringify(copy.note) === JSON.stringify(Collection.alone);
      if (same || !played() || !Collection.alone.length) { takes(got.rev, copy); if (!changed()) return true; continue; }
      if (!inside) choose(got.rev, copy); return false;
    }
    return !changed();
  };
  const on = !!at && WILD && location.hash !== '#hold' && !Collection.trial;
  /** Brings both together. True once the helper has all that is here. */
  const sync = (): Promise<boolean> => { clearTimeout(timer); timer = 0; if (!on || stopped || other) return Promise.resolve(!on); return busy ??= turn().catch(e => { console.error('campaign', e); return false; }).finally(() => { busy = null; }); };
  const later = () => { if (on && !timer && changed()) timer = window.setTimeout(() => { timer = 0; void sync(); }, LATER * 1000); };
  let first: Promise<unknown> = Promise.resolve();
  return {
    /** The rules are there: asks what the other devices have done since. */
    begin() { if (!on) return; first = sync(); Collection.changed(later); document.addEventListener('visibilitychange', () => { if (!document.hidden || changed()) void sync(); }); },
    /** Before he goes in. It waits for an answer of his, but never long for the helper. */
    async enters() { await Promise.race([first, new Promise(f => setTimeout(f, PATIENCE))]); await chosen; inside = true; },
    left() { inside = false; void sync(); }, sync,
    /** Another account goes on here. The campaign stays with this one, so it has to be stored first; false when it can't be.
     *  With `along` it goes along with him, because he has never seen the words of this account. */
    async leaves(along: boolean) {
      if (!on) return true; if (!along && Collection.alone.length && !await sync()) return false;
      stopped = true; clearTimeout(timer); common = none(); Saved.set(KEEP, ''); if (!along) { Left.over(0); Collection.clear(); } return true;
    },
  };
})();
