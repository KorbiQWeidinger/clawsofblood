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
  let controls: ReturnType<typeof Controls>, now = 'home', closed = 0, heart: HTMLButtonElement, title: HTMLElement;
  const glide = Look.glide(menu, true);

  // Pieces of a page
  const pane = (...rows: HTMLElement[]) => { const d = document.createElement('div'); d.className = 'glass pane'; d.append(...rows); return d; };
  const row = (name: string, go: () => void) => { const b = make('row', '<b></b>', go); b.firstElementChild!.textContent = name; return b; };
  let switches: [HTMLElement, () => boolean][] = [];
  const toggle = (name: string, get: () => boolean, set: (on: boolean) => void) => { const b = row(name, () => { set(!get()); refresh(); }); b.setAttribute('role', 'switch'); switches.push([b, get]); return b; };
  const refresh = () => { for (const [b, get] of switches) { const on = String(get()); if (b.getAttribute('aria-checked') !== on) b.setAttribute('aria-checked', on); } };

  // The readout of speed and size is off until somebody wants it. The device remembers the choice.
  let fps = kept('wildbeat.fps'); $('stats').hidden = !fps;
  // The light on the side of the closest player is on until somebody turns it off.
  let closest = !kept('wildbeat.noclosest');

  // The faces and colours of each species come from its own module, see creatures/hoozap/looks.ts. Here a creature is named as in `Beast`.
  const each = new Map<number, ReturnType<typeof Faces>>(), of = (species: number) => { let f = each.get(species); if (!f) { const { from } = Forms.of(species * 3); each.set(species, f = Faces(own(`${from}.wasm`), from)); } return f; };
  const faces = {
    get: (who: number) => of(Beast.species(who)).known.get(Beast.seed(who)), face: () => of(0).face(), into: (img: HTMLImageElement, who: number) => of(Beast.species(who)).into(img, Beast.seed(who)),
    know: (some: number[]) => Promise.all([...new Set(some.map(Beast.species))].map(s => of(s).know(some.filter(w => Beast.species(w) === s).map(Beast.seed)))),
    /** The name and the rarity of its look. */
    look: (who: number, kind: number) => Forms.looks(Beast.species(who))[kind],
  };
  const colours = async () => {
    const s = Collection.worn(); await faces.know([s]); if (s !== Collection.worn()) return;
    Look.wear(faces.get(s)!.traits); if (menu.open && now === 'home') { const was = title; title = who(); title.style.opacity = was.style.opacity; was.replaceWith(title); }
  };
  const known = () => faces.get(Collection.worn());
  /** The name under the creature. */
  const who = () => { const d = document.createElement('div'), k = known(); d.className = 'name'; d.innerHTML = '<b></b><span></span>'; d.firstElementChild!.textContent = Forms.of(Collection.form).name; if (k) { const em = document.createElement('em'), look = faces.look(Collection.worn(), k.kind); em.textContent = RARITIES[look.rarity]; d.lastElementChild!.append(look.name, em); } return d; };
  /** His forms, as soon as there is more than one. In a fight he stays as he is. */
  const forms = () => tabs('Form', Forms.open().map(f => ({ name: Forms.of(f).name, on: Forms.want() === f, take: () => Forms.choose(f) })));
  /** His creatures, one of each species: the one he was last, on this visit. */
  const lately = new Map<number, number>();
  const species = () => {
    const all = Collection.list(), worn = Collection.worn(), now = Beast.species(worn); lately.set(now, worn);
    return tabs('Creature', Forms.SPECIES.filter(s => all.some(w => Beast.species(w) === s)).map(s => { const one = all.find(w => w === lately.get(s)) ?? all.find(w => Beast.species(w) === s)!; return { name: Forms.of(Forms.wants(one)).name, on: s === now, take: () => { Collection.wear(one); } }; }));
  };
  const tabs = (label: string, all: { name: string; on: boolean; take(): void }[]) => {
    const box = document.createElement('div'); box.className = 'glass tabs'; box.hidden = all.length < 2; if (box.hidden) return box; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
    box.append(...all.map(t => { const b = make('', '<span></span>', () => { if (Fights.on) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } t.take(); redraw(); }); b.firstElementChild!.textContent = t.name; b.setAttribute('aria-pressed', String(t.on)); return b; })); return box;
  };
  // A level gives two points. Where they go is chosen on the first screen, whenever the player likes.
  const VALUES: [name: string, on: Power, ring?: Ring][] = [['Stamina', 1, 'stamina'], ['Health', 0, 'health'], ['Attack', 5], ['Speed', 4], ['Stamina recovery', 3], ['Health recovery', 2]];
  let points = 0, formed = 0, worn = 0;
  /** A point was spent or won, or he has another form: the page is built again. */
  const counted = () => { if (!menu.open || now !== 'home' && now !== 'creature' || Collection.strength().points === points && Collection.form === formed && Beast.species(Collection.worn()) === Beast.species(worn)) return; redraw(); };
  let looks: ReturnType<typeof Looks> | null = null, asked = 0;
  const home: MenuPage = {
    key: 'home', name: 'Menu',
    build(page) {
      const assets = document.createElement('a'); assets.className = 'row on-to'; assets.href = `${ROOT}assets/${WILD ? '' : 'creatures/hoozap/'}`; assets.innerHTML = '<b>Assets</b>';
      const s = Collection.strength(); points = s.points; formed = Collection.form; worn = Collection.worn();
      // With keys and a controller the drop is severed like a button is pressed. A finger and the mouse cut the blood itself, see drop.ts.
      heart = make('heart', ''); heart.addEventListener('click', e => { if (!e.detail) Drop.sever(); }); heart.setAttribute('aria-label', 'Another creature');
      page.append(heart, title = who(), pane(
        ...pages.filter(p => !p.under && p.says?.() !== '').map(p => { const b = row(p.says?.() ?? p.name, p.go ?? (() => go(p.key))); if (!p.go) b.classList.add('on-to'); b.dataset.key = p.key; if (p.key === 'creature' && Collection.strength().points) b.append(Object.assign(document.createElement('em'), { textContent: String(Collection.strength().points) })); return b; }), assets,
      ));
    },
  };
  const creature: MenuPage = {
    key: 'creature', name: 'Creature',
    build(page) {
      looks ??= Looks(faces, { counts: true, wear: who => Collection.wear(who) });
      const mine = ++asked, seeds = Collection.list().filter(w => Beast.species(w) === Beast.species(Collection.worn())), won = seeds.length > 1; looks.box.hidden = !won;
      const s = Collection.strength(); points = s.points; formed = Collection.form; worn = Collection.worn();
      page.append(species(), forms(), Rings.bars(VALUES.map(([name, on, ring]) => ({ name, on, ring, value: s.values[on], end: s.ends[on] })), points, on => { Collection.spend(on); }), looks.box);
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
    build(page) {
      const d = shown = controls.now(), list = document.createElement('div'); list.className = 'glass pane moves';
      const { walks = false, swims = false } = Forms.of(Collection.form), moves = MOVES.filter(m => m.walks === undefined || m.walks === walks || m.swims && swims), first = walks ? 2 : 3;
      for (const m of [...moves.slice(0, first), ...COMBOS.map(c => ({ ...c, name: Attacks.now(c.place).name })), ...moves.slice(first)]) { if (!m[d]) continue; const l = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); l.className = 'line'; b.textContent = m.name; s.append(...how(m[d], d)); l.append(b, s); list.append(l); }
      page.append(list);
    },
  };
  const using = (d: Device) => { controls.used(d); if (menu.open && now === 'controls' && shown !== d) redraw(); };

  // One attack of each type. Those of a higher level say from which one on they can be had.
  const attacks: MenuPage = {
    key: 'attacks', name: 'Attacks',
    build(page) {
      page.append(...Attacks.TYPES.map((type, place) => {
        const box = document.createElement('div'), h = document.createElement('h2'), two = document.createElement('div'); box.className = 'kind-of'; h.textContent = type; two.className = 'glass tabs';
        two.append(...Attacks.of(place).map(m => { const open = Attacks.open(m), b = make('', '<span></span>', () => { Attacks.choose(m); redraw(); }); b.disabled = !open; b.firstElementChild!.textContent = m.name; if (!open) { const i = document.createElement('i'); i.textContent = m.form && m.level <= Collection.strength().level ? `As ${Forms.of(m.form).name}` : `Level ${m.level}`; b.append(i); } b.setAttribute('aria-pressed', String(Attacks.now(place) === m)); return b; }));
        box.append(h, two); return box;
      }));
    },
  };

  // Every switch there is.
  const settings: MenuPage = {
    key: 'settings', name: 'Settings',
    build(page) {
      page.append(pane(
        toggle('Sound', () => !window.Sound?.muted, on => window.Sound?.mute(!on)),
        toggle('Show fps', () => fps, on => { fps = on; keep('wildbeat.fps', on); $('stats').hidden = !on; }),
        ...Together.on ? [toggle('Closest player', () => closest, on => { closest = on; keep('wildbeat.noclosest', !on); })] : [],
        toggle('Invert up and down', () => controls.inverted, on => controls.invert(on)),
      ));
    },
  };
  pages.push(creature, attacks, guide, settings);
  const page = (key: string) => key === 'home' ? home : pages.find(p => p.key === key) ?? home;

  const draw = () => {
    const p = page(now); switches = []; back.textContent = now === 'home' ? 'Close' : 'Back'; menu.dataset.page = now; menu.setAttribute('aria-label', p.name);
    const fresh = document.createElement('div'); fresh.className = 'dock'; if (now !== 'home') { const h = document.createElement('h1'); h.className = 'name'; h.innerHTML = '<b></b>'; h.firstElementChild!.textContent = p.says?.() || p.name; fresh.append(h); } p.build(fresh); body.replaceChildren(fresh); refresh();
  };
  /** The things of a page by their order, so that the selection stays where it was when the page is built again. */
  const spot = () => { const e = glide.at; return e && body.contains(e) ? [...body.querySelectorAll('button,a,input,textarea')].indexOf(e) : -1; };
  const start = () => { const first = body.querySelector<HTMLElement>(`[data-key="${places[now]}"]`) ?? [...body.querySelectorAll<HTMLElement>('button,a')].find(e => e.offsetParent) ?? back; first.focus({ preventScroll: true }); if (first.dataset.key) first.scrollIntoView({ block: 'nearest' }); glide.to(first, true); };
  const named = (e: HTMLElement) => e.getAttribute('aria-label') ?? e.textContent;
  // On the first screen and on Creature buttons come and go, so there the selection stays on what it was on by its name.
  const redraw = () => {
    if (!menu.open) return; const was = glide.at, at = spot(), top = body.scrollTop; draw(); body.scrollTop = top; if (at < 0) return;
    const all = [...body.querySelectorAll<HTMLElement>('button,a,input,textarea')], e = now !== 'home' && now !== 'creature' ? all[at] : all.find(e => e === was) ?? all.find(e => named(e) === named(was!)); if (e) { e.focus({ preventScroll: true }); glide.to(e, true); } else if (now === 'home' || now === 'creature') start();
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
    /** Whether the light on the side of the closest player is wanted. */
    get closest() { return closest; },
    begin(c: typeof controls) { controls = c; Collection.changed(() => { counted(); void colours().catch(e => console.error('colours', e)); }); void colours().catch(e => console.error('colours', e)); },
    /** Once in every picture: with a controller, Options opens and closes, A presses and B goes back. */
    step() {
      button.hidden = controls.now() !== 'touch';
      const pressed = Look.pad(menu.open); if (menu.open && pressed.size) using('pad');
      if (Account.pad(pressed)) return;
      if (pressed.has('menu')) { if (menu.open) close(); else { controls.used('pad'); open(); } return; }
      if (!menu.open) return; refresh();
      for (const k of pressed) if (Look.WAYS[k]) move(...Look.WAYS[k]);
      if (pressed.has('do')) glide.press(); else if (pressed.has('back')) up();
    },
    /** How far the camera has gone round to his front, 0 to 1, and where he should stand in the picture: in the middle of the drop. */
    front() {
      const dock = body.firstElementChild;
      if (menu.open && dock) {
        const r = dock.getBoundingClientRect(), beside = r.left > innerWidth * .3;
        const main = now === 'home'; if (beside) Drop.hang(0, 0, r.left, innerHeight, main); else Drop.hang(0, 0, innerWidth, r.top, main);
        // The name goes with the old one and comes with the new one.
        if (main) { title.style.opacity = String(Drop.clear); const [a, b, c, d] = Drop.box; Object.assign(heart.style, { left: `${a}px`, top: `${b}px`, width: `${c}px`, height: `${d}px` }); }
      }
      Drop.chosen = menu.open && now === 'home' && heart.classList.contains('on'); return Drop.out ? { k: Drop.out, ...Drop.free } : null;
    },
  };
})();
