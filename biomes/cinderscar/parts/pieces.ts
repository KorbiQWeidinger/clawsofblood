// The things of Cinderscar one at a time: has versions of the assets in biomes/cinderscar/gallery.blood carved and says where they
// stand. Used by the page of one asset (assets.ts) and by the live tiles of the index (tiles.ts).

/** What `Cinderscar` needs beside a canvas, and what a page with assets gets back. */
interface Window { CinderscarPieces: (o: Omit<Cinder.Options, 'plan' | 'alone'>) => Promise<Cinder.Workshop> }
declare namespace Cinder {
  /** One line of ASSETS. */
  interface Asset { id: number; word: string; name: string; wide: number; tall: number; how: string; own: number[] }
  /** One version of an asset. `r`, `lo` and `hi` are its reach sideways, down and up, guessed until it has been carved. */
  interface Piece { asset: Asset; number: number; forms: Form[]; slot: number; seen: number; stand: Standing; readonly r: number; readonly lo: number; readonly hi: number; readonly there: boolean }
  interface Workshop {
    world: World; assets: Asset[];
    /** One version, in a form for each distance; with `alone` only that form, 0 having everything and 3 being the simplest. */
    grow(a: Asset, number: number, alone?: number): Piece;
    /** What the next picture shows and where. */
    shown: { p: Piece; x: number; y: number; z: number }[];
  }
}

window.CinderscarPieces = async o => {
  const shown: Cinder.Workshop['shown'] = [], kept = new Map<string, Cinder.Piece>(); let frame = 0;
  const world = await window.Cinderscar({ ...o, alone: true, plan(stand) {
    frame++;
    for (const { p, x, y, z } of shown) {
      p.seen = frame; stand(Object.assign(p.stand, { x, y, z }));
      // What is part of the ground stands on a few columns, as wide as it needs.
      if (p.asset.how === 'tile' && p.there) { const under = grow(ground, Math.max(60, Math.round(p.r * 130))); under.seen = frame; stand(Object.assign(under.stand, { x, y, z })); }
      // Whatever has a number from 100 on is only smoke, see place.blood.
      if (p.asset.word === 'vent' && p.there) stand({ shape: 115, x, y: y + p.hi * .8, z, c: 1, s: 0, size: 1, beat: .3 });
    }
    if (frame % 120 === 0) tidy();
  } });
  const { x } = world, at = world.alloc<Uint8Array>(8192), n = x.cinderscar_assets(at, 8192);
  const assets = new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, n)).trim().split('\n').map((line): Cinder.Asset => {
    const [id, word, name, wide, tall, how, own] = line.split('|'); return { id: +id, word, name, wide: +wide, tall: +tall, how, own: own ? own.split(',').map(Number) : [] };
  });
  const ground: Cinder.Asset = { id: 0, word: '', name: '', wide: 1, tall: 0, how: 'ground', own: [] };

  const grow = (a: Cinder.Asset, number: number, alone?: number): Cinder.Piece => {
    const k = [a.id, number, alone ?? ''].join('/'), had = kept.get(k); if (had) return had;
    let slot = world.shapes.findIndex(s => !s); if (slot < 0) slot = world.shapes.length;
    const order = (lod: number) => world.order(`${k}/${lod}`, 'gallery', [a.id, number, lod], -lod), forms = a.how === 'shape' && alone === undefined ? [0, 1, 2, 3].map(order) : Array<Cinder.Form>(4).fill(order(alone ?? 0));
    world.shapes[slot] = forms; world.reach[slot] = [0, 0, forms[0] === forms[1] ? 1e9 : Math.max(a.wide, a.tall) * 3];
    const best = () => forms.find(f => f.state === 2);
    const p: Cinder.Piece = { asset: a, number, forms, slot, seen: frame, stand: { shape: slot, x: 0, y: 0, z: 0, c: 1, s: 0, size: 1, beat: a.how === 'shape' ? .3 : -1 }, get r() { return best()?.far ?? a.wide / 2; }, get lo() { return best()?.lo ?? 0; }, get hi() { return best()?.hi ?? a.tall; }, get there() { return !!best(); } };
    kept.set(k, p); return p;
  };
  const tidy = () => { for (const [k, p] of [...kept].filter(([, p]) => p.seen < frame - 60).sort((a, b) => a[1].seen - b[1].seen).slice(0, Math.max(0, kept.size - 60))) { kept.delete(k); new Set(p.forms).forEach(world.drop); delete world.shapes[p.slot]; } };
  return { world, assets, grow, shown };
};
