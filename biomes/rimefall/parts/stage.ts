// What is Rimefall's own on the page that shows one of its assets, see biomes/parts/assets.ts. host.ts draws them.
(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, note = document.getElementById('note')!, YAW = 2.35;
  const world = await Rimefall(canvas, BASE, MARK), { assets, grow, measure } = RimePieces(world); let there = false;
  world.instant = true; (window as unknown as { rimefall: object }).rimefall = Object.assign(world, { ready: true });
  const page = AssetPage<Rime.Piece>({
    biome: 'Rimefall', land: 'fjord', cam: world.cam, uni: world.uni, angle: 27, assets, grow, yaw: YAW, tilt: () => .3,
    // Metres above the ice, also for the lowest row, so that everything is seen alone.
    level: half => 45 + half, reach: p => p.r, below: p => p.isle ? -p.lo : Math.max(p.r * .55, -p.lo),
    // Every fall is at one place only.
    home: p => p.isle && { x: p.isle.x, y: 0, z: p.isle.z }, single: a => a.how === 'isle', front: p => p.isle?.yaw,
    triangles: () => world.drawn.triangles, growing: () => !there,
    facts: (p, { count, metres }) => [...p.triangles ? [`${count(p.triangles)} for it alone, up close`, `${metres(p.hi)} tall`] : [], ...p.isle ? [`in the fjord at ${p.isle.x.toFixed(0)}, ${p.isle.z.toFixed(0)}`] : []],
  });
  /** Their front, where a den has its door, looks at the camera first. */
  const TURN = { c: Math.cos(.5 - YAW), s: Math.sin(.5 - YAW) };
  const scene = (): Rime.Scene => {
    const i = page.pieces[0]?.isle; if (i) return { cut: [i.x, i.z, i.far], fine: 4 };
    return { only: page.spots.flatMap(s => [{ shape: s.p.shape, x: s.x, y: s.y, z: s.z, ...TURN, size: 1, tint: .5 }, { shape: Math.max(20, Math.round(s.p.r * 112)), x: s.x, y: s.y, z: s.z, ...TURN, size: 1, tint: .5 }]) };
  };
  page.run(world, () => Math.min(matchMedia('(pointer: coarse)').matches ? 1.76 : 2, devicePixelRatio || 1), (w, h) => {
    if (!page.pieces.length) return;
    there = page.pieces.map(p => measure(p, 0)).every(Boolean);
    page.step(); page.tell(); note.hidden = there; world.draw(w, h, scene());
  });
})().catch(e => { console.error(e); document.getElementById('note')!.textContent = `Rimefall could not be drawn: ${(e as Error).message}`; });
