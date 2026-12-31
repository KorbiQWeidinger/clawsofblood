// The page of one later form, such as Hoovolt, standing still: from all sides, in parts, charged and beside its picture.
// ?seed=4821 shows another one.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas), title = document.title.split(' ')[0], name = title.toLowerCase();
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const form = await Form(gl, name), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed);
    // A snake stands on the ground, its mesh does not say how high it carries its head. Here it is shown as large as a bird.
    const snake = moduleOf(name) === 'slizzle', s = standing(snake ? 3.7 / it.box[2] : 1), mid = snake ? 1.85 : SOLES[name];
    const home = { yaw: 0, pitch: 0, far: 14, focus: [0, 0, 0] as Vec3 };
    const draw = (view: View, w: number, h: number) => {
      const l = lensAt(view.yaw, view.pitch, view.far, [view.focus[0], view.focus[1] + mid, view.focus[2]], w, h);
      s[Stance.charge] = view.charge ?? 0; s[snake ? Stance.rig : Stance.fold] = view.fold ?? 0;
      if (snake) { s[Stance.rig + 2] = view.fold ?? 0; s[Stance.rig + 10] = -.6 * (view.fold ?? 0); } else s[Stance.rig + 22] = view.fold ?? 0;
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, s, seed, view.time, false, { part: view.part }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      form.sky(l); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); form.draw(l, s, seed, view.time, true, { part: view.part }); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    window.shot = (view, w, h) => { Inspect.held = true; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    window.counts = { triangles: (it.ni + it.nh) / 3, vertices: it.nv, ms: it.ms };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(form.kin(seed));
    Inspect({
      title, inspiration: 'inspiration.png', home, near: 3.5, distant: 28, draw,
<<<<<<< HEAD
      parts: (snake ? [['Body', 0], ['Head', 1], ...(stageOf(name) === 2 ? [['Ring of fire', 2] as const] : [])] as const : [['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).map(([name, id]) => ({ name, id })),
      toggles: [...(name === 'puddrake' ? [] : [{ name: snake ? 'Stretch out' : 'Fold wings', key: 'fold' } as const]), { name: 'Charge', key: 'charge' }],
=======
      parts: ([['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).map(([name, id]) => ({ name, id })),
      toggles: [...(name === 'puddrake' || name === 'coralray' ? [] : [{ name: 'Fold wings', key: 'fold' } as const]), { name: 'Charge', key: 'charge' }],
>>>>>>> f2e5de2 (Coralray, the manta ray of Coralmere: body, look and joints)
      stats: () => [['triangles', ((it.ni + it.nh) / 3).toLocaleString('en')]],
    });
  } catch (e) { console.error(e); Inspect.fail(`${title} could not be drawn: ${(e as Error).message}`); }
})();
