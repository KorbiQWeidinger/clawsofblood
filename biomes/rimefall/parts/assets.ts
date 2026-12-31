// The stage of the page that shows an asset from all sides: which versions, where they stand and where the camera is.
// biomes/rimefall/host.ts draws them; what there is to see comes from biomes/rimefall/gallery.blood. It works like the page of Voltwood.
//
//   ?ice-arch=4821          one version alone
//   ?ice-arch=4821,77,1203  several side by side
//   nothing                 leads to the biome's page, where all assets are

{
  const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
  const canvas = $<HTMLCanvasElement>('view'), field = $<HTMLInputElement>('number'), tags = $('tags');
  const /* Metres above the ice, so that everything is seen alone. */ HIGH = 45, MOST = 9999, clamp = (a: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, a));
  const START = { yaw: 2.35, tilt: .3, zoom: 1 };
  const beside = new URL((document.currentScript as HTMLScriptElement).src);
  const eye = { ...START };
  let world: Rime.World, cam: Rime.Camera, made: Rime.Pieces, asset: Rime.Asset, numbers: number[] = [], pieces: Rime.Piece[] = [], many = false;

  // Where everything stands. Seen from the camera, versions side by side keep their places when it turns, so each turns where it is.

  const spots: { p: Rime.Piece; x: number; y: number; z: number; low: number }[] = [];
  const box = { r: 1, lo: 0, hi: 1, cols: 1, rows: 1, wide: 1, high: 1 };
  const arrange = () => {
    const wide = canvas.clientWidth > canvas.clientHeight, n = pieces.length;
    const lift = (p: Rime.Piece) => p.isle ? -p.lo : Math.max(p.r * .55, -p.lo);
    box.r = Math.max(...pieces.map(p => p.r)); box.hi = Math.max(...pieces.map(p => p.hi)); box.lo = Math.max(...pieces.map(lift));
    box.cols = n === 1 ? 1 : canvas.clientWidth > canvas.clientHeight * 1.8 ? 6 : wide ? 3 : 2; box.rows = Math.ceil(n / box.cols);
    const t = eye.tilt, sn = Math.sin(t), cs = Math.cos(t), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    box.wide = box.r * 2.15; box.high = (box.hi + box.lo) * cs + 2 * box.r * Math.abs(sn) + (n > 1 ? .3 * box.r : 0);
    const high = level(); spots.length = 0;
    pieces.forEach((p, i) => {
      const row = Math.floor(i / box.cols), inRow = Math.min(box.cols, n - row * box.cols), a = (i % box.cols - (inRow - 1) / 2) * box.wide, b = ((box.rows - 1) / 2 - row) * box.high;
      // Rows climb away from the camera, square to its view.
      const home = p.isle ? { x: p.isle.x, y: 0, z: p.isle.z } : { x: 0, y: high, z: 0 };
      spots.push({ p, x: home.x + cy * a + sy * sn * b, y: home.y + cs * b, z: home.z + sy * a - cy * sn * b, low: lift(p) });
    });
  };
  /** The height of the middle, so that the lowest row is above the ice as well. */
  const level = () => HIGH + (box.rows - 1) * box.high * .5;
  /** The part of the page that no buttons cover, in its pixels. */
  const room = () => ({ top: document.querySelector('header')!.getBoundingClientRect().bottom, bottom: document.querySelector('footer')!.getBoundingClientRect().top });
  const step = () => {
    keysTurn(); let there = true;
    for (const p of pieces) if (!made.measure(p, 0)) there = false;
    arrange();
    const W = canvas.clientWidth, H = canvas.clientHeight, { top, bottom } = room(), free = Math.max(80, bottom - top);
    // The opening angle for this shape of window, see `look` in sky.blood.
    const tan = world.uni()[27] || .6;
    const high = box.rows * box.high, wide = box.cols * box.wide;
    const fit = Math.max(high / 2 / (tan * free / H), wide / 2 / (tan * W / H)) * 1.06 + box.r * .6;
    const d = Math.max(.2, fit * eye.zoom), shift = ((top + bottom) / 2 - H / 2) / (H / 2) * tan * d;
    const cs = Math.cos(eye.tilt), sn = Math.sin(eye.tilt), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    const one = spots.length === 1 ? spots[0] : null, mid = (box.hi - box.lo) / 2, home = one ?? { x: 0, y: level(), z: 0 };
    cam.pitch = -eye.tilt;
    // Back along the view, then up by what the buttons cover.
    cam.x = home.x - sy * cs * d + sy * sn * shift; cam.y = home.y + mid + sn * d + cs * shift; cam.z = home.z + cy * cs * d - cy * sn * shift;
    label(); tell(there); $('note').hidden = there;
  };
  /** Their front, where a den has its door, looks at the camera first. */
  const TURN = { c: Math.cos(.5 - START.yaw), s: Math.sin(.5 - START.yaw) };
  const scene = (): Rime.Scene => {
    const i = pieces[0]?.isle; if (i) return { cut: [i.x, i.z, i.far], fine: 4 };
    return { only: spots.flatMap(s => [{ shape: s.p.shape, x: s.x, y: s.y, z: s.z, ...TURN, size: 1, tint: .5 }, { shape: Math.max(20, Math.round(s.p.r * 112)), x: s.x, y: s.y, z: s.z, ...TURN, size: 1, tint: .5 }]) };
  };

  // Words and numbers

  const count = (n: number) => Math.round(n).toLocaleString('en');
  const metres = (m: number) => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(m < 10 ? 1 : 0)} m`;
  let gaps: number[] = [], last = 0, renewed = 0;
  const tell = (there: boolean) => {
    const now = performance.now(); if (last && now - last < 1000) gaps.push(now - last); last = now;
    if (now - renewed < 500 || !gaps.length) return;
    renewed = now;
    const fps = 1000 * gaps.length / gaps.reduce((a, b) => a + b, 0); gaps = [];
    const facts = [`${fps.toFixed(0)} fps`, `${count(world.drawn.triangles)} triangles in view`];
    const p = pieces[0];
    if (pieces.length === 1) {
      if (p.triangles) facts.push(`${count(p.triangles)} for it alone, up close`, `${metres(p.hi)} tall`);
      if (p.isle) facts.push(`in the fjord at ${p.isle.x.toFixed(0)}, ${p.isle.z.toFixed(0)}`);
    }
    const sharp = canvas.width / canvas.clientWidth / Math.min(devicePixelRatio, 3); if (sharp < .98) facts.push(`${Math.round(sharp * 100)}% resolution`);
    if (!there) facts.push('growing');
    $('facts').textContent = facts.join(' · ');
  };
  const label = () => {
    if (!tags.childElementCount) return;
    const m = world.uni(), W = canvas.clientWidth, H = canvas.clientHeight;
    spots.forEach((s, i) => {
      const x = s.x - cam.x, y = s.y - s.low * 1.25 - cam.y, z = s.z - cam.z, w = m[3] * x + m[7] * y + m[11] * z + m[15], tag = tags.children[i] as HTMLElement; if (!tag) return;
      const px = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * W, py = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * H;
      tag.hidden = w <= 0; tag.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`;
    });
  };

  // Choosing

  const random = () => 1 + Math.floor(Math.random() * MOST);
  const some = (n: number) => { const s = new Set<number>(); while (s.size < n) s.add(random()); return [...s]; };
  const address = () => `?${asset.word}=${numbers.join(',')}`;
  const show = (a: Rime.Asset, list: number[], push = true) => {
    const other = a !== asset;
    asset = a; numbers = list; many = list.length > 1; 
    if (push) history.pushState({ deep: (history.state?.deep ?? 0) + 1 }, '', address() + location.hash);
    pieces = list.map(n => made.grow(a, n));
    if (other) Object.assign(eye, START);
    if (pieces[0].isle) cam.yaw = pieces[0].isle.yaw; else if (other) cam.yaw = START.yaw;
    eye.zoom = 1;
    document.title = `${name()} · Rimefall · Claws of Blood`; $('title').textContent = name();
    tags.replaceChildren(...(pieces.length > 1 ? pieces.map(p => {
      const b = document.createElement('button'); b.textContent = String(p.number); b.onclick = () => show(p.asset, [p.number]); return b;
    }) : []));
    field.value = many ? '' : String(list[0] ?? ''); field.placeholder = 'Number';
    // Every fall is at one place only, so there is nothing to put beside it.
    $('many').hidden = a.how === 'isle';
    $('many').setAttribute('aria-pressed', String(many)); $('random').setAttribute('aria-label', many ? 'Six random versions' : 'A random version');
    ($('back') as HTMLButtonElement).disabled = !history.state?.deep;
    const own = $('own'); own.hidden = a.how === 'isle'; const held = own.contains(document.activeElement); own.replaceChildren();
    if (!own.hidden) {
      own.append('In the fjord:');
      for (const n of a.own) { const b = document.createElement('button'); b.textContent = String(n); b.setAttribute('aria-pressed', String(!many && list[0] === n)); b.onclick = () => show(a, [n]); own.append(b); }
    }
    if (held) own.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    $<HTMLAnchorElement>('back-to').href = `../${a.word}/`;
  };
  const name = () => many ? `${asset.name}, ${numbers.length} versions` : `${asset.name} ${numbers[0]}`;
  const read = () => {
    for (const [word, value] of new URLSearchParams(location.search)) {
      const a = made.assets.find(q => q.word === word); if (!a) continue;
      const list = [...new Set(value.split(',').map(v => parseInt(v, 10)).filter(v => v >= 1 && v <= MOST))].slice(0, a.how === 'isle' ? 1 : 6);
      return show(a, list.length ? list : [a.own[0] ?? random()], false);
    }
    location.replace('../');
  };
  const begin = async () => {
    world = await Rimefall(canvas, new URL('.', beside).href, beside.search.slice(1)); cam = world.cam; made = RimePieces(world);
    world.instant = true; cam.yaw = START.yaw; (window as unknown as { rimefall: object }).rimefall = Object.assign(world, { ready: true });
    $('random').onclick = () => show(asset, some(many ? 6 : 1));
    $('many').onclick = () => many ? show(asset, [numbers[0]]) : show(asset, [...new Set([numbers[0], ...asset.own, 1, 2, 3, 4, 5, 6])].slice(0, 6));
    $('back').onclick = () => history.back();
    const typed = () => { const n = parseInt(field.value, 10); if (n >= 1 && n <= MOST) { if (many || n !== numbers[0]) show(asset, [n]); } else field.value = many ? '' : String(numbers[0]); };
    field.onfocus = () => field.select();
    field.onchange = typed; field.onkeydown = e => { if (e.key === 'Enter') field.blur(); };
    let quiet = 0;
    $('copy').onclick = async () => {
      const b = $('copy'); clearTimeout(quiet);
      try { await navigator.clipboard.writeText(`${name()}: ${new URL(address(), location.href)}`); b.textContent = 'Copied'; } catch { b.textContent = 'Failed'; }
      quiet = setTimeout(() => { b.textContent = 'Copy'; }, 1600);
    };
    addEventListener('popstate', read);
    read(); let then = 0;
    const tick = (now: number) => {
      requestAnimationFrame(tick); if (!pieces.length) return;
      world.clock += Math.min(.1, (now - then) / 1000); then = now;
      const r = Math.min(matchMedia('(pointer: coarse)').matches ? 1.76 : 2, devicePixelRatio || 1), w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      step(); world.draw(w, h, scene());
    };
    requestAnimationFrame(tick);
  };

  // Touch, mouse and keys

  const fingers = new Map<number, { x: number; y: number }>(); let apart = 0, went = 0;
  const turn = (dx: number, dy: number) => { cam.yaw -= dx * .008; if (pieces.length === 1) eye.tilt = clamp(eye.tilt + dy * .006, -.5, 1.45); };
  const zoom = (k: number) => { eye.zoom = clamp(eye.zoom * k, .12, 3); };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); if (!fingers.size) went = 0; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) apart = spread(); if (document.activeElement === field) field.blur(); });
  canvas.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; went += Math.hypot(dx, dy);
    if (fingers.size === 1) turn(dx, dy); else if (fingers.size === 2) { const now = spread(); zoom(apart / Math.max(1, now)); apart = now; went = 99; }
  });
  const lift = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size === 2) apart = spread();
    if (e.type !== 'pointerup' || fingers.size || went > 8 || pieces.length < 2) return;
    // A tap beside a number opens it as well.
    let best = 90, hit = -1;
    [...tags.children].forEach((t, i) => { const r = t.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - e.clientX, (r.y - 40 - e.clientY) * .7); if (d < best) { best = d; hit = i; } });
    if (hit >= 0) show(pieces[hit].asset, [pieces[hit].number]);
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0015))); }, { passive: false });
  const held = new Set<string>();
  canvas.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code.startsWith('Arrow') || e.key === '+' || e.key === '-') { held.add(e.key); e.preventDefault(); }
    else if (e.code === 'Space' && !e.repeat) { e.preventDefault(); show(asset, some(many ? 6 : 1)); }
  });
  addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear());
  function keysTurn() {
    if (!held.size) return;
    const on = (k: string) => held.has(k) ? 1 : 0;
    turn((on('ArrowRight') - on('ArrowLeft')) * 4, (on('ArrowDown') - on('ArrowUp')) * 4); zoom(1 - .02 * (on('+') - on('-')));
  }

  begin().catch(e => { console.error(e); $('note').textContent = `Rimefall could not be drawn: ${(e as Error).message}`; });
}
