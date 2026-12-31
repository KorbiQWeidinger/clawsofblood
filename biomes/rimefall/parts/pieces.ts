// The things of Rimefall one at a time: versions of the assets in biomes/rimefall/gallery.blood, and what a picture of them
// holds. Used by the page of one asset (assets.ts) and by the live tiles of the index (tiles.ts).

declare namespace Rime {
  /** One line of ASSETS. */
  interface Asset { id: number; word: string; name: string; wide: number; tall: number; how: string; own: number[] }
  /** One version of an asset. `r`, `lo` and `hi` are its reach sideways and up, guessed until it is there. */
  interface Piece { asset: Asset; number: number; shape: number; r: number; lo: number; hi: number; triangles: number; isle?: { x: number; z: number; far: number; yaw: number } }
  type Pieces = ReturnType<typeof RimePieces>;
}

const RimePieces = (world: Rime.World) => {
  const x = world.module, at = world.alloc<Uint8Array>(8192), n = x.rimefall_assets(at, 8192);
  const assets: Rime.Asset[] = new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, n)).trim().split('\n').map(line => {
    const [id, word, name, wide, tall, how, own] = line.split('|');
    return { id: +id, word, name, wide: +wide, tall: +tall, how, own: own.split(',').map(Number) };
  });
  const kept = new Map<string, Rime.Piece>(), isleAt = world.alloc<Float64Array>(40);
  const grow = (asset: Rime.Asset, number: number): Rime.Piece => {
    const k = `${asset.id}/${number}`; let p = kept.get(k);
    if (!p) {
      kept.set(k, p = { asset, number, shape: asset.id * 10000 + number, r: asset.wide / 2, lo: 0, hi: asset.tall, triangles: 0 });
      if (asset.how === 'isle') {
        x.rimefall_isle(isleAt, 5, number); const [ix, iz, far, top, yaw] = new Float64Array(x.memory.buffer, isleAt, 5);
        Object.assign(p, { isle: { x: ix, z: iz, far, yaw }, r: far, lo: -6.5, hi: top });
      }
    }
    return p;
  };
  /** Asks for the form `lod` of a version and says whether it is there. */
  const measure = (p: Rime.Piece, lod: number) => {
    if (p.isle) return world.whole;
    const f = world.form(p.shape, lod); if (f.state !== 2) return false;
    p.r = f.reach; p.lo = f.lo; p.hi = f.hi; if (!lod) p.triangles = f.solid / 3; return true;
  };
  return { assets, grow, measure };
};
