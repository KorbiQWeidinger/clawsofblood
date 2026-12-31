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
//   toggles              [{ name, key }], buttons that run view[key] smoothly between 0 and 1; with `aside` it is then seen from the side
//   angles               false leaves out the buttons for angles, where one turns it by hand
//   panel                what stands below the object, or beside it on a wide screen, such as its name and its looks;
//                        the buttons for angles and the like then wait behind "Tools"
//   acts                 [{ name, go }], large buttons to other pages; `go` gives the address
//   fits                 how to show the object in the part of the page the panel leaves free: tan(aspect), half the
//                        height of the picture at one metre, and half the width and height to keep in sight at home.far
//   whole()              true while the whole page is needed instead, such as for several of them; one() ends that
//   stats()              extra lines for the readout, as [name, value]
const Inspect = ((it: Shown) => {
  type Eased = 'yaw' | 'pitch' | 'far' | Toggle;
  type Button = [label: string, act: (b: HTMLButtonElement) => void];
  const $ = (id: string) => document.getElementById(id)!, canvas = $('view') as HTMLCanvasElement, svg = $('bones'), body = document.body;
  const home = { pitch: 0, focus: [0, 0, 0] as Vec3, ...it.home }, near = it.near ?? home.far * .3, distant = it.distant ?? home.far * 2;
  const now: View = { ...home, focus: [...home.focus], part: -1, time: 0 }, goal: Pick<View, Eased> = { yaw: home.yaw, pitch: home.pitch, far: home.far };
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), STEEP = 1.5;
  const zoom = (k: number) => { goal.far = clamp(goal.far * k, near, distant); };
  const turn = (x: number, y: number) => { goal.yaw -= x; goal.pitch = clamp(goal.pitch + y, -STEEP, STEEP); for (const b of angles) press(b, false); };

  // Buttons.
  const press = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
  const row = (name: string, entries: Button[]) => {
    const box = document.createElement('div'); box.className = 'glass tabs'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', name); $('bar').append(box);
    return entries.map(([label, act]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; press(b, false);
      b.addEventListener('click', () => act(b)); box.append(b); return b;
    });
  };
  const QUARTER = Math.PI / 2;
  const views: [label: string, yaw: number, pitch: number][] = [['Front', 0, 0], ['Side', QUARTER, 0], ['Behind', Math.PI, 0], ['Top', 0, 1.3], ['Below', 0, -1.2]];
  const angles: HTMLButtonElement[] = it.angles === false ? [] : row('Angle', views.map(([label, yaw, pitch]) => [label, b => {
    // The short way round.
    goal.yaw = home.yaw + yaw + Math.round((now.yaw - home.yaw - yaw) / (4 * QUARTER)) * 4 * QUARTER;
    goal.pitch = pitch ? pitch : home.pitch; goal.far = home.far;
    for (const a of angles) press(a, a === b);
  }]));
  if (angles.length) { press(angles[0], true); Look.one(angles[0].parentElement!); }
  let rigged = false, shown = -1;
  const extra: Button[] = [], { bones, parts, inspiration } = it;
  if (bones) extra.push(['Rig', b => { rigged = !rigged; press(b, rigged); if (!rigged) svg.replaceChildren(); }]);
  let apart: HTMLButtonElement | null = null;
  const pick = (i: number) => { shown = i; now.part = i < 0 ? -1 : parts![i].id; if (apart) { apart.textContent = i < 0 ? 'Parts' : `Parts: ${parts![i].name}`; press(apart, i >= 0); } };
  if (parts?.length) extra.push(['Parts', b => { apart = b; pick(shown + 1 < parts.length ? shown + 1 : -1); }]);
  for (const { name, key, aside } of it.toggles || []) { now[key] = goal[key] = 0; extra.push([name, b => { const to = 1 - goal[key]!; goal[key] = to; press(b, to > 0); if (aside) angles[to]?.click(); }]); }
  let beside: HTMLButtonElement | null = null;
  if (inspiration) extra.push(['Compare', b => {
    beside = b;
    const on = body.classList.toggle('compare'), img = $('muse').querySelector('img')!;
    if (!img.src) img.src = inspiration;
    $('muse').hidden = !on; press(b, on); if (on) pick(-1);
  }]);
  if (extra.length) row('Show', extra);

  // The panel, and the large buttons below everything.
  const dock = $('dock'), { panel, fits } = it;
  if (panel) { body.classList.add('panel'); const veil = document.createElement('div'); veil.id = 'veil'; $('stage').after(veil); dock.prepend(...panel); }
  if (it.acts || panel) {
    const acts = document.createElement('div'); acts.className = 'acts'; dock.append(acts);
    for (const { name, go } of it.acts ?? []) { const a = document.createElement('a'); a.className = 'act glass'; a.textContent = name; a.href = go(); a.addEventListener('click', () => { a.href = go(); }); acts.append(a); }
    if (panel) { const b = Look.button('act glass', 'Tools', () => { if (body.classList.contains('compare')) beside?.click(); if (it.whole?.()) it.one?.(); else Inspect.tools!(!body.classList.contains('tools')); }); acts.append(b); Inspect.tools = on => { body.classList.toggle('tools', on); b.textContent = on ? 'Done' : 'Tools'; }; }
  }
  const glide = Look.glide(dock);
  new ResizeObserver(() => document.documentElement.style.setProperty('--dock', `${dock.offsetHeight}px`)).observe(dock);
  // The object stands in the middle of what the panel leaves free, and as large as it fits there.
  const placed = (w: number, h: number): View => {
    // Beside its picture it has half the page, so the camera comes closer, unless that half is wide and low.
    if (body.classList.contains('compare')) return w > h * 1.2 ? now : { ...now, far: now.far * .75 };
    if (!panel || !fits || it.whole?.()) return now;
    const r = dock.getBoundingClientRect(), W = canvas.clientWidth, H = canvas.clientHeight, beside = r.left > W * .3, top = 56 / H;
    const x = beside ? r.left / W - 1 : 0, y = beside ? 0 : 1 - r.top / H - top, wide = beside ? r.left / W : 1, tall = beside ? .94 : Math.max(.2, r.top / H - top);
    const tan = fits.tan(w / h), k = Math.max(fits.wide / (tan * w / h * home.far * wide), fits.tall / (tan * home.far * tall)), far = now.far * k, a = -x * tan * w / h * far, b = -y * tan * far;
    const sy = Math.sin(now.yaw), cy = Math.cos(now.yaw), sp = Math.sin(now.pitch), cp = Math.cos(now.pitch), [p, q, s] = now.focus;
    return { ...now, far, focus: [p + cy * a - sp * sy * b, q + cp * b, s - sy * a - sp * cy * b] };
  };

  // Finger, mouse, keyboard and controller. On a controller the sticks turn it, the cross and A use the buttons.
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
    for (const k of Look.pad(false)) if (Look.WAYS[k]) glide.step(...Look.WAYS[k]); else if (k === 'do') glide.press(); else if (k === 'back') ($('back') as HTMLAnchorElement).click();
    let g; try { g = [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard'); } catch { return; }
    if (!g) return;
    const axis = (i: number) => { const v = g.axes[i] || 0, a = Math.abs(v); return a < .14 ? 0 : Math.sign(v) * (a - .14) / .86; };
    const x = axis(0) + axis(2), y = axis(1) + axis(3), z = (g.buttons[6]?.value || 0) - (g.buttons[7]?.value || 0);
    if (x || y) turn(-x * dt * 2.4, -y * dt * 1.8);
    if (z) zoom(Math.exp(z * dt * 1.2));
  };

  const line = (a: Joint, b: Joint) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); for (const [k, v] of [['x1', a.x], ['y1', a.y], ['x2', b.x], ['y2', b.y]] as const) l.setAttribute(k, String(v)); return l; };
  const skeleton = (bones: NonNullable<Shown['bones']>) => {
    const w = canvas.clientWidth, h = canvas.clientHeight, js = bones(placed(w, h), w, h), out: SVGElement[] = [];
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
  // Something else is shown now, so the resolution gets a new chance. The time it took to get ready does not count.
  Inspect.renew = () => { scale = 1; trial = null; settled = false; gaps = []; last = 0; };
  const show = () => {
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const lines = [`${(1000 / mean).toFixed(mean > 100 ? 1 : 0)} fps, ${mean.toFixed(1)} ms`, ...(it.stats?.() || []).map(([k, v]) => `${v} ${k}`),
      `${canvas.width} x ${canvas.height}${scale < 1 ? `, lowered to ${Math.round(scale * 100)}%` : ''}`];
    $('stats').textContent = lines.join('\n');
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
    body.classList.toggle('many', !!it.whole?.()); it.draw(placed(w, h), w, h);
    if (rigged && bones) skeleton(bones);
    if (++beats > 10) gaps.push(gap);
    if (gaps.length && t - renewed > 700) { const mean = show(); renewed = t; if (gaps.length > 8 || mean > 80) adapt(mean); gaps = []; }
    if (beats === 1) { $('note').style.opacity = '0'; Inspect.ready = true; }
  };
  document.addEventListener('visibilitychange', () => { gaps = []; last = 0; });
  requestAnimationFrame(frame);
}) as Inspector;
Inspect.fail = message => { const n = document.getElementById('note')!; n.textContent = message; n.style.opacity = '1'; };
/** Two rows to choose from, attacks and other moves, above all other buttons. Gives back what marks the one that is shown. */
Inspect.moves = (list, pick) => {
  const bar = document.getElementById('bar')!, boxes = [true, false].map(attack => {
    const box = document.createElement('div'); box.className = 'glass tabs long'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', attack ? 'Attacks' : 'Moves');
    return { attack, box };
  }), all = list.map(m => { const b = Look.button('', '', () => pick(m.key)); b.textContent = m.name; boxes.find(r => r.attack === !!m.attack)!.box.append(b); return b; });
  bar.prepend(...boxes.map(r => r.box).filter(b => b.childElementCount));
  return key => list.forEach((m, i) => {
    const b = all[i], box = b.parentElement!; b.setAttribute('aria-pressed', String(m.key === key));
    if (m.key === key) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2 });
  });
};
