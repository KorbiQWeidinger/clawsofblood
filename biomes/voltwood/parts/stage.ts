// What is Voltwood's own on the page that shows one of its assets, see biomes/parts/assets.ts. pieces.ts has them carved, and
// biomes/voltwood/host.ts draws them: it takes the camera and what stands in the picture from `window.Stage`, in its own time.
{
  const note = document.getElementById('note')!, YAW = 2.35, /* Metres above the haze that lies over the mist. */ HIGH = 45;
  let made: Pieces, page: ReturnType<typeof AssetPage<Piece>> | undefined;
  const cam = { x: 0, y: 2, z: 0, yaw: YAW, pitch: 0, step() {
    if (!page?.pieces.length) return;
    page.step(); page.tell();
    // The host counts what the forest needs; how far a version is stands beside its triangles.
    note.hidden = note.textContent!.startsWith('Growing');
  } };
  window.Stage = {
    cam,
    open(host) {
      made = Pieces(host);
      page = AssetPage<Piece>({
        biome: 'Voltwood', land: 'forest', cam, uni: host.uni, angle: 27, assets: made.assets, grow: made.grow,
        yaw: YAW, tilt: a => a.how === 'isle' ? .42 : .3, level: half => HIGH + half, reach: p => p.r, below: p => p.isle ? -p.lo : Math.max(p.r * .55, -p.lo),
        home: p => p.isle && { x: p.isle.x, y: HIGH, z: p.isle.z }, lost: p => p.asset.how === 'isle' && !p.isle,
        triangles: () => window.voltwood!.drawn.triangles, growing: () => made.growing,
        facts: (p, { count, metres }) => [
          ...p.triangles ? [`${count(p.triangles)} for it alone${p.stand!.beat < 0 ? '' : ', up close'}`, p.asset.how === 'hang' ? `${metres(p.hi - p.lo)} long` : `${metres(p.hi)} tall`] : [],
          ...p.isle ? [`${metres(Math.max(p.isle.x1 - p.isle.x0, p.isle.z1 - p.isle.z0))} wide`, `in the forest at ${p.isle.x.toFixed(0)}, ${p.isle.z.toFixed(0)}`] : []],
      });
    },
    arrive(m) { if (!made.arrive(m)) { note.textContent = 'This one is too large to be shown.'; note.style.opacity = '1'; } },
    plan(stand, chosen) {
      made.begin();
      // Drifting mist would hide what is to be judged here.
      window.voltwood!.parts.mist = 0;
      for (const s of page!.spots) made.put(s.p, s.x, s.y, s.z, cam, stand, chosen);
    },
  };
}
