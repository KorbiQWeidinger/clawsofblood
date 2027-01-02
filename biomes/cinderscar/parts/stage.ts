// What is Cinderscar's own on the page that shows one of its assets, see biomes/parts/assets.ts. pieces.ts has them carved.
(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, note = document.getElementById('note')!, /* Metres above the land, so that only sky is around. */ HIGH = 60;
  let made: Cinder.Workshop;
  try { made = await window.CinderscarPieces({ canvas, base: BASE, mark: MARK }); } catch (e) { console.error(e); note.textContent = 'This could not be drawn. ' + (e as Error).message; return; }
  const { world, assets, grow, shown } = made, { cam, Q, small, uni } = world; window.cinderscar = world;
  const page = AssetPage<Cinder.Piece>({
    biome: 'Cinderscar', land: 'land', cam, uni, angle: 23, assets, grow,
    // Seen from here the sun stands behind the camera's left shoulder.
    yaw: 2.0, tilt: a => a.how === 'land' ? .42 : .24, level: () => HIGH,
    reach: p => p.r * (p.asset.how === 'tile' ? 1.5 : 1), below: p => p.asset.how === 'land' ? 5 : p.asset.how === 'tile' ? p.r * 1.3 : Math.max(p.r * .12, -p.lo),
    triangles: () => world.drawn.triangles, growing: () => world.growing > 0,
    facts: (p, { count, metres }) => p.there ? [`${count(p.forms.find(f => f.state === 2)!.triangles)} for it alone${p.asset.how === 'shape' ? ', up close' : ''}`, `${metres(p.hi)} tall`] : [],
  });
  const step = () => { page.step(); shown.splice(0, 9, ...page.spots); };
  step(); world.ready = true; if (location.hash === '#hold') { note.remove(); Object.assign(world, { step }); return; }
  let slow = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); note.hidden = false; note.textContent = 'The graphics driver reset. Reload the page to come back.'; });
  page.run(world, gap => {
    // Fewer pixels when pictures keep coming late.
    if (gap < 250) slow = slow * .96 + gap * .04; if (slow > 26 && Q.scale > .6) { Q.scale *= .85; slow = 16; }
    return Math.min(small ? 1.76 : 2, devicePixelRatio || 1) * Q.scale;
  }, (w, h) => { step(); world.draw(w, h); page.tell(); note.hidden = page.pieces.some(p => p.there); });
})();
