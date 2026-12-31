// The page with the endless Echospire: flies a camera through it and keeps it fluid.
(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, note = document.getElementById('note')!, readout = document.getElementById('stats')!;
  const fail = (m: string) => { note.textContent = m; note.style.opacity = '1'; };
  let world: Echo.World;
  try { world = window.echospire = await window.Echospire({ canvas, base: './', mark: document.documentElement.dataset.mark! }); } catch (e) { console.error(e); return fail('Echospire could not be drawn. ' + (e as Error).message); }
  const { x, cam, Q, drawn, small } = world, fly = Fly(canvas, { x: 2170, y: 23.9, z: 5458, yaw: -2, pitch: -.1, clearance: 1.5 });
  fly.floor = (a, b, c) => x.echospire_floor(a, b, c); fly.solid = (a, b, c) => x.echospire_within(a, b, c) > 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics driver reset. Reload the page to come back.'); });
  Object.assign(cam, { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch });
  if (location.hash === '#hold') { note.remove(); world.ready = true; return; }

  // Resolution gives way when pictures come late, and only if that helps: a phone that saves power holds a steady 30 pictures a
  // second, which fewer pixels cannot change. Then the old resolution comes back and the next try waits longer.
  let ema = 16, slow = 0, calm = 0, time = 0, wait = 0, vain = 1, cut: { from: number; at: number; was: number } | null = null;
  const judge = (gap: number) => {
    if (gap > 250) return; time += gap; ema += (gap - ema) * .06;
    if (cut) { if (time - cut.at < 1200) return; if (ema > cut.was * .88 && ema > 18.4) { Q.scale = cut.from; vain = Math.min(16, vain * 2); wait = time + 8000 * vain; } else wait = time + 500; cut = null; slow = calm = 0; return; }
    if (time < wait) return; slow = ema > 18.4 ? slow + gap : 0; calm = ema < 17.4 ? calm + gap : 0;
    if (slow > 500 && Q.scale > .56) { cut = { from: Q.scale, at: time, was: ema }; Q.scale = Math.max(.55, Q.scale * .8); }
    else if (calm > 9000 && Q.scale < 1) { Q.scale = Math.min(1, Q.scale / .9); calm = 0; }
  };
  // Sounds that never stop: they only change with the wind and with where you are.
  const air = (x.blood_alloc(12, 16) >>> 0) as At<Float32Array>;
  const hear = () => {
    if (!window.Sound) return;
    x.echospire_air(air, 3, cam.x, cam.y, cam.z, world.clock); const [a, b] = new Float32Array(x.memory.buffer, air, 2);
    window.Sound.keep('canyon.wind', { strength: Math.min(1, .15 + Math.hypot(a, b) / 3.4) });
    window.Sound.keep('canyon.crystals', world.closest('crystals')); window.Sound.keep('forest.fall', world.closest('spring'));
  };
  let last = 0, shown = false, renewed = 0, gaps: number[] = [];
  const tick = (now: number) => {
    requestAnimationFrame(tick); const gap = last ? now - last : 16, dt = Math.min(.1, gap / 1000); last = now; world.clock += dt; fly.step(dt); Object.assign(cam, { x: fly.x, y: fly.y, z: fly.z, yaw: fly.yaw, pitch: fly.pitch });
    const r = Math.min(small ? 1.76 : 2, devicePixelRatio || 1) * Q.scale, w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    world.draw(w, h);
    if (shown) { judge(gap); hear(); } else if (world.growing) note.textContent = `Growing Echospire ${Math.floor(100 * world.grown)}%`; else { shown = world.ready = true; note.textContent = ''; }
    gaps.push(gap); if (now - renewed < 500) return;
    readout.textContent = `${Math.round(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0))} fps\ntriangles  ${Math.round(drawn.triangles).toLocaleString('en')}\ndraw calls ${drawn.calls}\nresolution ${w} x ${h}\nplace      ${cam.x.toFixed(0)}, ${cam.y.toFixed(0)}, ${cam.z.toFixed(0)}`; gaps = []; renewed = now;
  };
  document.addEventListener('visibilitychange', () => { last = 0; slow = calm = 0; });
  requestAnimationFrame(tick);
})();
