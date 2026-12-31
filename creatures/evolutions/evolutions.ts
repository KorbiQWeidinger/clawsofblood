// The page of all evolutions: watch one, stop it anywhere and turn round it. ?step=hoovolt picks it, ?seed=4821 another bird.
// ?step=all puts all forms of a line side by side (&line=puddrake for another line than Hoozap's), as large as they are.
// What happens when is calculated in Blood, one file for each step; this file only draws the moment it is given.

/** The steps. `id` is the number of the step in evolutions.blood. */
const STEPS: { id: number; key: string; line: string; name: string; from: string; to: string }[] = [
  { id: 0, key: 'hoovolt', line: 'hoozap', name: 'Hoozap to Hoovolt', from: 'hoozap', to: 'hoovolt' },
  { id: 1, key: 'thunderhoo', line: 'hoozap', name: 'Hoovolt to Thunderhoo', from: 'hoovolt', to: 'thunderhoo' },
  { id: 2, key: 'wavern', line: 'puddrake', name: 'Puddrake to Wavern', from: 'puddrake', to: 'wavern' },
  { id: 3, key: 'tsunagon', line: 'puddrake', name: 'Wavern to Tsunagon', from: 'wavern', to: 'tsunagon' },
  { id: 4, key: 'scorchiss', line: 'slizzle', name: 'Slizzle to Scorchiss', from: 'slizzle', to: 'scorchiss' },
  { id: 5, key: 'infernaconda', line: 'slizzle', name: 'Scorchiss to Infernaconda', from: 'scorchiss', to: 'infernaconda' },
  { id: 6, key: 'ramolith', line: 'pebbleat', name: 'Pebbleat to Ramolith', from: 'pebbleat', to: 'ramolith' },
  { id: 7, key: 'fenrime', line: 'flurrup', name: 'Flurrup to Fenrime', from: 'flurrup', to: 'fenrime' },
  { id: 8, key: 'howlstice', line: 'flurrup', name: 'Fenrime to Howlstice', from: 'fenrime', to: 'howlstice' },
  { id: 9, key: 'scorpeak', line: 'scorpyst', name: 'Scorpyst to Scorpeak', from: 'scorpyst', to: 'scorpeak' },
];
/** When all forms of a line are shown: how far each stands to the side, in metres. A line is named after its first form. */
const PLACES: Record<string, number[]> = { hoozap: [-1.56, -.72, .80], puddrake: [-2.05, -.80, 1.15], slizzle: [-1.95, -.75, 1.20], pebbleat: [-1.05, .75], flurrup: [-1.35, -.35, .95], scorpyst: [-1.45, .95] };
/** How much further away the camera is for a line that needs more room. */
const WIDER: Record<string, number> = { puddrake: 1.35, slizzle: 1.30, flurrup: 1.05, scorpyst: 1.15 };

(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, gl = contextOf(canvas);
  if (!gl) return Inspect.fail('This page needs WebGL 2, which this browser does not offer.');
  try {
    const x = (await WebAssembly.instantiate(bytesOf(WASM), {})).instance.exports as unknown as EvolutionsModule; x.__wasm_call_ctors?.();
    const MOMENT = 136, GROUND = 27648, at = (x.blood_alloc(MOMENT * 4, 16) >>> 0) as At<Float32Array>, read = reader(x), text = (id: number) => read((at, n) => x.evolutions_shader(id, at, n));
    const see = (step: number, t: number) => { if (!x.evolutions_see(STEPS[step].id, t, at, MOMENT)) throw Error('no such moment'); return new Float32Array(x.memory.buffer, at, MOMENT).slice(); };
    const wrap: [string, string] = [text(0), text(1)], forms = new Map<string, Promise<Form>>(), ground = programOf(gl, text(2), text(3)), none = gl.createVertexArray();
    const form = (name: string) => { let f = forms.get(name); if (!f) forms.set(name, f = Form(gl, name, wrap)); return f; };
    const q = new URLSearchParams(location.search), seed = Number(/^\d{1,9}$/.exec(q.get('seed') ?? '')?.[0] ?? 0);

    type Ready = { warm: boolean; step: number; seconds: number; old: Form; new: Form; passes: { p: Program; corners: number; pass: number }[] };
    const ready = async (step: number): Promise<Ready> => {
      const [a, b] = await Promise.all([form(STEPS[step].from), form(STEPS[step].to)]); a.grow(seed); b.grow(seed);
      const { id } = STEPS[step], passes = [0, 1, 2].filter(pass => x.evolutions_corners(id, pass)).map(pass => ({ pass, corners: x.evolutions_corners(id, pass), p: programOf(gl, text(10 + 10 * id + 2 * pass), text(11 + 10 * id + 2 * pass)) }));
      return { warm: false, step, seconds: x.evolutions_seconds(id), old: a, new: b, passes };
    };
    // All forms side by side, each as the steps leave him, with his wings drawn in: his place across, and how he stands.
    type Beside = { form: Form; x: number; s: Stance };
    const beside = async (line: string): Promise<Beside[]> => {
      const own = STEPS.map((e, i) => ({ ...e, i })).filter(e => e.line === line);
      const all = [{ name: own[0].from, s: see(own[0].i, 0).subarray(0, 48) }, ...own.map(e => ({ name: e.to, s: see(e.i, x.evolutions_seconds(e.id)).subarray(48, 96) }))];
      return Promise.all(all.map(async ({ name, s }, i) => {
        // Who uses his joints folds his wings by them, the others by one number.
        if (line === 'flurrup') return { form: await form(name).then(f => { f.grow(seed); return f; }), x: PLACES[line][i], s };
        if (s[Stance.rig + 23]) { s[Stance.rig + 4] = s[Stance.rig + 12] = s[Stance.rig + 22] = 1; } else s[Stance.fold] = 1;
        const it = await form(name); it.grow(seed); return { form: it, x: PLACES[line][i], s };
      }));
    };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // `t` is the moment shown, `after` the seconds since the end was reached: he goes on breathing there.
    // Who asks a device for less motion gets the first moment, and starts it by hand.
    // Back leads to the creature it was opened from.
    const known = STEPS.flatMap(s => [s.from, s.to]), came = q.get('from') ?? '';
    const picked = STEPS.findIndex(s => q.get('step') === 'all' ? s.line === q.get('line') : s.key === q.get('step'));
    let now = await ready(Math.max(0, picked)), row: Beside[] | null = q.get('step') === 'all' ? await beside(STEPS[now.step].line) : null, t = 0, after = 0, running = !still;

    (document.getElementById('back') as HTMLAnchorElement).href = `../${known.includes(came) ? came : STEPS[now.step].to}/`;

    let last = 0;
    const FAR = 10, home = { yaw: .35, pitch: 0, far: FAR, focus: [0, 0, 0] as Vec3 };
    const drawRow = (all: Beside[], view: View, w: number, h: number, free: number) => {
      const l = lensAt(view.yaw - home.yaw, Math.max(-.02, view.pitch + .03), 7.1 * (WIDER[line] ?? 1) * view.far / FAR / Math.max(.75, free), [0, 1.02, 0], w, h, 1 - free), kin = all[0].form.kin(seed), clock = 2 + after;
      // The same camera for one who stands `x` metres aside.
      const aside = (x: number): Lens => { const lens = l.lens.slice(); for (let r = 0; r < 4; r++) lens[12 + r] += lens[r] * x; return { ...l, lens, eye: [l.eye[0] - x, l.eye[1], l.eye[2]] }; };
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const e of all) e.form.draw(aside(e.x), e.s, seed, clock, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      // The rock, wide enough for all of them.
      const wide = l.lens.slice(), fx = new Float32Array(32); for (let r = 0; r < 4; r++) wide[r] *= 1.9; fx[5] = .8; fx[30] = Number(line === 'pebbleat' || line === 'scorpyst'); fx[31] = Number(line === 'slizzle' || line === 'flurrup' || line === 'pebbleat' || line === 'scorpyst');
      gl.useProgram(ground.p); gl.uniformMatrix4fv(ground.u('lens'), false, wide); gl.uniform3f(ground.u('eye'), l.eye[0] / 1.9, l.eye[1], l.eye[2]); gl.uniform3f(ground.u('now'), 0, 0, h); gl.uniform4fv(ground.u('kin'), kin); gl.uniform4fv(ground.u('fx'), fx); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, GROUND);
      all[0].form.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); for (const e of all) e.form.draw(aside(e.x), e.s, seed, clock, true); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // `free` is the part of the picture above the buttons, in whose middle he stands.
    const draw = (view: View, w: number, h: number, free = 1) => {
      if (row) return drawRow(row, view, w, h, free);
      const m = see(now.step, t), a = m.subarray(0, 48), b = m.subarray(48, 96), [far, high, round, above, glow, tallOld, tallNew] = m.subarray(96), kin = now.old.kin(seed);
      const near = far * view.far / FAR / Math.max(.75, free), low = Math.asin(Math.max(-1, Math.min(1, (.10 - high) / near)));
      // The camera stays above the ground.
      const l = lensAt(view.yaw + round, Math.max(low, view.pitch + above), near, [0, high, 0], w, h, 1 - free), clock = 2 + t + after, was = { old: true, tall: tallOld }, is = { tall: tallNew };
      const world = (p: Program) => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, l.lens); gl.uniform3fv(p.u('eye'), l.eye); gl.uniform3f(p.u('now'), t, glow, h); gl.uniform4fv(p.u('kin'), kin); gl.uniform4fv(p.u('fx'), m.subarray(104, 136)); gl.bindVertexArray(none); };
      const around = (pass: number) => { for (const e of now.passes) if (e.pass === pass) { world(e.p); gl.drawArrays(gl.TRIANGLES, 0, e.corners); } };
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); now.old.draw(l, a, seed, clock, false, was); now.new.draw(l, b, seed, clock, false, is); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      world(ground); gl.drawArrays(gl.TRIANGLES, 0, GROUND); around(0); now.old.sky(l);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      around(1);
      gl.blendFunc(gl.ONE, gl.ONE); now.old.draw(l, a, seed, clock, true, was); now.new.draw(l, b, seed, clock, true, is);
      // While he is light he glows: his skin twice more, a little larger each time. A blurred light needs fewer triangles.
      for (const aura of [.07, .17]) { if (a[Stance.heat] > .02) now.old.draw(l, a, seed, clock, false, { ...was, aura, detail: 1 }); if (b[Stance.heat] > .02) now.new.draw(l, b, seed, clock, false, { ...is, aura, detail: 1 }); }
      around(2);
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    // A graphics card gets a shader ready only when it first draws with it, and that can take a second. So before a step
    // begins all of it is drawn once, on a few pixels, under the first picture.
    const warm = (view: View, w: number, h: number) => {
      const from = t; gl.enable(gl.SCISSOR_TEST); gl.scissor(w >> 2, h >> 2, 8, 8);
      for (t = 0; t < now.seconds; t += .4) draw(view, w, h);
      t = now.seconds; draw(view, w, h); t = from; gl.disable(gl.SCISSOR_TEST); now.warm = true; last = 0; Inspect.renew?.();
    };
    // For pictures and tests: one moment of the step on the page, `t` seconds after it began.
    window.shot = (view: Partial<View> & { t?: number }, w, h) => { Inspect.held = true; t = view.t ?? 0; canvas.width = w; canvas.height = h; draw({ ...home, part: -1, time: 0, ...view }, w, h); return canvas.toDataURL('image/png'); };
    if (location.hash === '#hold') { Inspect.held = true; Inspect.ready = true; }
    Look.wear(now.old.kin(seed));

    const style = document.createElement('style');
    style.textContent = `#bar .time{flex:1 0 100%;max-width:560px;margin:0 max(0px,50% - 280px);padding:0 18px}
.time input{appearance:none;-webkit-appearance:none;width:100%;height:44px;margin:0;background:none;cursor:pointer;touch-action:none;outline:none;display:block}
.time input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,var(--accent) var(--at),rgb(var(--c-ink,255 255 255)/.22) var(--at))}
.time input::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(90deg,var(--accent) var(--at),rgb(var(--c-ink,255 255 255)/.22) var(--at))}
.time input::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-8px;border-radius:50%;background:var(--ink);border:0}
.time input::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--ink);border:0}
.time input:focus-visible::-webkit-slider-thumb,.time input.on::-webkit-slider-thumb{box-shadow:0 0 0 3px var(--accent)}
.time input:focus-visible::-moz-range-thumb,.time input.on::-moz-range-thumb{box-shadow:0 0 0 3px var(--accent)}`;
    document.head.append(style);
    const bar = document.getElementById('bar')!, box = (cls: string, label: string) => { const b = document.createElement('div'); b.className = `glass ${cls}`; b.setAttribute('role', 'group'); b.setAttribute('aria-label', label); return b; };
    const button = (to: HTMLElement, name: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', act); to.append(b); return b; };
    const again = box('tabs', 'Play');
    const play = () => { t = 0; running = true; };
    // The moment: a finger, the mouse, the arrow keys or the cross of a controller take hold of it, and it stops there.
    const time = box('time', 'Moment'), slide = document.createElement('input'); time.append(slide);
    slide.type = 'range'; slide.min = '0'; slide.max = '1'; slide.step = 'any'; slide.value = '0'; slide.setAttribute('aria-label', 'Moment');
    const place = () => { const k = t / now.seconds; if (document.activeElement !== slide || running) slide.value = String(k); slide.style.setProperty('--at', `${k * 100}%`); slide.setAttribute('aria-valuetext', `${t.toFixed(1)} s`); };
    const go = (to: number) => { running = false; t = Math.min(now.seconds, Math.max(0, to)); slide.value = String(t / now.seconds); place(); };
    slide.addEventListener('pointerdown', () => { running = false; });
    slide.addEventListener('input', () => go(Number(slide.value) * now.seconds));
    slide.addEventListener('keydown', e => {
      const way = ({ ArrowLeft: -.05, ArrowRight: .05, PageDown: -.5, PageUp: .5, Home: -99, End: 99 } as Record<string, number>)[e.key];
      // Here the arrows move the moment, elsewhere they turn the camera.
      if (way) { e.preventDefault(); e.stopPropagation(); go(t + way); }
    });
    const cross = (dt: number) => {
      if (document.activeElement !== slide) return;
      try { const g = [...navigator.getGamepads()].find(p => p?.connected && p.mapping === 'standard'), way = g ? Number(g.buttons[15].pressed) - Number(g.buttons[14].pressed) : 0; if (way) go(t + way * dt * 1.5); } catch { /* Not allowed here. */ }
    };
    // Which one, and again. The last one picked wins, however long the others take to load.
    const ALL = STEPS.length;
    let wish = row ? ALL : now.step, line = STEPS[now.step].line;
    const which = box('tabs', 'Evolutions'), tabs = STEPS.map((s, i) => button(which, s.name, () => {
      wish = i; line = s.line; row = null; if (i === now.step) { tell(); return play(); }
      tell(); ready(i).then(r => { if (wish === i) { now = r; play(); Inspect.renew?.(); } }, e => { console.error(e); Inspect.fail(`${s.name} could not be drawn: ${(e as Error).message}`); });
    }));
    // Only the steps of this line: there is no room for more on a phone, and the page of each creature leads to its own steps.
    tabs.forEach((b, i) => { if (STEPS[i].line !== line) b.style.display = 'none'; });
    tabs.push(button(which, PLACES[line].length === 2 ? 'Both' : 'All three', () => { wish = ALL; tell(); beside(line).then(r => { if (wish === ALL) { row = r; Inspect.renew?.(); } }, e => { console.error(e); Inspect.fail(`They could not be drawn: ${(e as Error).message}`); }); }));
    const tell = () => { tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === wish))); time.style.display = again.style.display = wish === ALL ? 'none' : ''; history.replaceState(null, '', `${location.pathname}?step=${STEPS[wish]?.key ?? `all&line=${line}`}${seed ? `&seed=${seed}` : ''}${known.includes(came) ? `&from=${came}` : ''}${location.hash}`); };
    button(again, 'Again', play);
    tell(); bar.prepend(time, which, again); Look.one(which);

    const dock = document.getElementById('dock')!;
    Inspect({
      title: 'Evolutions', angles: false, home, near: 4, distant: 20,
      draw(view, w, h) { const dt = last ? Math.min(.1, view.time - last) : 0; last = view.time; if (!row) cross(dt); if (running && !row) { t = Math.min(now.seconds, t + dt); place(); if (t >= now.seconds) running = false; } after = !row && t < now.seconds ? 0 : after + (still ? 0 : dt); if (!row && !now.warm) warm(view, w, h); draw(view, w, h, dock.getBoundingClientRect().top / canvas.clientHeight); },
      stats: () => [...(row ? [] : [['s', t.toFixed(1)] as [string, string]]), ['triangles', (row ? row.map(e => e.form) : [now.old, now.new]).reduce((n, f) => { const g = f.grow(seed); return n + (g.ni + g.nh) / 3; }, 0).toLocaleString('en')]],
    });
  } catch (e) { console.error(e); Inspect.fail(`The evolutions could not be drawn: ${(e as Error).message}`); }
})();
