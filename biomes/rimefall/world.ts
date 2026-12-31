// The page of the endless fjord: a free camera above and under the ice. host.ts draws it.
{
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, note = $('note'), readout = $('stats');
  const beside = new URL((document.currentScript as HTMLScriptElement).src);
  const begin = async () => {
    const world = await Rimefall(canvas, new URL('.', beside).href, beside.search.slice(1)), { module: x, cam, Q } = world;
    // On a snowy slope by the shore, with the arch, the fjord and the last light of the day ahead.
    const fly = Fly(canvas, { x: -460.3, y: 11.9, z: 780.7, yaw: .437, pitch: .02, clearance: .6, lowest: -22 });
    fly.floor = (a, _b, c) => x.rimefall_floor(a, c); fly.solid = (a, b, c) => x.rimefall_within(a, b, c) > 0;
    Object.assign(cam, { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch });
    const hook = (window as unknown as { rimefall: object }).rimefall = Object.assign(world, { fly, ready: true });
    if (location.hash === '#hold') { note.remove(); return hook; }
    const small = matchMedia('(pointer: coarse)').matches; let last = 0, shown = false, gaps: number[] = [], renewed = 0, ema = 16, slow = 0, calm = 0, wait = 0;
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      const gap = last ? now - last : 16, dt = Math.min(.1, gap / 1000); last = now; world.clock += dt; fly.step(dt);
      // The very surface would cut the picture in two: the camera is either above it or under it.
      const y = Math.abs(fly.y) < .22 ? (fly.y < 0 ? -.22 : .22) : fly.y; Object.assign(cam, { x: fly.x, y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch });
      const r = Math.min(small ? 1.76 : 2, devicePixelRatio || 1) * Q.scale, w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      world.draw(w, h);
      if (!shown) { if (world.growing) { note.textContent = `Growing Rimefall ${Math.floor(100 * world.grown)}%`; return; } shown = true; note.textContent = ''; window.Sound?.scene('fjord'); }
      // The wind blows in long gusts, as `air` in place.blood has it.
      window.Sound?.keep('fjord.wind', { strength: .6 + .3 * Math.sin(world.clock * .31 + cam.x * .013 + cam.z * .009) });
      if (gap < 250) {
        // Late pictures are answered with fewer pixels; what did not help is taken back.
        gaps.push(gap); ema += (gap - ema) * .06; wait -= gap;
        slow = ema > 18.6 ? slow + gap : 0; calm = ema < 17.3 ? calm + gap : 0;
        if (wait < 0 && slow > 700 && Q.scale > .56) { Q.scale *= .85; slow = 0; wait = 900; } else if (wait < 0 && calm > 9000 && Q.scale < 1) { Q.scale = Math.min(1, Q.scale / .92); calm = 0; wait = 900; }
      }
      if (now - renewed > 500 && gaps.length) {
        const sum = gaps.reduce((a, b) => a + b, 0);
        readout.textContent = [`${(1000 * gaps.length / sum).toFixed(0)} fps`, `triangles  ${Math.round(world.drawn.triangles).toLocaleString('en')}`, `draw calls ${world.drawn.calls}`, `resolution ${w} x ${h}`, `place      ${cam.x.toFixed(0)}, ${cam.y.toFixed(0)}, ${cam.z.toFixed(0)}`].join('\n');
        gaps = []; renewed = now;
      }
    };
    requestAnimationFrame(tick); return hook;
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); note.textContent = 'The graphics driver reset. Reload the page to come back.'; });
  begin().catch(e => { console.error(e); note.textContent = `Rimefall could not be drawn: ${(e as Error).message}`; });
}
