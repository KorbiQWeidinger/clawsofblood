// Draws Coralmere and its assets in the index, see site/live.ts: `coralmere:sea-fan:2`, an asset and the number of a version.
// biomes/coralmere/host.ts draws them, one after the other. It is only loaded when the first one is seen.
{
  const beside = new URL((document.currentScript as HTMLScriptElement).src), HIGH = 45, FRONT = 2.35, /* Their front looks at the camera first. */ FACE = { c: Math.cos(.5 - FRONT), s: Math.sin(.5 - FRONT) };
  let world: Reef.World, made: Reef.Pieces;
  const view = document.createElement('canvas');

  /** As close as it fits from every side: how far away the camera is and how high the middle of the picture lies. */
  const frame = (p: Reef.Piece, tilt: number, tan: number, wide: number) => {
    const sn = Math.sin(tilt), cs = Math.cos(tilt), r = p.r;
    // It is taken for three rings: its ground, the foot of that ground, and its top.
    const rings = p.isle ? [[r * 1.12, 0], [r, -6], [r * .3, p.hi]] : [[r * 1.12, 0], [r * .9, r * -.35], [r * .8, p.hi]];
    let far = r * 4, mid = 0;
    for (let n = 0; n < 12; n++) {
      let top = -9, low = 9, side = 0;
      for (const [a, y] of rings) for (const z of [-a, 0, a]) { const away = Math.max(far * .1, far - z * cs - (y - mid) * sn), up = ((y - mid) * cs - z * sn) / away; top = Math.max(top, up); low = Math.min(low, up); if (!z) side = Math.max(side, a / away); }
      mid += (top + low) / 2 * far / cs; far *= Math.max((top - low) / 2 / tan, side / wide) * 1.04;
    }
    return { far, mid };
  };

  PAINTERS.coralmere = {
    atOnce: 3,
    async begin() {
      view.addEventListener('webglcontextrestored', () => location.reload());
      await new Promise<void>((done, failed) => { const s = document.createElement('script'); s.src = new URL('host.js' + beside.search, beside).href; s.onload = () => done(); s.onerror = () => failed(Error('host.js')); document.head.append(s); });
      world = await Coralmere(view, new URL('.', beside).href, beside.search.slice(1), true); made = ReefPieces(world);
    },
    draw(key, w, h, whole, time) {
      const [word, number] = key.split(':'), asset = made.assets.find(a => a.word === word); if (!asset) return;
      const p = made.grow(asset, +number), cam = world.cam, y0 = p.isle ? 0 : HIGH, from = p.isle || !whole ? 1 : 0;
      if (view.width < w || view.height < h) { view.width = Math.max(view.width, w); view.height = Math.max(view.height, h); }
      if (!p.isle && !made.measure(p, from)) { world.draw(16, 16, { only: [], clear: true }); return; }
      // The opening angle depends on the shape of the picture, see `look` in sky.blood.
      world.module.coralmere_view(world.uni().byteOffset as At<Float32Array>, 40, 0, 0, 0, 0, 0, w, h, 0);
      const tan = world.uni()[27], tilt = p.isle ? .5 : .3, { far, mid } = frame(p, tilt, tan, tan * w / h);
      cam.yaw = FRONT + Math.sin(time * .45 + asset.id * 1.7) * .45; cam.pitch = -tilt;
      const x = p.isle?.x ?? 0, z = p.isle?.z ?? 0;
      cam.x = x - Math.sin(cam.yaw) * Math.cos(tilt) * far; cam.y = y0 + mid + Math.sin(tilt) * far; cam.z = z + Math.cos(cam.yaw) * Math.cos(tilt) * far;
      world.Q.detail = whole ? .64 : .3; world.clock = time;
      const at = { x, y: y0, z, ...FACE, size: 1, tint: .5 };
      world.draw(w, h, p.isle ? { cut: [x, z, p.isle.far], clear: true, fine: whole ? 6 : 7, from: whole ? 0 : 2 } : { only: [{ ...at, shape: p.shape }, { ...at, shape: Math.max(20, Math.round(p.r * 112)) }], clear: true, from });
      return p.isle && !world.whole ? undefined : view;
    },
  };
}
