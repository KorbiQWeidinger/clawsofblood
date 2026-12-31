// The page of one later form, such as Hoovolt, standing still: from all sides, in parts, charged and beside its picture.
// ?seed=4821 shows another one.

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas), title = document.title.split(' ')[0], name = title.toLowerCase();
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const form = await Form(gl, name), seed = Number(/^\d{1,9}$/.exec(new URLSearchParams(location.search).get('seed') ?? '')?.[0] ?? 0), it = form.grow(seed);
    // Whoever stands on the ground, at 0, is measured in metres. Here all are shown as large as a bird.
    // The last snake's ring of fire may reach higher, or the snake in it would be the smallest of the three.
    const snake = moduleOf(name) === 'slizzle', mole = name === 'magmole', ram = moduleOf(name) === 'pebbleat', stone = moduleOf(name) === 'scorpyst', wolf = moduleOf(name) === 'flurrup', low = !SOLES[name], s = standing(low ? (snake && stageOf(name) === 2 ? 4.5 : 3.7) / it.box[2] : 1), mid = low ? 1.85 : SOLES[name];
    const home = { yaw: 0, pitch: 0, far: 14, focus: [0, 0, 0] as Vec3 };
    const draw = (view: View, w: number, h: number) => {
      const l = lensAt(view.yaw, view.pitch, view.far, [view.focus[0], view.focus[1] + mid, view.focus[2]], w, h);
      s[Stance.charge] = view.charge ?? 0; s[snake ? Stance.rig : mole || stone ? Stance.rig + 11 : Stance.fold] = view.fold ?? 0;
      if (snake) { s[Stance.rig + 2] = view.fold ?? 0; s[Stance.rig + 10] = -.6 * (view.fold ?? 0); } else if (!mole && !stone && !wolf) s[Stance.rig + 22] = view.fold ?? 0;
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
      parts: (ram ? [['Body', 0], ['Head', 1], ['Plates', 2], ['Horns', 3], ['Hooves', 4]] as const : name === 'coralray' ? [] : stone ? [['Body', 0], ['Head', 1], ['Claws', 2], ['Tail', 3], ['Legs', 4]] as const : mole ? [['Body', 0], ['Head', 1], ['Shell', 2], ['Tail', 3], ['Paws', 4]] as const : snake ? [['Body', 0], ['Head', 1], ...(stageOf(name) === 2 ? [['Ring of fire', 2] as const] : [])] as const : name === 'preysicle' ? [['Body', 0], ['Head', 1], ['Wings', 2], ['Scythes', 3], ['Feet', 4]] as const : [['Body', 0], ['Head', 1], ...(name === 'joltlynx' ? [] : [[wolf ? 'Ring of ice' : 'Wings', 2] as const]), ['Tail', 3], ['Feet', 4], ['Bare skin', 9]] as const).map(([name, id]) => ({ name, id })),
      toggles: [...(ram || wolf || name === 'puddrake' || name === 'coralray' || name === 'joltlynx' ? [] : [{ name: snake ? 'Stretch out' : mole ? 'Curl up' : stone ? 'Draw in' : name === 'preysicle' ? 'Spread wings' : 'Fold wings', key: 'fold', aside: snake } as const]), { name: 'Charge', key: 'charge' }],
      stats: () => [['triangles', ((it.ni + it.nh) / 3).toLocaleString('en')]],
    });
  } catch (e) { console.error(e); Inspect.fail(`${title} could not be drawn: ${(e as Error).message}`); }
})();
