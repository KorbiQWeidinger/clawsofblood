// Fights between players. What one does to the other is calculated in play/rivals.blood, each on his own device. This file
// carries it: it tells the others what he has done, hands on what they have told, and sees to it that nobody gets out of a
// fight by leaving. Then the computer goes on in his place here (`play_haunt`), and how it ends is written under his
// pledge (pledge.ts).

/** Another player as he is drawn: who he is on this visit, how he looks, where he is from the camera, and how he stands in a fight. */
type Rival = { id: string; who: number; seed: number; level: number; health: number; since: number; charge: number; gone: number; stun: number; form: number; met: number; slipped: number; /** His health and what the last attack took from it, as numbers to show. */ points: number; took: number; numbers: Float32Array; at: Float32Array; place: ArrayLike<number> };

const Duels = (x: PlayModule, flock: bigint, others: bigint, room: <A>(bytes: number) => At<A>, does: { /** `who` is the creature that was beaten, see `Beast`. */ won(who: number, level: number, place: ArrayLike<number>): void; me(): { who: number; level: number } }) => {
  // The others give somebody up after two and a half seconds of silence. A device that slept that long was away itself.
  const WORDS = 7, SLEPT = 2, CLOSE = 150, CALM = 5, SECOND = 1000;
  const wordsAt = room<Uint32Array>(WORDS * 4), numbersAt = room<Float64Array>(48 * 8), hex = (low: number, high: number) => (BigInt(low) | BigInt(high) << 32n).toString(16).padStart(16, '0');
  type Ghosted = { pledge: ReturnType<typeof Pledge.of>; level: number; told: number };
  const ghosts = new Map<number, Ghosted>(); let last = 0, asked = 0, away = 0;
  const judge = (g: Ghosted, what: number, look: number, level: number, at: ArrayLike<number>, part: number) => { if (g.pledge) void Pledge.write(g.pledge, what, look, level, at, part).then(e => { if (e) Together.judge(e); }); };
  return {
    /** Before the others move: what each of them has done since the last picture, and what he has done himself. */
    talk(id: bigint, rivals: readonly Rival[]) {
      if (Together.on) x.play_number(id, Number(BigInt('0x' + Together.me) & 0xffffffffn));
      while (x.play_deed(id, wordsAt, WORDS)) Together.did(new Uint32Array(x.memory.buffer as ArrayBuffer, wordsAt, WORDS).slice());
      for (const d of Together.deeds()) {
        if (d.words.length < WORDS) continue; new Uint32Array(x.memory.buffer, wordsAt, WORDS).set(d.words.subarray(0, WORDS)); const n = BigInt('0x' + d.id);
        if (!x.play_others_deed(others, id, Number(n & 0xffffffffn), Number(n >> 32n), wordsAt, WORDS)) continue;
        const r = rivals.find(r => r.id === d.id); if (r) does.won(Beast.of(Forms.species(r.form), r.seed), r.level, r.place);
      }
    },
    /** After that: pledges, and those who have left a fight. */
    watch(id: bigint, rivals: readonly Rival[]) {
      const now = performance.now(), slept = now - last > SLEPT * SECOND; last = now; if (slept || !navigator.onLine || !Together.on) away = now;
      while (x.play_haunt(flock, others, now - away < SLEPT * SECOND ? 0 : 1, numbersAt, 3, wordsAt, 1)) {
        const [low, high, level] = new Float64Array(x.memory.buffer, numbersAt, 3), [look] = new Uint32Array(x.memory.buffer, wordsAt, 1); ghosts.set(look, { pledge: Pledge.of(hex(low, high)), level, told: 0 });
      }
      for (const [look, g] of ghosts) {
        // Whoever has just fallen is told of by `fell`.
        if (!x.play_haunted(flock, id, look, numbersAt, 6)) { judge(g, Pledge.OVER, 0, 0, [0, 0, 0], 1); ghosts.delete(look); continue; }
        const at = new Float64Array(x.memory.buffer, numbersAt, 6).slice(), [a, b, c, part, idle, beaten] = at, me = does.me();
        const back = rivals.some(r => r.seed === look && r.gone < 0 && Math.hypot(r.place[0] - a, r.place[1] - b, r.place[2] - c) < CLOSE);
        if (beaten) judge(g, Pledge.WON, me.who, me.level, at, part);
        else if (back || idle > CALM) judge(g, Pledge.OVER, 0, 0, at, part);
        else { if (now - g.told > SECOND && part > 0) { g.told = now; judge(g, Pledge.GOES_ON, 0, 0, at, part); } continue; }
        x.play_unhaunt(flock, look); ghosts.delete(look);
      }
      if (now - asked < SECOND / 2) return; asked = now; const n = x.play_others_foes(others, numbersAt, 48), foes = new Float64Array(x.memory.buffer, numbersAt, n * 2).slice(); for (let i = 0; i < n; i++) Together.pledge(hex(foes[2 * i], foes[2 * i + 1]));
    },
    /** Those for whom the computer goes on here, for when this page is loaded again, and back again after that. */
    saved: (): Ghost[] => [...ghosts].map(([look, g]) => ({ look, level: g.level, pledge: g.pledge ? btoa(String.fromCharCode(...g.pledge)) : '' })),
    again(all: readonly Ghost[]) { for (const g of all) { let pledge: Ghosted['pledge']; try { pledge = g.pledge ? Uint8Array.from(atob(g.pledge), c => c.charCodeAt(0)) : undefined; } catch { /* Damaged: he fights on, but nobody hears of it. */ } ghosts.set(g.look, { pledge, level: g.level, told: 0 }); } },
    /** One of the wild ones has fallen. If he stood for somebody who has left, that one has lost, and it says true. */
    fell(look: number, place: ArrayLike<number>) { const g = ghosts.get(look); if (!g) return false; ghosts.delete(look); judge(g, Pledge.LOST, 0, 0, place, 0); return true; },
  };
};
