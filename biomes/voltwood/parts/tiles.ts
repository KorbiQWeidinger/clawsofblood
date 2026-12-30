// Draws Voltwood and its assets in the index, see site/live.ts: `voltwood:fern:4`, an asset and the number of a version. The forest
// draws them as it draws itself (biomes/voltwood/host.ts), one after the other. It is only loaded when the first one is seen.
{
  const beside = new URL((document.currentScript as HTMLScriptElement).src);
  const cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, step() {} };
  let host: Forest.Workshop, made: Pieces, shown: { p: Piece; x: number; y: number; z: number; from: number } | undefined, there = false;
  // Metres above the haze that lies over the mist, and the side it looks at first, as on the page of one asset.
  const HIGH = 45, FRONT = 2.35;

  /** As close as it fits from every side: how far away the camera is and how high the middle of the picture lies. */
  const frame = (p: Piece, tilt: number, tan: number, wide: number) => {
    const sn = Math.sin(tilt), cs = Math.cos(tilt), r = p.r, hang = p.asset.how === 'hang';
    // It is taken for three rings: its ground, the foot of that ground, and its top.
    const rings = p.isle ? [[r, 0], [r * .9, -26], [r * .5, p.hi]] : hang ? [[r * .75, p.hi], [r * .75, p.lo]] : [[r * 1.4, 0], [r * .8, Math.min(p.lo, r * -.5)], [r * .7, p.hi]];
    let far = r * 4, mid = 0;
    for (let n = 0; n < 12; n++) {
      let top = -9, low = 9, side = 0;
      for (const [a, y] of rings) for (const z of [-a, 0, a]) { const away = Math.max(far * .1, far - z * cs - (y - mid) * sn), up = ((y - mid) * cs - z * sn) / away; top = Math.max(top, up); low = Math.min(low, up); if (!z) side = Math.max(side, a / away); }
      mid += (top + low) / 2 * far / cs; far *= Math.max((top - low) / 2 / tan, side / wide) * 1.04;
    }
    return { far, mid };
  };

  PAINTERS.voltwood = {
    atOnce: 3,
    begin: () => new Promise((done, failed) => {
      // What the forest expects on its page. Nobody sees it.
      const home = document.createElement('div'); home.hidden = true; home.innerHTML = '<canvas id="view"></canvas><p id="note"></p><pre id="stats"></pre>'; document.body.append(home);
      home.querySelector('canvas')!.addEventListener('webglcontextrestored', () => location.reload());
      window.Stage = {
        cam, asked: true,
        open(h) { host = h; made = Pieces(h); queueMicrotask(done); },
        arrive(m) { if (!made.arrive(m)) console.error('too large', m.key); },
        plan(stand, chosen) { made.begin(); if (shown) there = made.put(shown.p, shown.x, shown.y, shown.z, cam, stand, chosen, shown.from); },
      };
      const script = document.createElement('script'); script.src = new URL('host.js' + beside.search, beside).href; script.onerror = () => failed(Error('host.js')); document.head.append(script);
    }),
    draw(key, w, h, whole, time) {
      const world = window.voltwood!, view = document.getElementById('view') as HTMLCanvasElement, [word, number] = key.split(':'), asset = made.assets.find(a => a.word === word); if (!asset) return;
      const p = made.grow(asset, +number, whole || !/^\d/.test(asset.how) ? 0 : 1), isle = p.isle, [x, y, z] = isle ? [isle.x, HIGH, isle.z] : [0, HIGH, 0];
      // The opening angle depends on the shape of the picture, see `look` in sky.blood.
      host.x.voltwood_view(host.uni().byteOffset as At<Float32Array>, 96, 0, 0, 0, 0, 0, w, h, 0);
      const tan = host.uni()[27], tilt = isle ? .42 : .3, { far, mid } = frame(p, tilt, tan, tan * w / h);
      cam.yaw = FRONT + Math.sin(time * .45 + asset.id * 1.7) * .45; cam.pitch = -tilt;
      cam.x = x - Math.sin(cam.yaw) * Math.cos(tilt) * far; cam.y = y + mid + Math.sin(tilt) * far; cam.z = z + Math.cos(cam.yaw) * Math.cos(tilt) * far;
      shown = { p, x, y, z, from: whole ? 0 : 2 }; world.Q.detail = whole ? .64 : .3; Object.assign(world.parts, { sky: 0, mist: 0, sparks: 0 }); world.clock = time;
      if (view.width < w || view.height < h) { view.width = Math.max(view.width, w); view.height = Math.max(view.height, h); }
      world.draw(w, h); return there ? view : undefined;
    },
  };
}
