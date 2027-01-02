// The menu, one screen: your creature with its values and its looks, and below that the few rows there are. Nothing
// belongs here that Korbi has not asked for. Your creature turns to you while it is open. In the campaign the world
// stands still meanwhile, in multiplayer he flies on by himself. Every button works with a finger, a mouse, the keyboard and a controller,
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
    /** The face of a number in one form, whoever has it. */
    form: (img: HTMLImageElement, form: number, seed: number) => drawn(form).into(img, seed),
  };
  // He stands in the drop at the top right, in the form he has.
  const mirror = faces.face(); button.append(mirror); Rings.me(button);
  const portrait = () => faces.into(mirror, Collection.worn());
  const colours = async () => {
    const s = Collection.worn(); await faces.know([s]); if (s !== Collection.worn()) return;
    Look.wear(faces.get(s)!.traits); portrait(); if (menu.open && now === 'home') redraw();
  };
  /** The name under the creature. */
  // His type stands after the name as a drop of its own.
  const element = document.createElement('div'); element.className = 'element'; element.innerHTML = '<div class="ring" role="img"><i></i></div>';
  const who = () => { const d = document.createElement('div'), type = Forms.type(Beast.species(Collection.worn())); d.className = 'name'; d.innerHTML = '<b></b>'; d.firstElementChild!.textContent = Forms.of(Collection.form).name; element.querySelector('i')!.className = type.name.toLowerCase(); Rings.full(element.firstElementChild as HTMLElement, () => Forms.type(Beast.species(Collection.worn())).blood); element.firstElementChild!.setAttribute('aria-label', `Type ${type.name}`); d.append(element); return d; };
  /** The looks of his creatures are asked for once at a time. */
  let asking: Promise<void> | null = null;
  /** His creatures, one of each species: the one he was last, on this visit. */
  const lately = new Map<number, number>();
  const GREY: Blood = { clears: [.62, .66, .70], body: [.16, .17, .19], metal: 0 }, DARK: Blood = { clears: [.10, .11, .13], body: [.02, .02, .03], metal: 0 };
  // The glass of each drop in a grid is kept by its key while the page is built again, so that it does not fade in anew.
  const glass = new Map<string, HTMLElement>(), pending = new Map<Element, (img: HTMLImageElement) => void>();
  let eye: IntersectionObserver | null = null;
  /**
   * Somebody in a drop, for a grid of them: his face in the glass over a little blood, his name below. `look` is '' for one
   * of his own, 'met' for one he has only come across and 'unknown' for a shadow, which has a question mark for a face.
   * `face` draws him as soon as the drop is in sight.
   */
  const drop = (key: string, look: string, name: string, more: string, blood: Blood, face: ((img: HTMLImageElement) => void) | null, go: () => void) => {
    const b = make(look, '<b></b><i></i>', go), old = glass.get(key), ring = old ?? document.createElement('div'); b.children[0].textContent = name; b.children[1].textContent = more; b.dataset.name = key; b.prepend(ring);
    if (!old) { ring.className = 'ring'; glass.set(key, ring); }
    if (!face) ring.innerHTML = '<b>?</b>'; else { if (!ring.querySelector('img')) ring.replaceChildren(faces.face()); pending.set(b, face); }
    Rings.full(ring, blood, look === 'unknown' ? 0 : .1); return b;
  };
  const no = (b: HTMLElement) => { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); };
  /** A grid of drops. With hundreds of them only the faces in sight are drawn. */
  const grid = (label: string, all: HTMLElement[]) => {
    const box = document.createElement('div'); box.className = 'dex'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label); box.append(...all);
    const see = eye ??= new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const img = e.target.querySelector('img'); if (img) pending.get(e.target)?.(img); pending.delete(e.target); see.unobserve(e.target); } }, { root: body, rootMargin: '200px' });
    for (const e of all) if (pending.has(e)) see.observe(e); return box;
  };
  /**
   * Every creature there is, in the order of their numbers, each in a drop (Korbi, 31 December 2026): those he has in
   * colour, with how many; those he has only come across grey; all others dark, without a name. A press on one of his own
   * goes one level deeper, to that species, and he becomes one of them; in a fight only his own species opens.
   */
  const species = () => {
    const all = Collection.list(), worn = Collection.worn(), now = Beast.species(worn); lately.set(now, worn);
    return grid('Creatures', Forms.SPECIES.map(s => {
      const mine = all.filter(w => Beast.species(w) === s), one = mine.find(w => w === lately.get(s)) ?? mine[0], known = Collection.knows(s), name = known ? Forms.of(one === undefined ? s * 3 : Forms.wants(one)).name : '???';
      const b = drop(`species ${s}`, mine.length ? '' : known ? 'met' : 'unknown', name, mine.length > 1 ? `×${mine.length}` : '', mine.length ? Forms.type(s).blood : known ? GREY : DARK, known ? img => one === undefined ? faces.form(img, s * 3, 0) : faces.into(img, one) : null, () => { if (s !== now) { if (Fights.on) return no(b); Collection.wear(one!); } go('kind'); });
      if (mine.length) b.setAttribute('aria-pressed', String(s === now)); else b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', mine.length ? `${name}, ${mine.length}` : known ? `${name}, seen` : 'Unknown');
      return b;
    }));
  };
  /** The forms of his species that are open to him, each in a drop. A press takes it, but not in a fight. */
  const forms = () => {
    const worn = Collection.worn(), type = Forms.type(Beast.species(worn)).blood;
    return grid('Forms', Forms.open().map(f => { const b = drop(`form ${f}`, '', Forms.of(f).name, '', type, img => faces.form(img, f, Beast.seed(worn)), () => { if (Fights.on) return no(b); Forms.choose(f); redraw(); }); b.setAttribute('aria-pressed', String(Forms.want() === f)); return b; }));
  };
  /** All he has of his species, the rarest first, each in a drop. A press makes him that one, but not in a fight. */
  const yours = () => {
    const worn = Collection.worn(), seeds = Collection.list().filter(w => Beast.species(w) === Beast.species(worn)), type = Forms.type(Beast.species(worn)).blood;
    if (seeds.some(s => !faces.get(s))) { asking ??= faces.know(seeds).then(() => { asking = null; redraw(); }, e => { asking = null; console.error('looks', e); }); return document.createElement('div'); }
    const look = (s: number) => faces.look(s, faces.get(s)!.kind);
    return grid('Yours', [...seeds].sort((a, b) => look(b).rarity - look(a).rarity).map(s => { const b = drop(`one ${s}`, '', look(s).name, RARITIES[look(s).rarity], type, img => faces.into(img, s), () => { if (Fights.on) return no(b); Collection.wear(s); redraw(); }); b.setAttribute('aria-pressed', String(s === worn)); return b; }));
  };
  // A level gives two points. Where they go is chosen on the first screen, whenever the player likes.
  const VALUES: [name: string, on: Power, ring?: Ring][] = [['Stamina', 1, 'stamina'], ['Rest', 3], ['Health', 0, 'health'], ['Heal', 2], ['Attack', 5], ['Speed', 4]];
  let points = 0, formed = 0, worn = 0;
  /** A point was spent or won, or he has another form: the first screen is built again. */
  const counted = () => { if (!menu.open || now !== 'home' && now !== 'creatures' && now !== 'kind' || Collection.strength().points === points && Collection.form === formed && Beast.species(Collection.worn()) === Beast.species(worn)) return; redraw(); };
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
  /** Which form he is, and which of his creatures of this species: first the rarity, then the one of that rarity. */
  const which = () => {
    const worn = Collection.worn(), seeds = Collection.list().filter(w => Beast.species(w) === Beast.species(worn)), box = document.createElement('div'), open = Forms.open(), at = open.indexOf(Forms.want()); box.className = 'turns';
    // The form he is, as soon as he has become more than one (Korbi, 31 December 2026: it must not be missing here).
    if (open.length > 1) box.append(turn('Form', Forms.of(Forms.want()).name, open.length, at, () => { Forms.choose(open[(at + 1) % open.length]); }, '', true));
    if (seeds.some(s => !faces.get(s))) { asking ??= faces.know(seeds).then(() => { asking = null; redraw(); }, e => { asking = null; console.error('looks', e); }); return box; }
    const rarity = (s: number) => faces.look(s, faces.get(s)!.kind).rarity, groups = RARITIES.map((_, r) => seeds.filter(s => rarity(s) === r)), had = groups.flatMap((g, r) => g.length ? [r] : []), r = rarity(worn), mine = groups[r], i = mine.indexOf(worn);
    box.append(turn('Rarity', RARITIES[r], had.length, had.indexOf(r), () => { Collection.wear(groups[had[(had.indexOf(r) + 1) % had.length]][0]); }, '', true),
      turn('Look', faces.look(worn, faces.get(worn)!.kind).name, mine.length, i, () => { Collection.wear(mine[(i + 1) % mine.length]); }, '', true));
    return box;
  };
  /** One attack of each type. A press takes the next one that is open; what comes at a higher level is said. */
  const moves = () => {
    const box = document.createElement('div'); box.className = 'turns'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Attacks');
    box.append(...Attacks.TYPES.map((type, place) => {
      const all = Attacks.of(place), open = Attacks.opened(place), now = Attacks.now(place), i = open.indexOf(now), later = all.find(m => !Attacks.open(m));
      return turn(type, now.name, open.length, i, () => Attacks.turn(place), later ? later.form && later.level <= Collection.strength().level ? `more as ${Forms.of(later.form).name}` : `more at level ${later.level}` : '');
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
  /** Every creature there is. */
  const creatures: MenuPage = { key: 'creatures', name: 'Creatures', build(page) { page.append(species()); } };
  /** One level deeper: the species he is, its forms and all he has of it. */
  const kind: MenuPage = { key: 'kind', name: 'Creature', under: 'creatures', says: () => Forms.of(Beast.species(Collection.worn()) * 3).name, build(page) { if (Forms.open().length > 1) page.append(forms()); page.append(yours()); } };

  // Controls
  const GESTURES: Record<string, string> = {
    tap: '<circle cx="14" cy="14" r="3.5" fill="currentColor"/><circle cx="14" cy="14" r="9"/>', hold: '<circle cx="14" cy="14" r="6.5" fill="currentColor"/><circle cx="14" cy="14" r="11"/>',
    down: '<circle cx="14" cy="6.5" r="3" fill="currentColor"/><path d="M14 10v14M8.5 18.5 14 24l5.5-5.5"/>', up: '<circle cx="14" cy="21.5" r="3" fill="currentColor"/><path d="M14 18V4M8.5 9.5 14 4l5.5 5.5"/>', side: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M8 9.5 3.5 14 8 18.5M20 9.5l4.5 4.5-4.5 4.5"/>',
    ...Object.fromEntries(['north', 'east', 'south', 'west'].map((k, i) => [k, `<path d="M10.5 3h7v7.5H25v7h-7.5V25h-7v-7.5H3v-7h7.5z"/><path transform="rotate(${i * 90} 14 14)" fill="currentColor" d="M10.5 3h7v7.5h-7z"/>`])),
    slide: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M14 3v5M14 20v5M3 14h5M20 14h5"/>',
  };
  const how = (text: string, d: Device) => text.split(/(\{\w+\})/).filter(s => s.trim()).map(s => {
    const k = s.match(/^\{(\w+)\}$/)?.[1], e = document.createElement('span'); if (!k) { e.textContent = s.trim(); return e; }
    if (GESTURES[k]) { e.innerHTML = `<svg class="gesture" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GESTURES[k]}</svg>`; return e.firstElementChild!; }
    const kbd = document.createElement('kbd'); kbd.textContent = k; if (d !== 'keys') kbd.className = 'round'; return kbd;
  });
  let shown: Device | null = null;
  // Only for the device in hand: the last one touched, also here in the menu.
  const guide: MenuPage = {
    key: 'controls', name: 'Controls',
    under: 'settings',
    build(page) {
      const d = shown = controls.now(), list = document.createElement('div'); list.className = 'glass pane moves';
      const { walks = false, swims = false } = Forms.of(Collection.form), moves = MOVES.filter(m => m.walks === undefined || m.walks === walks || m.swims && swims), first = walks ? 2 : 3;
      for (const m of [...moves.slice(0, first), ...COMBOS.map((c): Move => ({ ...c, name: Attacks.now(c.place).name, ...Cards.on ? { touch: 'Press its card', sticks: undefined } : {} })), { name: 'Next attack', pad: 'D-pad', keys: '{1} {2} {3} {4}', touch: Cards.on ? 'Swipe over its card' : '' } as Move, ...moves.slice(first)]) { if (!m[d]) continue; const l = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); l.className = 'line'; b.textContent = m.name; s.append(...how(d === 'touch' && Sticks.on && m.sticks || m[d], d)); l.append(b, s); list.append(l); }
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
        link('What beats what', 'assets/types/'), link('Assets', `assets/${WILD ? '' : `creatures/${Forms.of(Beast.species(Collection.worn()) * 3).key}/`}`)), pane(
        toggle('Sound', () => !window.Sound?.muted, on => window.Sound?.mute(!on)),
        toggle('Show fps', () => fps, on => { fps = on; keep('wildbeat.fps', on); $('stats').hidden = !on; }),
        ...matchMedia('(any-pointer: coarse)').matches || controls.now() === 'touch' ? [toggle('Touch controls', () => Sticks.on, on => Sticks.set(on))] : [],
        toggle('Attack cards', () => Cards.on, on => Cards.want(on)),
        ...Together.on ? [toggle('Closest player', () => closest, on => { closest = on; keep('wildbeat.noclosest', !on); })] : [],
        toggle('Invert up and down', () => controls.inverted, on => controls.invert(on)),
      ));
    },
  };
  pages.push(creatures, kind, settings, guide);
  const page = (key: string) => key === 'home' ? home : pages.find(p => p.key === key) ?? home;

  const draw = () => {
    const p = page(now); switches = []; eye?.disconnect(); pending.clear(); back.textContent = now === 'home' ? 'Close' : 'Back'; menu.dataset.page = now; menu.setAttribute('aria-label', p.name);
    const fresh = document.createElement('div'); fresh.className = 'dock'; if (now !== 'home') { const h = document.createElement('h1'); h.className = 'name'; h.innerHTML = '<b></b>'; h.firstElementChild!.textContent = p.says?.() || p.name; fresh.append(h); } p.build(fresh); body.replaceChildren(fresh); for (const [k, e] of glass) if (!e.isConnected) glass.delete(k); refresh();
  };
  /** The things of a page by their order, so that the selection stays where it was when the page is built again. */
  const spot = () => { const e = glide.at; return e && body.contains(e) ? [...body.querySelectorAll('button,a,input,textarea')].indexOf(e) : -1; };
  // It begins on the look that is worn, if that is on the screen.
  const start = () => { const first = body.querySelector<HTMLElement>(`[data-key="${places[now]}"]`) ?? body.querySelector<HTMLElement>('[aria-pressed=true]') ?? [...body.querySelectorAll<HTMLElement>('button,a')].find(e => e.offsetParent) ?? back; first.focus({ preventScroll: true }); if (first !== back) first.scrollIntoView({ block: 'nearest' }); glide.to(first, true); };
  const named = (e: HTMLElement) => e.dataset.name ?? e.getAttribute('aria-label') ?? e.textContent;
  // On these screens buttons come and go, so there the selection stays on what it was on by its name.
  const redraw = () => {
    if (!menu.open) return; const was = glide.at, at = spot(), top = body.scrollTop; draw(); body.scrollTop = top; if (at < 0) return;
    const all = [...body.querySelectorAll<HTMLElement>('button,a,input,textarea')], e = now !== 'home' && now !== 'creatures' && now !== 'kind' ? all[at] : all.find(e => e === was) ?? all.find(e => named(e) === named(was!)); if (e) { e.focus({ preventScroll: true }); glide.to(e, true); } else start();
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
    /** A text from controls.ts with its keys and gestures drawn. */
    how,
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
