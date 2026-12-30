// The things of Voltwood one at a time: has versions of the assets in biomes/voltwood/gallery.blood carved and says where
// their parts stand. Used by the page of one asset (assets.ts) and by the live tiles of the index (tiles.ts).

/** One line of ASSETS. */
interface Asset { id: number; word: string; name: string; wide: number; tall: number; how: string; own: number[] }
/** One version of an asset. `r`, `lo` and `hi` are its reach sideways and up, guessed until it has been carved. */
interface Piece { asset: Asset; number: number; forms: Forest.Form[]; slot: number; r: number; lo: number; hi: number; triangles: number; seen: number; stand?: Forest.Standing; isle?: Isle }
interface Isle { x: number; y: number; z: number; x0: number; z0: number; x1: number; z1: number; props: Forest.Standing[]; tiles: Map<string, Forest.Form> }
type Pieces = ReturnType<typeof Pieces>;

const Pieces = (host: Forest.Workshop) => {
  type Form = Forest.Form;
  type Stand = (p: Forest.Standing) => void;
  const TILE = 16, kept = new Map<string, Piece>(), forms = new Map<string, Form>();
  let frame = 0;

  const at = host.alloc<Uint8Array>(8192), n = host.x.voltwood_assets(at, 8192);
  const assets: Asset[] = new TextDecoder().decode(new Uint8Array(host.x.memory.buffer, at, n)).trim().split('\n').map(line => {
    const [id, word, name, wide, tall, how, own] = line.split('|');
    return { id: +id, word, name, wide: +wide, tall: +tall, how, own: own ? own.split(',').map(Number) : [] };
  });
  const ground: Asset = { id: 0, word: '', name: '', wide: 1, tall: 0, how: 'tile', own: [] };

  const order = (k: string, gallery: number[], rank: number, shape?: number): Form => {
    const f: Form = { k, gallery, shape, lod: gallery[2], state: 0, rank, shown: 0, l: gallery[2], tx: gallery[3], tz: gallery[4], d: 0 };
    forms.set(k, f); host.errands.push(f); return f;
  };
  const drop = (f: Form) => {
    const at = host.errands.indexOf(f); if (at >= 0) host.errands.splice(at, 1);
    if (f.state === 2) host.discard(f);
    f.state = 3; forms.delete(f.k);
  };
  const isleOf = (a: Asset, number: number): Isle | undefined => {
    const { x } = host, at = host.alloc<Float64Array>(56 * 60);
    if (!x.voltwood_isle(at, 7, a.id, number)) return;
    const [mx, y, mz, x0, z0, x1, z1] = new Float64Array(x.memory.buffer, at, 7);
    const n = x.voltwood_isle_props(at, 7 * 60, a.id, number), f = new Float64Array(x.memory.buffer, at, n * 7), props: Forest.Standing[] = [];
    for (let i = 0; i < n; i++) { const [px, py, pz, shape, turn, size, beat] = f.subarray(i * 7, i * 7 + 7); props.push({ x: px, y: py, z: pz, shape, c: Math.cos(turn), s: Math.sin(turn), size, beat }); }
    x.blood_free(at, 56 * 60);
    return { x: mx, y, z: mz, x0, z0, x1, z1, props, tiles: new Map() };
  };
  /** One version. It comes in a form for each distance, or in one alone: 0 has everything, 3 is the simplest. */
  const grow = (a: Asset, number: number, alone?: number): Piece => {
    const k = [a.id, number, alone ?? ''].join('/'); let p = kept.get(k);
    if (!p) {
      kept.set(k, p = { asset: a, number, forms: [], slot: -1, r: a.wide / 2, lo: 0, hi: a.tall, triangles: 0, seen: 0 });
      if (a.how === 'isle') {
        const i = p.isle = isleOf(a, number);
        if (i) { p.r = Math.max(Math.hypot(i.x1 - i.x0, i.z1 - i.z0) * .42, 8); p.lo = -14; p.hi = Math.max(4, ...i.props.map(q => host.reach[q.shape][1] * q.size * .9)); }
      } else {
        let slot = host.shapes.findIndex(s => !s); if (slot < 0) slot = host.shapes.length;
        const own = /^\d/.test(a.how); p.slot = slot;
        // A shared shape has four forms, for four distances. What is part of the ground comes in one here.
        p.forms = own && alone === undefined ? [0, 1, 2, 3].map(lod => order(k + '/' + lod, [a.id, number, lod, 0, 0], -lod, slot)) : Array(4).fill(order(k, [a.id, number, alone ?? 0, 0, 0], -5, slot));
        host.shapes[slot] = p.forms;
        host.reach[slot] = [p.r, p.hi, own ? host.reach[+a.how][2] : 1e9];
        // Below zero, the beat says that it is part of the ground: the shaders tell the two apart by it.
        p.stand = { shape: slot, x: 0, y: 0, z: 0, c: 1, s: 0, size: 1, beat: own ? .3 : -1 };
      }
    }
    p.seen = frame; return p;
  };
  const tidy = () => {
    const old = [...kept].filter(([, p]) => p.seen < frame).sort((a, b) => a[1].seen - b[1].seen);
    for (const [k, p] of old.slice(0, Math.max(0, kept.size - 40))) {
      kept.delete(k); new Set(p.forms).forEach(drop); p.isle?.tiles.forEach(drop);
      if (p.slot >= 0) delete host.shapes[p.slot];
    }
  };
  /** Something ordered here is carved. False when it is too large. */
  const arrive = (m: Forest.Carved) => {
    const f = forms.get(m.key); if (!f) return true;
    if (m.failed) { f.state = 3; return false; }
    host.settle(f, m);
    const p = f.shape === undefined ? undefined : [...kept.values()].find(p => p.slot === f.shape); if (!p) return true;
    const v = new Float32Array(m.out), best = p.forms[0] === f; let far = 0;
    for (let i = 0; i < v.length; i += 7) far = Math.max(far, v[i] * v[i] + v[i + 2] * v[i + 2]);
    if (best || !p.triangles) { p.r = Math.sqrt(far); p.lo = m.lo; p.hi = m.hi; host.reach[p.slot][0] = p.r; host.reach[p.slot][1] = p.hi; }
    if (best) p.triangles = (f.solid! + f.leaves! + f.water! + f.sheets!) / 3;
    return true;
  };

  /** An island in squares of the forest, near ones finer than far ones by the forest's own rule. */
  const land = (p: Piece, i: Isle, x: number, y: number, z: number, eye: Forest.Camera, from: number, stand: Stand, chosen: Set<Form>) => {
    const dx = x - i.x, dy = y - i.y, dz = z - i.z; let there = true;
    const tile = (l: number, tx: number, tz: number) => {
      const k = [p.asset.id, p.number, l, tx, tz].join('/'); let f = i.tiles.get(k);
      if (!f) i.tiles.set(k, f = order('isle/' + k, [p.asset.id, p.number, l, tx, tz], -l * 1e4));
      Object.assign(f, { dx, dy, dz }); return f;
    };
    const covers = (l: number, tx: number, tz: number) => { const w = TILE * 2 ** l; return (tx + 1) * w > i.x0 - 3 && tx * w < i.x1 + 3 && (tz + 1) * w > i.z0 - 3 && tz * w < i.z1 + 3; };
    const pick = (l: number, tx: number, tz: number) => {
      const f = tile(l, tx, tz); if (f.state !== 2) { there = false; return; }
      const w = TILE * 2 ** l, a = tx * w + dx - eye.x, b = tz * w + dz - eye.z;
      f.d = Math.hypot(Math.max(a, 0, -(a + w)), Math.max(b, 0, -(b + w)), Math.max(0, eye.y - y - 25));
      if (l > 0 && f.d < w * 1.05 * window.voltwood!.Q.detail) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([p, q]) => [tx * 2 + p, tz * 2 + q]).filter(([p, q]) => covers(l - 1, p, q));
        if (kids.map(([p, q]) => tile(l - 1, p, q)).every(q => q.state === 2)) { kids.forEach(([p, q]) => pick(l - 1, p, q)); return; }
      }
      chosen.add(f);
    };
    const w = TILE * 4;
    for (let tz = Math.floor((i.z0 - 3) / w); tz * w < i.z1 + 3; tz++) for (let tx = Math.floor((i.x0 - 3) / w); tx * w < i.x1 + 3; tx++) pick(2, tx, tz);
    i.props.forEach((q, n) => {
      for (const f of host.shapes[q.shape]) if (f.lod >= from && !f.state && !host.errands.includes(f)) host.errands.push(f);
      if (host.shapes[q.shape][3].state !== 2) there = false;
      stand(Object.assign(standing(i, n), { x: q.x + dx, y: q.y + dy, z: q.z + dz }));
    });
    return there;
  };
  const moved = new WeakMap<Isle, Forest.Standing[]>();
  // The host remembers on each standing thing which form it is in, so it has to stay the same object.
  const standing = (i: Isle, n: number) => { let m = moved.get(i); if (!m) moved.set(i, m = i.props.map(p => ({ ...p }))); return m[n]; };

  /** Puts a version somewhere for one picture and says whether all of it is there. On an island, nothing finer than `from` is asked for. */
  const put = (p: Piece, x: number, y: number, z: number, eye: Forest.Camera, stand: Stand, chosen: Set<Form>, from = 0) => {
    p.seen = frame;
    if (p.isle) return land(p, p.isle, x, y, z, eye, from, stand, chosen);
    if (!p.stand) return false;
    stand(Object.assign(p.stand, { x, y, z }));
    const there = p.forms.some(f => f.state === 2); if (p.asset.how === 'hang') return there;
    // Everything else stands on a piece of ground, as wide as it needs.
    if (!there) return false;
    const under = grow(ground, Math.max(2, Math.round(p.r * 112)));
    stand({ ...under.stand!, x, y, z });
    return under.forms[0].state === 2;
  };

  return {
    assets, grow, arrive, put,
    /** Called once for each picture. */
    begin() { frame++; if (frame % 120 === 0) tidy(); },
    get growing() { return host.errands.length > 0 || [...forms.values()].some(f => f.state === 1); },
  };
};
