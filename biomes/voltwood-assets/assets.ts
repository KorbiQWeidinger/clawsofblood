// The stage of the asset page: which versions of which asset are carved, where they stand and where the camera is.
// All carving, drawing and choosing of simpler forms is the forest's own, in biomes/voltwood-forest/host.js; what there
// is to see comes from biomes/voltwood/gallery.blood.
//
//   ?fern=4821              one version alone
//   ?fern=4821,77,1203      several side by side
//   nothing                 one of everything, each shown equally large

/** Something carved: a shape made for one distance, or a square of land. The host adds what it needs to draw it. */
interface Form {
  k: string; gallery: number[]; shape?: number; lod: number; state: number; rank: number; shown: number;
  loose: unknown[]; solid?: number; leaves?: number; water?: number; sheets?: number;
  l: number; tx: number; tz: number; dx?: number; dy?: number; dz?: number; d: number;
}
interface Carved { key: string; failed?: number; out: ArrayBuffer; lo: number; hi: number }
/** Something standing somewhere, as the host's `stand` takes it. */
interface Standing { shape: number; x: number; y: number; z: number; c: number; s: number; size: number; beat: number }
interface Host {
  x: VoltwoodModule; alloc(bytes: number): number; uni(): Float32Array; errands: object[];
  shapes: Form[][]; reach: number[][]; settle(form: Form, m: Carved): void; discard(form: Form): void;
}
interface Window {
  Stage: { cam: object; open(h: Host): void; arrive(m: Carved): void; plan(stand: (p: Standing) => void, chosen: Set<Form>): void };
  voltwood: { Q: { detail: number }; parts: { mist: number }; drawn: { triangles: number } };
}

{
  interface Asset { id: number; word: string; name: string; wide: number; tall: number; how: string; own: number[] }
  /** One version of an asset. `r`, `lo` and `hi` are its reach sideways and up, guessed until it has been carved. */
  interface Piece { asset: Asset; number: number; forms: Form[]; slot: number; r: number; lo: number; hi: number; triangles: number; seen: number; stand?: Standing; isle?: Isle }
  interface Isle { x: number; y: number; z: number; x0: number; z0: number; x1: number; z1: number; props: Standing[]; tiles: Map<string, Form> }

  const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
  const canvas = $<HTMLCanvasElement>('view'), field = $<HTMLInputElement>('number'), tags = $('tags');
  const TILE = 16, /* Metres above the haze that lies over the mist. */ HIGH = 45, MOST = 9999, clamp = (a: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, a));
  const START = { yaw: 2.35, tilt: .3, zoom: 1 };
  const cam = { x: 0, y: 2, z: 0, yaw: START.yaw, pitch: 0, step };
  const eye = { ...START };
  let host: Host, assets: Asset[] = [], all: Asset, asset: Asset, numbers: number[] = [], pieces: Piece[] = [], many = false;
  const kept = new Map<string, Piece>(), forms = new Map<string, Form>();
  let frame = 0;

  // Carving

  const order = (k: string, gallery: number[], rank: number, shape?: number): Form => {
    const f: Form = { k, gallery, shape, lod: gallery[2], state: 0, rank, shown: 0, loose: [], l: gallery[2], tx: gallery[3], tz: gallery[4], d: 0 };
    forms.set(k, f); host.errands.push(f); return f;
  };
  const drop = (f: Form) => {
    const at = host.errands.indexOf(f); if (at >= 0) host.errands.splice(at, 1);
    if (f.state === 2) host.discard(f);
    f.state = 3; forms.delete(f.k);
  };
  const isleOf = (a: Asset, number: number): Isle | undefined => {
    const { x } = host, at = host.alloc(56 * 60) as At<Float64Array>;
    if (!x.voltwood_isle(at, 7, a.id, number)) return;
    const [mx, y, mz, x0, z0, x1, z1] = new Float64Array(x.memory.buffer, at, 7);
    const n = x.voltwood_isle_props(at, 7 * 60, a.id, number), f = new Float64Array(x.memory.buffer, at, n * 7), props: Standing[] = [];
    for (let i = 0; i < n; i++) { const [px, py, pz, shape, turn, size, beat] = f.subarray(i * 7, i * 7 + 7); props.push({ x: px, y: py, z: pz, shape, c: Math.cos(turn), s: Math.sin(turn), size, beat }); }
    x.blood_free(at, 56 * 60);
    return { x: mx, y, z: mz, x0, z0, x1, z1, props, tiles: new Map() };
  };
  const grow = (a: Asset, number: number): Piece => {
    const k = a.id + '/' + number; let p = kept.get(k);
    if (!p) {
      kept.set(k, p = { asset: a, number, forms: [], slot: -1, r: a.wide / 2, lo: 0, hi: a.tall, triangles: 0, seen: 0 });
      if (a.how === 'isle') {
        const i = p.isle = isleOf(a, number);
        if (i) { p.r = Math.max(Math.hypot(i.x1 - i.x0, i.z1 - i.z0) * .42, 8); p.lo = -14; p.hi = Math.max(4, ...i.props.map(q => host.reach[q.shape][1] * q.size * .9)); }
      } else {
        let slot = host.shapes.findIndex(s => !s); if (slot < 0) slot = host.shapes.length;
        const own = /^\d/.test(a.how); p.slot = slot;
        // A shared shape has four forms, for four distances. What is part of the ground comes in one here.
        p.forms = own ? [0, 1, 2, 3].map(lod => order(k + '/' + lod, [a.id, number, lod, 0, 0], -lod, slot)) : Array(4).fill(order(k, [a.id, number, 0, 0, 0], -5, slot));
        host.shapes[slot] = p.forms;
        host.reach[slot] = [p.r, p.hi, own ? host.reach[+a.how][2] : 1e9];
        // Below zero, the beat says that it is part of the ground: the shaders tell the two apart by it.
        p.stand = { shape: slot, x: 0, y: 0, z: 0, c: 1, s: 0, size: 1, beat: own ? .3 : -1 };
      }
    }
    p.seen = frame; return p;
  };
  const tidy = () => {
    const old = [...kept].filter(([, p]) => p.seen < frame).sort((a, b) => a[1].seen - b[1].seen);
    for (const [k, p] of old.slice(0, Math.max(0, kept.size - 40))) {
      kept.delete(k); new Set(p.forms).forEach(drop); p.isle?.tiles.forEach(drop);
      if (p.slot >= 0) delete host.shapes[p.slot];
    }
  };
  const arrive = (m: Carved) => {
    const f = forms.get(m.key); if (!f) return;
    if (m.failed) { f.state = 3; $('note').textContent = 'This one is too large to be shown.'; $('note').style.opacity = '1'; return; }
    host.settle(f, m);
    const p = f.shape === undefined ? undefined : pieceOf(f.shape); if (!p) return;
    const v = new Float32Array(m.out); let far = 0;
    for (let i = 0; i < v.length; i += 7) far = Math.max(far, v[i] * v[i] + v[i + 2] * v[i + 2]);
    if (f.lod === 0 || !p.triangles) { p.r = Math.sqrt(far); p.lo = m.lo; p.hi = m.hi; host.reach[f.shape!][0] = p.r; host.reach[f.shape!][1] = p.hi; }
    if (f.lod === 0) p.triangles = triangles(f);
  };
  const triangles = (f: Form) => (f.solid! + f.leaves! + f.water! + f.sheets!) / 3;
  const pieceOf = (slot: number) => { for (const p of kept.values()) if (p.slot === slot) return p; return; };

  // Where everything stands. Seen from the camera, versions side by side keep their places when it turns, so each turns where it is.

  const ground = { id: 0, word: '', name: '', wide: 1, tall: 0, how: 'tile', own: [] } as Asset;
  const spots: { p: Piece; x: number; y: number; z: number; size: number; low: number }[] = [];
  const box = { r: 1, lo: 0, hi: 1, cols: 1, rows: 1, wide: 1, high: 1 };
  const arrange = () => {
    const rel = asset === all, wide = canvas.clientWidth > canvas.clientHeight, n = pieces.length;
    const size = (p: Piece) => rel ? 1 / Math.max(p.r, (p.hi - p.lo) * .55) : 1;
    const lift = (p: Piece) => p.isle ? -p.lo : Math.max(p.r * .55, -p.lo);
    box.r = Math.max(...pieces.map(p => p.r * size(p))); box.hi = Math.max(...pieces.map(p => p.hi * size(p))); box.lo = Math.max(...pieces.map(p => lift(p) * size(p)));
    box.cols = n === 1 ? 1 : rel ? (wide ? 7 : 4) : canvas.clientWidth > canvas.clientHeight * 1.8 ? 6 : wide ? 3 : 2; box.rows = Math.ceil(n / box.cols);
    const t = eye.tilt, sn = Math.sin(t), cs = Math.cos(t), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    box.wide = box.r * 2.15; box.high = (box.hi + box.lo) * cs + 2 * box.r * Math.abs(sn) + (n > 1 ? .3 * box.r : 0);
    const high = level(); spots.length = 0;
    pieces.forEach((p, i) => {
      const row = Math.floor(i / box.cols), inRow = Math.min(box.cols, n - row * box.cols), a = (i % box.cols - (inRow - 1) / 2) * box.wide, b = ((box.rows - 1) / 2 - row) * box.high;
      // Rows climb away from the camera, square to its view.
      const home = n === 1 && p.isle ? { ...p.isle, y: high } : { x: 0, y: high, z: 0 };
      spots.push({ p, x: home.x + cy * a + sy * sn * b, y: home.y + cs * b, z: home.z + sy * a - cy * sn * b, size: size(p), low: lift(p) * size(p) });
    });
  };
  /** The height of the middle, so that the lowest row is above the haze as well. */
  const level = () => HIGH + (box.rows - 1) * box.high * .5;
  /** The part of the page that no buttons cover, in its pixels. */
  const room = () => ({ top: document.querySelector('header')!.getBoundingClientRect().bottom, bottom: document.querySelector('footer')!.getBoundingClientRect().top });
  function step() {
    if (!host || !pieces.length) return;
    keysTurn();
    arrange();
    const W = canvas.clientWidth, H = canvas.clientHeight, { top, bottom } = room(), free = Math.max(80, bottom - top);
    // The forest's own opening angle, as `look` in sky.blood has it for this shape of window.
    const seen = host.uni()[27] || .6, tan = seen;
    const high = box.rows * box.high, wide = box.cols * box.wide;
    const fit = Math.max(high / 2 / (tan * free / H), wide / 2 / (tan * W / H)) * 1.06 + box.r * .6;
    const d = Math.max(.2, fit * eye.zoom), shift = ((top + bottom) / 2 - H / 2) / (H / 2) * tan * d;
    const cs = Math.cos(eye.tilt), sn = Math.sin(eye.tilt), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    const one = spots.length === 1 ? spots[0] : null, mid = (box.hi - box.lo) / 2, home = one ?? { x: 0, y: level(), z: 0 };
    cam.pitch = -eye.tilt;
    // Back along the view, then up by what the buttons cover.
    cam.x = home.x - sy * cs * d + sy * sn * shift; cam.y = home.y + mid + sn * d + cs * shift; cam.z = home.z + cy * cs * d - cy * sn * shift;
    label(); tell();
    // The host counts what the forest needs; how far a version is stands beside its triangles.
    $('note').hidden = $('note').textContent!.startsWith('Growing');
  }
  const plan = (stand: (p: Standing) => void, chosen: Set<Form>) => {
    frame++;
    // Drifting mist would hide what is to be judged here.
    window.voltwood.parts.mist = 0;
    for (const s of spots) {
      const p = s.p; p.seen = frame;
      if (p.isle) { land(s, p.isle, stand, chosen); continue; }
      Object.assign(p.stand!, { x: s.x, y: s.y, z: s.z, size: s.size }); stand(p.stand!);
      if (p.asset.how === 'hang') continue;
      // Everything else stands on a piece of ground, as wide as it needs.
      const under = grow(ground, Math.max(2, Math.round(p.r * 112)));
      stand({ ...under.stand!, x: s.x, y: s.y, z: s.z, size: s.size });
    }
    if (frame % 120 === 0) tidy();
  };
  /** An island in squares of the forest, near ones finer than far ones by the forest's own rule. */
  const land = (s: { p: Piece; x: number; y: number; z: number }, i: Isle, stand: (p: Standing) => void, chosen: Set<Form>) => {
    const dx = s.x - i.x, dy = s.y - i.y, dz = s.z - i.z;
    const tile = (l: number, tx: number, tz: number) => {
      const k = [s.p.asset.id, s.p.number, l, tx, tz].join('/'); let f = i.tiles.get(k);
      if (!f) i.tiles.set(k, f = order('isle/' + k, [s.p.asset.id, s.p.number, l, tx, tz], -l * 1e4));
      Object.assign(f, { dx, dy, dz }); return f;
    };
    const covers = (l: number, tx: number, tz: number) => { const w = TILE * 2 ** l; return (tx + 1) * w > i.x0 - 3 && tx * w < i.x1 + 3 && (tz + 1) * w > i.z0 - 3 && tz * w < i.z1 + 3; };
    const pick = (l: number, tx: number, tz: number) => {
      const f = tile(l, tx, tz); if (f.state !== 2) return;
      const w = TILE * 2 ** l, a = tx * w + dx - cam.x, b = tz * w + dz - cam.z;
      f.d = Math.hypot(Math.max(a, 0, -(a + w)), Math.max(b, 0, -(b + w)), Math.max(0, cam.y - s.y - 25));
      if (l > 0 && f.d < w * 1.05 * window.voltwood.Q.detail) {
        const kids = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([p, q]) => [tx * 2 + p, tz * 2 + q]).filter(([p, q]) => covers(l - 1, p, q));
        if (kids.map(([p, q]) => tile(l - 1, p, q)).every(q => q.state === 2)) { kids.forEach(([p, q]) => pick(l - 1, p, q)); return; }
      }
      chosen.add(f);
    };
    const w = TILE * 4;
    for (let tz = Math.floor((i.z0 - 3) / w); tz * w < i.z1 + 3; tz++) for (let tx = Math.floor((i.x0 - 3) / w); tx * w < i.x1 + 3; tx++) pick(2, tx, tz);
    i.props.forEach((q, n) => {
      for (const f of host.shapes[q.shape]) if (!f.state && !host.errands.includes(f)) host.errands.push(f);
      stand(Object.assign(standing(i, n), { x: q.x + dx, y: q.y + dy, z: q.z + dz }));
    });
  };
  const moved = new WeakMap<Isle, Standing[]>();
  // The host remembers on each standing thing which form it is in, so it has to stay the same object.
  const standing = (i: Isle, n: number) => { let m = moved.get(i); if (!m) moved.set(i, m = i.props.map(p => ({ ...p }))); return m[n]; };

  // Words and numbers

  const count = (n: number) => Math.round(n).toLocaleString('en');
  const metres = (m: number) => m < 1 ? `${Math.round(m * 100)} cm` : `${m.toFixed(m < 10 ? 1 : 0)} m`;
  let gaps: number[] = [], last = 0, renewed = 0;
  const tell = () => {
    const now = performance.now(); if (last && now - last < 1000) gaps.push(now - last); last = now;
    if (now - renewed < 500 || !gaps.length) return;
    renewed = now;
    const fps = 1000 * gaps.length / gaps.reduce((a, b) => a + b, 0); gaps = [];
    const facts = [`${fps.toFixed(0)} fps`, `${count(window.voltwood.drawn.triangles)} triangles in view`];
    const p = pieces[0];
    if (pieces.length === 1) {
      if (p.triangles) facts.push(`${count(p.triangles)} for it alone${p.stand!.beat < 0 ? '' : ', up close'}`, p.asset.how === 'hang' ? `${metres(p.hi - p.lo)} long` : `${metres(p.hi)} tall`);
      if (p.isle) facts.push(`${metres(Math.max(p.isle.x1 - p.isle.x0, p.isle.z1 - p.isle.z0))} wide`, `in the forest at ${p.isle.x.toFixed(0)}, ${p.isle.z.toFixed(0)}`);
    }
    const sharp = canvas.width / canvas.clientWidth / Math.min(devicePixelRatio, 3); if (sharp < .98) facts.push(`${Math.round(sharp * 100)}% resolution`);
    if (host.errands.length || [...forms.values()].some(f => f.state === 1)) facts.push('growing');
    $('facts').textContent = facts.join(' · ');
  };
  const label = () => {
    if (!tags.childElementCount) return;
    const m = host.uni(), W = canvas.clientWidth, H = canvas.clientHeight;
    spots.forEach((s, i) => {
      const x = s.x - cam.x, y = s.y - s.low * 1.25 - cam.y, z = s.z - cam.z, w = m[3] * x + m[7] * y + m[11] * z + m[15], tag = tags.children[i] as HTMLElement; if (!tag) return;
      const px = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * W, py = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * H;
      tag.hidden = w <= 0; tag.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,-50%)`;
    });
  };

  // Choosing

  const random = () => 1 + Math.floor(Math.random() * MOST);
  const some = (n: number) => { const s = new Set<number>(); while (s.size < n) s.add(random()); return [...s]; };
  const address = () => asset === all ? location.pathname : `?${asset.word}=${numbers.join(',')}`;
  const show = (a: Asset, list: number[], push = true) => {
    const other = a !== asset;
    asset = a; numbers = list; many = list.length > 1; tags.className = a === all ? 'names' : '';
    if (push) history.pushState({ deep: (history.state?.deep ?? 0) + 1 }, '', address() + location.hash);
    pieces = a === all ? assets.filter(q => q.how !== 'isle').map(q => grow(q, q.own[0] ?? 4)) : list.map(n => grow(a, n));
    if (other) Object.assign(eye, START, { tilt: a.how === 'isle' ? .42 : .3 });
    eye.zoom = 1;
    const found = pieces.every(p => p.asset.how !== 'isle' || p.isle);
    document.title = `${name()} · Voltwood assets · Wildbeat`; $('title').textContent = found ? name() : `No ${a.name.toLowerCase()} found for this number`;
    pieces = pieces.filter(p => p.asset.how !== 'isle' || p.isle);
    tags.replaceChildren(...(pieces.length > 1 ? pieces.map(p => {
      const b = document.createElement('button'); b.textContent = a === all ? p.asset.name : String(p.number); b.onclick = () => show(p.asset, [p.number]); return b;
    }) : []));
    $('keys').hidden = a === all; field.value = many ? '' : String(list[0] ?? ''); field.placeholder = 'Number';
    $('many').setAttribute('aria-pressed', String(many)); $('random').setAttribute('aria-label', many ? 'Six random versions' : 'A random version');
    ($('back') as HTMLButtonElement).disabled = !history.state?.deep;
    const own = $('own'); own.hidden = a === all || !a.own.length; own.replaceChildren();
    if (!own.hidden) {
      own.append('In the forest:');
      for (const n of a.own) { const b = document.createElement('button'); b.textContent = String(n); b.setAttribute('aria-pressed', String(!many && list[0] === n)); b.onclick = () => show(a, [n]); own.append(b); }
    }
    for (const b of $('list').children) { const on = (b as HTMLElement).dataset.word === a.word; b.setAttribute('aria-pressed', String(on)); if (on && other) b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  };
  const name = () => asset === all ? 'Voltwood assets' : many ? `${asset.name}, ${numbers.length} versions` : `${asset.name} ${numbers[0]}`;
  const read = () => {
    for (const [word, value] of new URLSearchParams(location.search)) {
      const a = assets.find(q => q.word === word); if (!a) continue;
      const list = [...new Set(value.split(',').map(v => parseInt(v, 10)).filter(v => v >= 1 && v <= MOST))].slice(0, 6);
      return show(a, list.length ? list : [a.own[0] ?? random()], false);
    }
    show(all, [], false);
  };
  const open = (h: Host) => {
    host = h;
    const { x } = h, at = h.alloc(8192) as At<Uint8Array>, n = x.voltwood_assets(at, 8192);
    assets = new TextDecoder().decode(new Uint8Array(x.memory.buffer, at, n)).trim().split('\n').map(line => {
      const [id, word, name, wide, tall, how, own] = line.split('|');
      return { id: +id, word, name, wide: +wide, tall: +tall, how, own: own ? own.split(',').map(Number) : [] };
    });
    all = { id: -1, word: '', name: 'All', wide: 1, tall: 1, how: '', own: [] };
    for (const a of [all, ...assets]) {
      const b = document.createElement('button'); b.textContent = a.name; b.dataset.word = a.word;
      b.onclick = () => show(a, a === all ? [] : many && asset !== all ? some(6) : [a.own[0] ?? random()]);
      $('list').append(b);
    }
    $('random').onclick = () => show(asset, some(many ? 6 : 1));
    $('many').onclick = () => many ? show(asset, [numbers[0]]) : show(asset, [numbers[0], ...some(6).filter(n => n !== numbers[0]).slice(0, 5)]);
    $('back').onclick = () => history.back();
    const typed = () => { const n = parseInt(field.value, 10); if (n >= 1 && n <= MOST) { if (many || n !== numbers[0]) show(asset, [n]); } else field.value = many ? '' : String(numbers[0]); };
    field.onfocus = () => field.select();
    field.onchange = typed; field.onkeydown = e => { if (e.key === 'Enter') field.blur(); };
    let quiet = 0;
    $('copy').onclick = async () => {
      const b = $('copy'); clearTimeout(quiet);
      try { await navigator.clipboard.writeText(`${name()}: ${new URL(address(), location.href)}`); b.textContent = 'Copied'; } catch { b.textContent = 'Not allowed'; }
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
    else if (e.code === 'Space' && !e.repeat && asset !== all) { e.preventDefault(); show(asset, some(many ? 6 : 1)); }
  });
  addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear());
  function keysTurn() {
    if (!held.size) return;
    const on = (k: string) => held.has(k) ? 1 : 0;
    turn((on('ArrowRight') - on('ArrowLeft')) * 4, (on('ArrowDown') - on('ArrowUp')) * 4); zoom(1 - .02 * (on('+') - on('-')));
  }

  window.Stage = { cam, open, arrive, plan };
}
