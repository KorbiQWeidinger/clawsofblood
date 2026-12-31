// The page of one form, such as Hoovolt, standing still: from all sides, in parts, charged and beside its picture.
// ?seed=4821 shows another one.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas), name = Object.keys(FORMS)[0], title = document.title.split(' ')[0];
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const form = await Form(gl, name), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed);
    const s = standing(1), mid = SOLES[name];
    const home = { yaw: 0, pitch: 0, far: 14, focus: [0, 0, 0] as Vec3 };
    const draw = (view: View, w: number, h: number) => {
      const l = lensAt(view.yaw, view.pitch, view.far, [view.focus[0], view.focus[1] + mid, view.focus[2]], w, h);
      s[Stance.charge] = view.charge ?? 0; s[Stance.fold] = view.fold ?? 0;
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
      parts: ([['Body', 0], ['Head', 1], ['Wings', 2], ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).filter(([name]) => name !== 'Wings' || form.name !== 'joltlynx').map(([name, id]) => ({ name, id })),
      toggles: [...(name === 'joltlynx' ? [] : [{ name: 'Fold wings', key: 'fold' } as const]), { name: 'Charge', key: 'charge' }],
      stats: () => [['triangles', ((it.ni + it.nh) / 3).toLocaleString('en')]],
    });
  } catch (e) { console.error(e); Inspect.fail(`${title} could not be drawn: ${(e as Error).message}`); }
})();
