// Draws Echospire and its assets in the index, see site/live.ts: `echospire:fire-lilies:4`, an asset and the number of a version.
// They are drawn as the land draws itself (biomes/echospire/draw.ts), one after the other, without a sky.
{
  const from = new URL((document.currentScript as HTMLScriptElement).src); let made: Echo.Workshop, canvas: HTMLCanvasElement;
  // Seen from the front, a little from above, with the sun over the shoulder.
  const FRONT = .25;

  /** A rock in the air is seen from its own height, so that one sees what carries it. */
  const hangs = (p: Echo.Piece) => p.lo < -3;

  /** As close as it fits from every side: how far away the camera is and how high the middle of the picture lies. */
  const frame = (p: Echo.Piece, tilt: number, tan: number, wide: number) => {
    const sn = Math.sin(tilt), cs = Math.cos(tilt), r = p.r, how = p.asset.how;
    // It is taken for three rings: its ground, the foot of that ground, and its top.
    const rings = how === 'land' ? [[r * 1.05, 1], [r * .95, -5.5], [r * .9, p.hi]] : how === 'tile' ? [[r * 1.3, 0], [r * .8, r * -1.1], [r * .7, p.hi]] : hangs(p) ? [[r, 0], [r * .3, p.lo], [r * .8, p.hi]] : p.hi < r * .75 ? [[r, 0], [r, p.hi]] : [[r * .55, Math.max(p.lo, -.6)], [r * .9, p.hi * .97]];
    let far = r * 4, mid = 0;
    for (let n = 0; n < 12; n++) {
      let top = -9, low = 9, side = 0;
      for (const [a, y] of rings) for (const z of [-a, 0, a]) { const away = Math.max(far * .1, far - z * cs - (y - mid) * sn), up = ((y - mid) * cs - z * sn) / away; top = Math.max(top, up); low = Math.min(low, up); if (!z) side = Math.max(side, a / Math.sqrt(Math.max(away * away - a * a, a * a * .1))); }
      mid += (top + low) / 2 * far / cs; far *= Math.max((top - low) / 2 / tan, side / wide) * 1.04;
    }
    return { far, mid };
  };

  PAINTERS.echospire = {
    atOnce: 3,
    async begin() {
      const script = document.createElement('script'), here = new Promise((done, failed) => { script.onload = done; script.onerror = () => failed(Error('draw.js')); });
      script.src = new URL('draw.js' + from.search, from).href; document.head.append(script); await here;
      canvas = document.createElement('canvas'); canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => location.reload());
      made = await window.EchospirePieces({ canvas, base: new URL('.', from).href, mark: from.search.slice(1), clear: true });
    },
    draw(key, w, h, whole, time) {
      const { world, assets, grow, shown } = made, { cam } = world, [word, number] = key.split(':'), asset = assets.find(a => a.word === word); if (!asset) return;
      const p = grow(asset, +number, whole || asset.how !== 'shape' ? 0 : 1), tilt = asset.how === 'land' ? .5 : hangs(p) ? .04 : .24;
      // The opening angle depends on the shape of the picture, see `look28` in biomes/kit/view28.blood.
      const tan = .52 * Math.min(1.5, Math.max(1, 1.25 * h / w)), { far, mid } = frame(p, tilt, tan, tan * w / h);
      cam.yaw = FRONT + Math.sin(time * .45 + asset.id * 1.7) * .35; cam.pitch = -tilt; cam.x = -Math.sin(cam.yaw) * Math.cos(tilt) * far; cam.y = mid + Math.sin(tilt) * far; cam.z = Math.cos(cam.yaw) * Math.cos(tilt) * far;
      shown.splice(0, 9, { p, x: 0, y: 0, z: 0 }); world.clock = time;
      if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      world.draw(w, h); return p.there ? canvas : undefined;
    },
  };
}
