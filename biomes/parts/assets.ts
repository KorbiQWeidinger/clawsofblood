// The page that shows an asset of a biome from all sides: which versions, where they stand, where the camera is, and all buttons,
// touches and keys. It is the same for every biome. What differs, above all how things are made and drawn, is a `Stage` that the
// biome's own parts/stage.ts brings. What there is to see comes from ASSETS in the biome's gallery.blood.
//
//   ?fern=4821              one version alone
//   ?fern=4821,77,1203      several side by side
//   nothing                 leads to the biome's page, where all assets are

/** One line of ASSETS. */
interface Asset { id: number; word: string; name: string; wide: number; tall: number; how: string; own: number[] }

declare namespace AssetPage {
  /** One version of an asset. `r`, `lo` and `hi` are its reach sideways, down and up, guessed until it has been made. */
  interface Piece { asset: Asset; readonly r: number; readonly lo: number; readonly hi: number; number: number }
  /** Where a version stands, and how far below that its number is shown. */
  interface Spot<P> { p: P; x: number; y: number; z: number; low: number }
  interface Words { count(n: number): string; metres(m: number): string }
  /** What a biome brings. */
  interface Stage<P extends Piece> {
    /** The name of the biome, and what its land is called: 'In the sea:' stands before the versions that grow there. */
    biome: string; land: string;
    cam: { x: number; y: number; z: number; yaw: number; pitch: number };
    /** The numbers of the last picture's camera, and which of them is its opening angle for this shape of window. */
    uni(): Float32Array; angle: number;
    assets: Asset[]; grow(a: Asset, number: number): P;
    /** From where things are seen first. */
    yaw: number; tilt(a: Asset): number;
    /** How high the middle of the picture lies, where `half` is the way from there to the lowest row. */
    level(half: number): number;
    /** How far a version reaches sideways and down, with the ground it stands on. */
    reach(p: P): number; below(p: P): number;
    /** A version that is a piece of the land stays where it is, if it is alone. */
    home?(p: P): { x: number; y: number; z: number } | undefined;
    /** The side from which a version has to be seen, if it has one. */
    front?(p: P): number | undefined;
    /** The land has each of these at one place only, so there is nothing to put beside it. */
    single?(a: Asset): boolean;
    /** There is no such version. */
    lost?(p: P): boolean;
    /** What the line at the top says: triangles in the picture, something about a version that is alone, and whether anything is still being made. */
    triangles(): number; facts(p: P, words: Words): string[]; growing(): boolean;
  }
}

/** Opens the page on what its address says. `step` moves the camera, `tell` renews the numbers, and `run` draws picture after picture, with `sharp` pixels for each of the page's. */
const AssetPage = <P extends AssetPage.Piece>(stage: AssetPage.Stage<P>) => {
  const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
  const canvas = $<HTMLCanvasElement>('view'), field = $<HTMLInputElement>('number'), tags = $('tags'), { cam } = stage;
  const MOST = 9999, clamp = (a: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, a));
  const eye = { tilt: 0, zoom: 1 };
  let asset: Asset, numbers: number[] = [], pieces: P[] = [], many = false;

  // Where everything stands. Seen from the camera, versions side by side keep their places when it turns, so each turns where it is.

  const spots: AssetPage.Spot<P>[] = [], box = { r: 1, lo: 0, hi: 1, cols: 1, rows: 1, wide: 1, high: 1 };
  const level = () => stage.level((box.rows - 1) * box.high * .5);
  const arrange = () => {
    const wide = canvas.clientWidth > canvas.clientHeight, n = pieces.length;
    box.r = Math.max(...pieces.map(stage.reach)); box.hi = Math.max(...pieces.map(p => p.hi)); box.lo = Math.max(...pieces.map(stage.below));
    box.cols = n === 1 ? 1 : canvas.clientWidth > canvas.clientHeight * 1.8 ? 6 : wide ? 3 : 2; box.rows = Math.ceil(n / box.cols);
    const t = eye.tilt, sn = Math.sin(t), cs = Math.cos(t), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    box.wide = box.r * 2.15; box.high = (box.hi + box.lo) * cs + 2 * box.r * Math.abs(sn) + (n > 1 ? .3 * box.r : 0);
    const middle = { x: 0, y: level(), z: 0 }; spots.length = 0;
    pieces.forEach((p, i) => {
      // Rows climb away from the camera, square to its view.
      const row = Math.floor(i / box.cols), inRow = Math.min(box.cols, n - row * box.cols), a = (i % box.cols - (inRow - 1) / 2) * box.wide, b = ((box.rows - 1) / 2 - row) * box.high;
      const home = n === 1 && stage.home?.(p) || middle;
      spots.push({ p, x: home.x + cy * a + sy * sn * b, y: home.y + cs * b, z: home.z + sy * a - cy * sn * b, low: stage.below(p) });
    });
  };
  const step = () => {
    if (!pieces.length) return; keysTurn(); arrange();
    // The part of the page that no buttons cover, in its pixels.
    const W = canvas.clientWidth, H = canvas.clientHeight, top = document.querySelector('header')!.getBoundingClientRect().bottom, bottom = document.querySelector('footer')!.getBoundingClientRect().top, free = Math.max(80, bottom - top);
    const tan = stage.uni()[stage.angle] || .6, high = box.rows * box.high, wide = box.cols * box.wide;
    const fit = Math.max(high / 2 / (tan * free / H), wide / 2 / (tan * W / H)) * 1.06 + box.r * .6, d = Math.max(.2, fit * eye.zoom), shift = ((top + bottom) / 2 - H / 2) / (H / 2) * tan * d;
    const cs = Math.cos(eye.tilt), sn = Math.sin(eye.tilt), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), mid = (box.hi - box.lo) / 2, home = spots.length === 1 ? spots[0] : { x: 0, y: level(), z: 0 };
    cam.pitch = -eye.tilt;
    // Back along the view, then up by what the buttons cover.
    cam.x = home.x - sy * cs * d + sy * sn * shift; cam.y = home.y + mid + sn * d + cs * shift; cam.z = home.z + cy * cs * d - cy * sn * shift;
  };

  // Words and numbers

  const count = (n: number) => Math.round(n).toLocaleString('en');
  const metres = (m: number) => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(m < 10 ? 1 : 0)} m`;
  let gaps: number[] = [], last = 0, renewed = 0;
  const fact = () => {
    const now = performance.now(); if (last && now - last < 1000) gaps.push(now - last); last = now;
    if (now - renewed < 500 || !gaps.length) return;
    renewed = now;
    const fps = 1000 * gaps.length / gaps.reduce((a, b) => a + b, 0); gaps = [];
    const facts = [`${fps.toFixed(0)} fps`, `${count(stage.triangles())} triangles in view`];
    if (pieces.length === 1) facts.push(...stage.facts(pieces[0], { count, metres }));
    const sharp = canvas.width / canvas.clientWidth / Math.min(devicePixelRatio, 3); if (sharp < .98) facts.push(`${Math.round(sharp * 100)}% resolution`);
    if (stage.growing()) facts.push('growing');
    $('facts').textContent = facts.join(' · ');
  };
  const label = () => {
    if (!tags.childElementCount) return;
    const m = stage.uni(), W = canvas.clientWidth, H = canvas.clientHeight;
    spots.forEach((s, i) => {
      const x = s.x - cam.x, y = s.y - s.low * 1.25 - cam.y, z = s.z - cam.z, w = m[3] * x + m[7] * y + m[11] * z + m[15], tag = tags.children[i] as HTMLElement; if (!tag) return;
      const px = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * W, py = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * H;
      tag.hidden = w <= 0; tag.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`;
    });
  };
  const tell = () => { label(); fact(); };

  // Choosing

  const random = () => 1 + Math.floor(Math.random() * MOST);
  const some = (n: number) => { const s = new Set<number>(); while (s.size < n) s.add(random()); return [...s]; };
  const address = () => `?${asset.word}=${numbers.join(',')}`;
  const show = (a: Asset, list: number[], push = true) => {
    const other = a !== asset;
    asset = a; numbers = list; many = list.length > 1;
    if (push) history.pushState({ deep: (history.state?.deep ?? 0) + 1 }, '', address() + location.hash);
    const wanted = list.map(n => stage.grow(a, n)); pieces = wanted.filter(p => !stage.lost?.(p));
    const front = pieces.length ? stage.front?.(pieces[0]) : undefined;
    if (other) eye.tilt = stage.tilt(a); if (other || front !== undefined) cam.yaw = front ?? stage.yaw;
    eye.zoom = 1;
    document.title = `${name()} · ${stage.biome} · Claws of Blood`; $('title').textContent = pieces.length === wanted.length ? name() : `No ${a.name.toLowerCase()} found for this number`;
    tags.replaceChildren(...(pieces.length > 1 ? pieces.map(p => {
      const b = document.createElement('button'); b.textContent = String(p.number); b.onclick = () => show(p.asset, [p.number]); return b;
    }) : []));
    field.value = many ? '' : String(list[0] ?? ''); field.placeholder = 'Number';
    $('many').hidden = !!stage.single?.(a);
    $('many').setAttribute('aria-pressed', String(many)); $('random').setAttribute('aria-label', many ? 'Six random versions' : 'A random version');
    ($('back') as HTMLButtonElement).disabled = !history.state?.deep;
    const own = $('own'); own.hidden = !a.own.length || a.how === 'isle'; const held = own.contains(document.activeElement); own.replaceChildren();
    if (!own.hidden) {
      own.append(`In the ${stage.land}:`);
      for (const n of a.own) { const b = document.createElement('button'); b.textContent = String(n); b.setAttribute('aria-pressed', String(!many && list[0] === n)); b.onclick = () => show(a, [n]); own.append(b); }
    }
    if (held) own.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    $<HTMLAnchorElement>('back-to').href = `../${a.word}/`;
  };
  const name = () => many ? `${asset.name}, ${numbers.length} versions` : `${asset.name} ${numbers[0]}`;
  const read = () => {
    for (const [word, value] of new URLSearchParams(location.search)) {
      const a = stage.assets.find(q => q.word === word); if (!a) continue;
      const list = [...new Set(value.split(',').map(v => parseInt(v, 10)).filter(v => v >= 1 && v <= MOST))].slice(0, stage.single?.(a) ? 1 : 6);
      return show(a, list.length ? list : [a.own[0] ?? random()], false);
    }
    location.replace('../');
  };
  const open = () => {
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
    read();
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

  const run = (world: { clock: number }, sharp: (gap: number) => number, draw: (w: number, h: number) => void) => {
    let before = 0;
    const tick = (now: number) => {
      requestAnimationFrame(tick); const gap = before ? now - before : 16; before = now; world.clock += Math.min(.1, gap / 1000);
      const r = sharp(gap), w = Math.max(2, Math.round(canvas.clientWidth * r)), h = Math.max(2, Math.round(canvas.clientHeight * r)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      draw(w, h);
    };
    requestAnimationFrame(tick);
  };

  open();
  return { get pieces() { return pieces; }, spots, step, tell, run };
};
