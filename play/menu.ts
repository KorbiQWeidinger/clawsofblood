// The menu, one screen: your creature with its values and its looks, and below that the few rows there are. Nothing
// belongs here that Korbi has not asked for. The game goes on while it is open: Hoozap turns to you and
// flies by himself. Every button works with a finger, a mouse, the keyboard and a controller,
// because Look.glide moves the selection. A script loaded after this one adds a page of its own with `Menu.add`.

/** A page of the menu, with a row on its first screen. */
interface MenuPage {
  key: string; name: string;
  /** What its row says now, if not always the name. Without words there is no row. */
  says?(): string;
  /** The page it is opened from, if that is not the first screen. */
  under?: string;
  /** What its row does instead of opening a page. */
  go?(): void;
  /** Fills the page. `Menu.redraw` calls it again. */
  build(page: HTMLElement): void;
  /** Where the page is left. */
  left?(): void;
}

const Menu = (() => {
  const $ = (id: string) => document.getElementById(id)!, menu = $('menu') as HTMLDialogElement, button = $('open') as HTMLButtonElement, body = $('page'), back = $('back') as HTMLButtonElement;
  const kept = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } }, keep = (key: string, on: boolean) => { try { localStorage.setItem(key, on ? '1' : ''); } catch { /* A page without storage forgets it. */ } };
  const pages: MenuPage[] = [], places: Record<string, string> = {}, { button: make } = Look;
  let controls: ReturnType<typeof Controls>, now = 'home', closed = 0, front = 0, free = { x: 0, y: 0, wide: 2, high: 2 }, edge: [number, number] = [.5, 0];
  const glide = Look.glide(menu, true);

  // Pieces of a page
  const pane = (...rows: HTMLElement[]) => { const d = document.createElement('div'); d.className = 'glass pane'; d.append(...rows); return d; };
  /** The ways to the other pages, in the look of what can be turned. */
  const ways = (...all: HTMLElement[]) => { const d = document.createElement('div'); d.className = 'turns'; d.append(...all); return d; };
  const row = (name: string, go: () => void) => { const b = make('row', '<b></b>', go); b.firstElementChild!.textContent = name; return b; };
  let switches: [HTMLElement, () => boolean][] = [];
  const toggle = (name: string, get: () => boolean, set: (on: boolean) => void) => { const b = row(name, () => { set(!get()); refresh(); }); b.setAttribute('role', 'switch'); switches.push([b, get]); return b; };
  const refresh = () => { for (const [b, get] of switches) { const on = String(get()); if (b.getAttribute('aria-checked') !== on) b.setAttribute('aria-checked', on); } };

  // The readout of speed and size is off until somebody wants it. The device remembers the choice.
  let fps = kept('wildbeat.fps'); $('stats').hidden = !fps;
  // The light on the side of the closest player is on until somebody turns it off.
  let closest = !kept('wildbeat.noclosest');

  // The faces and colours of each species come from its own module, see creatures/hoozap/looks.ts. Here a creature is named as in `Beast`.
  // What is known of a creature comes from the first form of its species, its picture from the form he would have as it.
  const each = new Map<number, ReturnType<typeof Faces>>(), drawn = (form: number) => { let f = each.get(form); if (!f) { const { from, stage } = Forms.of(form); each.set(form, f = Faces(own(`${from}.wasm`), from, stage)); } return f; }, of = (species: number) => drawn(species * 3);
  const faces = {
    get: (who: number) => of(Beast.species(who)).known.get(Beast.seed(who)), face: () => of(0).face(), into: (img: HTMLImageElement, who: number) => drawn(Forms.wants(who)).into(img, Beast.seed(who)),
    know: (some: number[]) => Promise.all([...new Set(some.map(Beast.species))].map(s => of(s).know(some.filter(w => Beast.species(w) === s).map(Beast.seed)))),
    /** The name and the rarity of its look. */
    look: (who: number, kind: number) => Forms.looks(Beast.species(who))[kind],
  };
  // His face in the drop at the top right, in the form he has.
  const mirror = faces.face(); button.append(mirror); Rings.me(button);
  const portrait = () => faces.into(mirror, Collection.worn());
  const colours = async () => {
    const s = Collection.worn(); await faces.know([s]); if (s !== Collection.worn()) return;
    Look.wear(faces.get(s)!.traits); portrait(); if (menu.open && now === 'home') redraw();
  };
  /** The name under the creature. */
  // His type stands after the name as a drop of its own.
  const element = document.createElement('div'); element.className = 'element'; element.innerHTML = '<div class="ring" role="img"></div><small></small>';
  const who = () => { const d = document.createElement('div'), type = Forms.type(Beast.species(Collection.worn())); d.className = 'name'; d.innerHTML = '<b></b>'; d.firstElementChild!.textContent = Forms.of(Collection.form).name; element.lastElementChild!.textContent = type.name; Rings.full(element.firstElementChild as HTMLElement, () => Forms.type(Beast.species(Collection.worn())).blood); element.firstElementChild!.setAttribute('aria-label', `Type ${type.name}`); d.append(element); return d; };
  /** His forms, as soon as there is more than one. In a fight he stays as he is. */
  const forms = () => tabs('Form', Forms.open().map(f => ({ name: Forms.of(f).name, on: Forms.want() === f, take: () => Forms.choose(f) })));
  /** His creatures, one of each species: the one he was last, on this visit. */
  const lately = new Map<number, number>();
  /**
   * Every creature there is, in the order of their numbers: those he has in colour, with how many; those he has only come
   * across grey; all others as a shadow without a name. One of his own is taken with a press, but not in a fight.
   */
  let eye: IntersectionObserver | null = null;
  const species = () => {
    const all = Collection.list(), worn = Collection.worn(), now = Beast.species(worn), box = document.createElement('div'); lately.set(now, worn); box.className = 'glass dex'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Creatures');
    // With hundreds of them only those in sight are drawn.
    eye?.disconnect(); eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const b = e.target as HTMLElement, s = Number(b.dataset.species); of(s).into(b.firstElementChild as HTMLImageElement, Number(b.dataset.seed)); eye!.unobserve(b); } }, { root: body, rootMargin: '200px' });
    for (const s of Forms.SPECIES) {
      const mine = all.filter(w => Beast.species(w) === s), one = mine.find(w => w === lately.get(s)) ?? mine[0], known = Collection.knows(s), name = known ? Forms.of(one === undefined ? s * 3 : Forms.wants(one)).name : 'Unknown';
      const b = make(mine.length ? '' : known ? 'met' : 'unknown', '<b></b><i></i>', () => { if (Fights.on) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } Collection.wear(one!); redraw(); });
      b.prepend(faces.face()); b.children[1].textContent = known ? name : '???'; b.children[2].textContent = mine.length > 1 ? `×${mine.length}` : ''; b.dataset.species = String(s); b.dataset.seed = String(one === undefined ? 0 : Beast.seed(one));
      if (mine.length) b.setAttribute('aria-pressed', String(s === now)); else b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', mine.length ? `${name}, ${mine.length}` : known ? `${name}, seen` : name); eye.observe(b); box.append(b);
    }
    return box;
  };
  const tabs = (label: string, all: { name: string; on: boolean; take(): void }[]) => {
    const box = document.createElement('div'); box.className = 'glass tabs'; box.hidden = all.length < 2; if (box.hidden) return box; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    box.append(...all.map(t => { const b = make('', '<span></span>', () => { if (Fights.on) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } t.take(); redraw(); }); b.firstElementChild!.textContent = t.name; b.setAttribute('aria-pressed', String(t.on)); return b; })); return box;
  };
  // A level gives two points. Where they go is chosen on the first screen, whenever the player likes.
  const VALUES: [name: string, on: Power, ring?: Ring][] = [['Stamina', 1, 'stamina'], ['Rest', 3], ['Health', 0, 'health'], ['Heal', 2], ['Attack', 5], ['Speed', 4]];
  let points = 0, formed = 0, worn = 0;
  /** A point was spent or won, or he has another form: the first screen is built again. */
  const counted = () => { if (!menu.open || now !== 'home' && now !== 'creatures' || Collection.strength().points === points && Collection.form === formed && Beast.species(Collection.worn()) === Beast.species(worn)) return; redraw(); };
  let looks: ReturnType<typeof Looks> | null = null, asked = 0;
  /**
   * Something to turn: a press takes the next of several, and round again. Dots say how many there are and which one it is.
   * What has no other is no button and has no dots. `note` says what comes later.
   */
  const turn = (label: string, value: string, count: number, at: number, next: () => void, note = '', held = false) => {
    const e = count > 1 ? make('turn', '', () => { if (held && Fights.on) { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); return; } next(); redraw(); }) : document.createElement('div'); e.className = 'turn';
    e.innerHTML = '<span></span><b></b><i></i>'; e.children[0].textContent = label; e.children[1].textContent = value; e.dataset.name = label;
    if (count > 1 && count <= 6) e.children[2].append(...Array.from({ length: count }, (_, i) => { const d = document.createElement('u'); if (i === at) d.className = 'on'; return d; })); else { e.children[2].textContent = count > 1 ? `${at + 1}/${count}` : note; if (count < 2) e.classList.add('alone'); }
    e.setAttribute('aria-label', `${label}: ${value}${count > 1 ? `, ${at + 1} of ${count}, press for the next` : note ? `, ${note}` : ''}`); return e;
  };
  let asking: Promise<void> | null = null;
  /** Which of his creatures of this species he is: first the rarity, then the one of that rarity. */
  const which = () => {
    const worn = Collection.worn(), seeds = Collection.list().filter(w => Beast.species(w) === Beast.species(worn)), box = document.createElement('div'); box.className = 'turns';
    if (seeds.some(s => !faces.get(s))) { asking ??= faces.know(seeds).then(() => { asking = null; if (now === 'home' && seeds.every(s => faces.get(s))) redraw(); }, e => { asking = null; console.error('looks', e); }); return box; }
    const rarity = (s: number) => faces.look(s, faces.get(s)!.kind).rarity, groups = RARITIES.map((_, r) => seeds.filter(s => rarity(s) === r)), had = groups.flatMap((g, r) => g.length ? [r] : []), r = rarity(worn), mine = groups[r], i = mine.indexOf(worn);
    box.append(turn('Rarity', RARITIES[r], had.length, had.indexOf(r), () => { Collection.wear(groups[had[(had.indexOf(r) + 1) % had.length]][0]); }, '', true),
      turn('Look', faces.look(worn, faces.get(worn)!.kind).name, mine.length, i, () => { Collection.wear(mine[(i + 1) % mine.length]); }, '', true));
    return box;
  };
  /** One attack of each type. A press takes the next one that is open; what comes at a higher level is said. */
  const moves = () => {
    const box = document.createElement('div'); box.className = 'turns'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Attacks');
    box.append(...Attacks.TYPES.map((type, place) => {
      const all = Attacks.of(place), open = all.filter(m => Attacks.open(m)), now = Attacks.now(place), i = open.indexOf(now), later = all.find(m => !Attacks.open(m));
      return turn(type, now.name, open.length, i, () => Attacks.choose(open[(i + 1) % open.length]), later ? later.form && later.level <= Collection.strength().level ? `more as ${Forms.of(later.form).name}` : `more at level ${later.level}` : '');
    }));
    return box;
  };
  const home: MenuPage = {
    key: 'home', name: 'Menu',
    build(page) {
      const s = Collection.strength(); points = s.points; formed = Collection.form; worn = Collection.worn();
      page.append(who(), which(), Rings.all(VALUES.map(([name, on, ring]) => ({ name, on, ring, value: s.values[on], end: s.ends[on] })), points, on => { Collection.spend(on); }), moves(), ways(
        ...pages.filter(p => !p.under && p.says?.() !== '').map(p => { const b = make('turn way', '<b></b>', p.go ?? (() => go(p.key))); b.firstElementChild!.textContent = p.says?.() ?? p.name; b.dataset.key = p.key; return b; }),
      ));
    },
  };
  /** Who he can be: his creatures, their forms, and the looks he has won. */
  const creatures: MenuPage = {
    key: 'creatures', name: 'Creatures',
    build(page) {
      looks ??= Looks(faces, { counts: true, wear: who => Collection.wear(who) });
      // With only one there is nothing to choose from.
      const mine = ++asked, seeds = Collection.list().filter(w => Beast.species(w) === Beast.species(Collection.worn())), won = seeds.length > 1; looks.box.hidden = !won;
      page.append(species(), forms(), looks.box);
      if (won) void faces.know(seeds).then(() => {
        if (mine !== asked || !looks) return;
        const groups: number[][] = RARITIES.map(() => []); for (const s of seeds) groups[faces.look(s, faces.get(s)!.kind).rarity].push(s);
        looks.fill(groups, Collection.worn());
        if (glide.at?.parentElement?.className === 'kinds' && glide.at !== looks.first) start();
      }, e => console.error('looks', e));
    },
  };

  // Controls
  const GESTURES: Record<string, string> = {
    tap: '<circle cx="14" cy="14" r="3.5" fill="currentColor"/><circle cx="14" cy="14" r="9"/>', hold: '<circle cx="14" cy="14" r="6.5" fill="currentColor"/><circle cx="14" cy="14" r="11"/>',
    down: '<circle cx="14" cy="6.5" r="3" fill="currentColor"/><path d="M14 10v14M8.5 18.5 14 24l5.5-5.5"/>', up: '<circle cx="14" cy="21.5" r="3" fill="currentColor"/><path d="M14 18V4M8.5 9.5 14 4l5.5 5.5"/>', side: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M8 9.5 3.5 14 8 18.5M20 9.5l4.5 4.5-4.5 4.5"/>',
    slide: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M14 3v5M14 20v5M3 14h5M20 14h5"/>',
  };
  const how = (text: string, d: Device) => text.split(/(\{\w+\})/).filter(s => s.trim()).map(s => {
    const k = s.match(/^\{(\w+)\}$/)?.[1], e = document.createElement('span'); if (!k) { e.textContent = s.trim(); return e; }
    if (GESTURES[k]) { e.innerHTML = `<svg class="gesture" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GESTURES[k]}</svg>`; return e.firstElementChild!; }
    const kbd = document.createElement('kbd'); kbd.textContent = k; if (d === 'pad') kbd.className = 'round'; return kbd;
  });
  let shown: Device | null = null;
  // Only for the device in hand: the last one touched, also here in the menu.
  const guide: MenuPage = {
    key: 'controls', name: 'Controls',
    under: 'settings',
    build(page) {
      const d = shown = controls.now(), list = document.createElement('div'); list.className = 'glass pane moves';
      const { walks = false, swims = false } = Forms.of(Collection.form), moves = MOVES.filter(m => m.walks === undefined || m.walks === walks || m.swims && swims), first = walks ? 2 : 3;
      for (const m of [...moves.slice(0, first), ...COMBOS.map(c => ({ ...c, name: Attacks.now(c.place).name })), ...moves.slice(first)]) { if (!m[d]) continue; const l = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); l.className = 'line'; b.textContent = m.name; s.append(...how(m[d], d)); l.append(b, s); list.append(l); }
      page.append(list);
    },
  };
  const using = (d: Device) => { controls.used(d); if (menu.open && now === 'controls' && shown !== d) redraw(); };

  // Every switch there is.
  const settings: MenuPage = {
    key: 'settings', name: 'Settings',
    build(page) {
      const link = (name: string, to: string) => { const e = document.createElement('a'); e.className = 'row on-to'; e.href = ROOT + to; e.innerHTML = '<b></b>'; e.firstElementChild!.textContent = name; return e; };
      page.append(pane(...pages.filter(p => p.under === 'settings' && p.says?.() !== '').map(p => { const b = row(p.says?.() ?? p.name, p.go ?? (() => go(p.key))); b.classList.add('on-to'); b.dataset.key = p.key; return b; }),
        link('What beats what', 'assets/types/'), link('Assets', `assets/${WILD ? '' : 'creatures/hoozap/'}`)), pane(
        toggle('Sound', () => !window.Sound?.muted, on => window.Sound?.mute(!on)),
        toggle('Show fps', () => fps, on => { fps = on; keep('wildbeat.fps', on); $('stats').hidden = !on; }),
        ...Together.on ? [toggle('Closest player', () => closest, on => { closest = on; keep('wildbeat.noclosest', !on); })] : [],
        toggle('Invert up and down', () => controls.inverted, on => controls.invert(on)),
      ));
    },
  };
  pages.push(creatures, settings, guide);
  const page = (key: string) => key === 'home' ? home : pages.find(p => p.key === key) ?? home;

  const draw = () => {
    const p = page(now); switches = []; back.textContent = now === 'home' ? 'Close' : 'Back'; menu.dataset.page = now; menu.setAttribute('aria-label', p.name);
    const fresh = document.createElement('div'); fresh.className = 'dock'; if (now !== 'home') { const h = document.createElement('h1'); h.className = 'name'; h.innerHTML = '<b></b>'; h.firstElementChild!.textContent = p.says?.() || p.name; fresh.append(h); } p.build(fresh); body.replaceChildren(fresh); refresh();
  };
  /** The things of a page by their order, so that the selection stays where it was when the page is built again. */
  const spot = () => { const e = glide.at; return e && body.contains(e) ? [...body.querySelectorAll('button,a,input,textarea')].indexOf(e) : -1; };
  // It begins on the look that is worn, if that is on the screen.
  const start = () => { const first = body.querySelector<HTMLElement>(`[data-key="${places[now]}"]`) ?? (now === 'creatures' && looks && !looks.box.hidden && looks.box.getBoundingClientRect().bottom <= innerHeight ? looks.first : null) ?? [...body.querySelectorAll<HTMLElement>('button,a')].find(e => e.offsetParent) ?? back; first.focus({ preventScroll: true }); if (first.dataset.key) first.scrollIntoView({ block: 'nearest' }); glide.to(first, true); };
  const named = (e: HTMLElement) => e.dataset.name ?? e.getAttribute('aria-label') ?? e.textContent;
  // On these screens buttons come and go, so there the selection stays on what it was on by its name.
  const redraw = () => {
    if (!menu.open) return; const was = glide.at, at = spot(), top = body.scrollTop; draw(); body.scrollTop = top; if (at < 0) return;
    const all = [...body.querySelectorAll<HTMLElement>('button,a,input,textarea')], e = now !== 'home' && now !== 'creatures' ? all[at] : all.find(e => e === was) ?? all.find(e => named(e) === named(was!)); if (e) { e.focus({ preventScroll: true }); glide.to(e, true); } else start();
  };
  /** To the next button, or along the page where there is none, as in the list of controls. */
  const move = (x: number, y: number) => { if (!glide.step(x, y) && y) body.scrollBy({ top: y * 150, behavior: 'smooth' }); };
  const go = (key: string) => { if (now !== key) page(now).left?.(); if (now === 'home' || page(key).under === now) places[now] = key; now = key; draw(); body.scrollTop = 0; start(); };
  const open = (key = 'home') => {
    if (menu.open) { if (key !== now) go(key); return; }
    controls.held = true; controls.release(); document.exitPointerLock?.(); delete places.home; now = key; menu.showModal(); go(key);
  };
  const close = () => menu.close();
  const up = () => now === 'home' ? close() : go(page(now).under ?? 'home');

  menu.addEventListener('close', () => { page(now).left?.(); controls.held = false; controls.release(); closed = performance.now(); button.blur(); });
  menu.addEventListener('cancel', e => { e.preventDefault(); up(); });
  back.addEventListener('click', up); button.addEventListener('click', () => open());
  // Chrome lets a page hold a dialog open only once until something else is pressed, so a second Esc would close all of it.
  menu.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) up(); } });
  menu.addEventListener('keydown', e => { const w = Look.way(e); if (!w) return; e.preventDefault(); move(...w); });
  menu.addEventListener('keydown', () => using('keys')); menu.addEventListener('pointerdown', e => using(e.pointerType === 'mouse' ? 'keys' : 'touch'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]') && controls && performance.now() - closed > 200) { e.preventDefault(); open(); } });
  // The browser keeps Esc for itself while the mouse is caught, and lets go of the mouse instead.
  let caught = false;
  document.addEventListener('pointerlockchange', () => { if (caught && !document.pointerLockElement && document.hasFocus()) open(); caught = !!document.pointerLockElement; });

  return {
    /** Adds a page, at load time. */
    add(p: MenuPage) { pages.push(p); },
    open, close, redraw,
    get isOpen() { return menu.open; },
    /** Where the dark behind the menu begins, from the left or from the top, 0 to 1. */
    get edge() { return edge; },
    /** Whether the light on the side of the closest player is wanted. */
    get closest() { return closest; },
    begin(c: typeof controls) { controls = c; Collection.changed(() => { counted(); void colours().catch(e => console.error('colours', e)); }); void colours().catch(e => console.error('colours', e)); },
    /** Once in every picture: with a controller, Options opens and closes, A presses and B goes back. */
    step() {
      const pressed = Look.pad(menu.open); if (menu.open && pressed.size) using('pad');
      if (Account.pad(pressed)) return;
      if (pressed.has('menu')) { if (menu.open) close(); else { controls.used('pad'); open(); } return; }
      if (!menu.open) return; refresh();
      for (const k of pressed) if (Look.WAYS[k]) move(...Look.WAYS[k]);
      if (pressed.has('do')) glide.press(); else if (pressed.has('back')) up();
    },
    /** How far the camera has gone round to his front, 0 to 1, and where he should stand in the picture. */
    front(dt: number) {
      const to = menu.open ? 1 : 0, dock = body.firstElementChild;
      front = matchMedia('(prefers-reduced-motion: reduce)').matches ? to : front + Math.sign(to - front) * Math.min(Math.abs(to - front), dt / .55);
      if (!front) return null;
      if (to && dock) {
        const r = dock.getBoundingClientRect(), beside = r.left > innerWidth * .3, x = r.left / innerWidth, y = r.top / innerHeight; edge = beside ? [x, 0] : [0, Math.max(.01, y)];
        // The world is seen in a drop that hangs in the free part, with him in its middle.
        free = { x: 0, y: 0, wide: 1.1, high: 1.1 }; if (beside) Drop.hang(0, 0, r.left, innerHeight, false); else Drop.hang(0, 0, innerWidth, r.top, false);
      }
      return { k: front * front * (3 - 2 * front), ...free };
    },
  };
})();
