// The page that shows one thing alone: turn it, look at its joints or parts, compare it with its picture.
//
// `it` is what is shown:
//   title, inspiration   its name, and the address of its picture if it has one
//   home                 { yaw, pitch, far, focus: [x, y, z] }, the first view
//   near, distant        how close and how far the camera may go
//   parts                [{ name, id }], each of which can be shown alone
//   draw(view, w, h)     draws into the canvas `view`; `view` is like `home` with `part`, an id or -1,
//                        and `time` in seconds
//   bones(view, w, h)    joints as [{ x, y, name, parent }] in pixels of a w by h picture, if it has any
//   toggles              [{ name, key }], buttons that run view[key] smoothly between 0 and 1
//   tidy                 true puts the title and the readout on a small dark plate, clear to read over anything
//   stats()              extra lines for the readout, as [name, value]
const Inspect = ((it: Shown) => {
  type Eased = 'yaw' | 'pitch' | 'far' | 'charge';
  type Button = [label: string, act: (b: HTMLButtonElement) => void];
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, svg = $('bones'), body = document.body;
  const home = { pitch: 0, focus: [0, 0, 0] as Vec3, ...it.home }, near = it.near ?? home.far * .3, distant = it.distant ?? home.far * 2;
  const now: View = { ...home, focus: [...home.focus], part: -1, time: 0 }, goal: Pick<View, Eased> = { yaw: home.yaw, pitch: home.pitch, far: home.far };
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), STEEP = 1.5;
  if (it.tidy) body.classList.add('tidy');
  const zoom = (k: number) => { goal.far = clamp(goal.far * k, near, distant); };
  const turn = (x: number, y: number) => { goal.yaw -= x; goal.pitch = clamp(goal.pitch + y, -STEEP, STEEP); for (const b of angles) press(b, false); };

  // Buttons.
  const press = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
  const row = (name: string, entries: Button[]) => {
    const box = document.createElement('div'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name); $('bar').append(box);
    return entries.map(([label, act]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; press(b, false);
      b.addEventListener('click', () => act(b)); box.append(b); return b;
    });
  };
  const QUARTER = Math.PI / 2;
  const views: [label: string, yaw: number, pitch: number][] = [['Front', 0, 0], ['Side', QUARTER, 0], ['Back', Math.PI, 0], ['Top', 0, 1.3], ['Below', 0, -1.2]];
  const angles: HTMLButtonElement[] = row('Angle', views.map(([label, yaw, pitch]) => [label, b => {
    // The short way round.
    goal.yaw = home.yaw + yaw + Math.round((now.yaw - home.yaw - yaw) / (4 * QUARTER)) * 4 * QUARTER;
    goal.pitch = pitch ? pitch : home.pitch; goal.far = home.far;
    for (const a of angles) press(a, a === b);
  }]));
  press(angles[0], true);
  let rigged = false, shown = -1;
  const extra: Button[] = [], { bones, parts, inspiration } = it;
  if (bones) extra.push(['Rig', b => { rigged = !rigged; press(b, rigged); if (!rigged) svg.replaceChildren(); }]);
  if (parts?.length) extra.push(['Parts', b => {
    shown = shown + 1 < parts.length ? shown + 1 : -1;
    now.part = shown < 0 ? -1 : parts[shown].id;
    b.textContent = shown < 0 ? 'Parts' : parts[shown].name; press(b, shown >= 0);
  }]);
  for (const { name, key } of it.toggles || []) { now[key] = goal[key] = 0; extra.push([name, b => { const to = 1 - goal[key]!; goal[key] = to; press(b, to > 0); }]); }
  if (inspiration) extra.push(['Compare', b => {
    const on = body.classList.toggle('compare'), img = $('muse').querySelector('img')!;
    if (!img.src) img.src = inspiration;
    $('muse').hidden = !on; press(b, on);
  }]);
  if (extra.length) row('Show', extra);

  // Finger, mouse, keyboard and controller.
  const held = new Map<number, [x: number, y: number]>();
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', e => {
    const a = held.get(e.pointerId); if (!a) return;
    if (held.size === 1) turn((e.clientX - a[0]) * .0065, (e.clientY - a[1]) * .005);
    else {
      const [, o] = [...held].find(([k]) => k !== e.pointerId)!;
      zoom(Math.hypot(a[0] - o[0], a[1] - o[1]) / Math.max(20, Math.hypot(e.clientX - o[0], e.clientY - o[1])));
    }
    a[0] = e.clientX; a[1] = e.clientY;
  });
  for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, e => held.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -240, 240) * .0012)); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const steps: Record<string, [x: number, y: number] | undefined> = { ArrowLeft: [.15, 0], ArrowRight: [-.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }, step = steps[e.key];
    if (step) { turn(...step); e.preventDefault(); }
    if (e.key === '+' || e.key === '=') zoom(.92);
    if (e.key === '-') zoom(1.087);
  });
  const pad = (dt: number) => {
    let g; try { g = [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard'); } catch { return; }
    if (!g) return;
    const axis = (i: number) => { const v = g.axes[i] || 0, a = Math.abs(v); return a < .14 ? 0 : Math.sign(v) * (a - .14) / .86; };
    const x = axis(0) + axis(2), y = axis(1) + axis(3), z = (g.buttons[6]?.value || 0) - (g.buttons[7]?.value || 0);
    if (x || y) turn(-x * dt * 2.4, -y * dt * 1.8);
    if (z) zoom(Math.exp(z * dt * 1.2));
  };

  const line = (a: Joint, b: Joint) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); for (const [k, v] of [['x1', a.x], ['y1', a.y], ['x2', b.x], ['y2', b.y]] as const) l.setAttribute(k, String(v)); return l; };
  const skeleton = (bones: NonNullable<Shown['bones']>) => {
    const w = canvas.clientWidth, h = canvas.clientHeight, js = bones(now, w, h), out: SVGElement[] = [];
    for (const [i, j] of js.entries()) if (j.parent !== i) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.append(line(js[j.parent], j), line(js[j.parent], j)); out.push(g); }
    for (const j of js) {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', String(j.x)); c.setAttribute('cy', String(j.y)); c.setAttribute('r', '5');
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('x', String(j.x + 9)); t.setAttribute('y', String(j.y - 7)); t.textContent = j.name;
      out.push(c, t);
    }
    svg.replaceChildren(...out);
  };

  // The readout is always on. Every particle is always drawn: only the resolution may ever give way, it
  // says so when it does, and it comes back if that did not help. A phone that saves power holds the page
  // at a steady 30 frames a second, which fewer pixels cannot change.
  let scale = 1, trial: { mean: number; scale: number } | null = null, settled = false, gaps: number[] = [], last = 0, renewed = 0;
  const adapt = (mean: number) => {
    if (settled) return;
    if (trial) {
      if (mean > trial.mean * .93) { scale = trial.scale; settled = true; }
      trial = null; return;
    }
    if (mean > 25 && scale > .5) { trial = { mean, scale }; scale *= .8; }
  };
  // Something else is shown now, so the resolution gets a new chance.
  Inspect.renew = () => { scale = 1; trial = null; settled = false; gaps = []; };
  const show = () => {
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const lines = [`${(1000 / mean).toFixed(mean > 100 ? 1 : 0)} fps, ${mean.toFixed(1)} ms`, ...(it.stats?.() || []).map(([k, v]) => `${v} ${k}`),
      `${canvas.width} x ${canvas.height}${scale < 1 ? `, lowered to ${Math.round(scale * 100)}%` : ''}`];
    $('stats').textContent = lines.join(it.tidy ? ' · ' : '\n');
    return mean;
  };
  let beats = 0;
  const frame = (t: number) => {
    requestAnimationFrame(frame);
    if (Inspect.held) return;
    const gap = last ? Math.min(5000, t - last) : 16; last = t;
    const dt = Math.min(.05, gap / 1000), ease = 1 - Math.exp(-dt * 11);
    pad(dt);
    now.time = t / 1000;
    for (const k of Object.keys(goal) as Eased[]) now[k]! += (goal[k]! - now[k]!) * ease;
    const r = Math.min(2, devicePixelRatio || 1) * scale;
    const w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    it.draw(now, w, h);
    if (rigged && bones) skeleton(bones);
    if (++beats > 10) gaps.push(gap);
    if (gaps.length && t - renewed > 700) { const mean = show(); renewed = t; if (gaps.length > 8 || mean > 80) adapt(mean); gaps = []; }
    if (beats === 1) { $('note').style.opacity = '0'; Inspect.ready = true; }
  };
  document.addEventListener('visibilitychange', () => { gaps = []; last = 0; });
  requestAnimationFrame(frame);
}) as Inspector;
Inspect.fail = message => { const n = document.getElementById('note')!; n.textContent = message; n.style.opacity = '1'; };
