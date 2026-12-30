// The menu: who you are and whom you have collected, how to play on each device, and a few choices. While it is open Hoozap
// waits, and the world lives on behind the glass. Every button works with a finger, a mouse, the keyboard and a controller,
// because Look.glide moves the selection. A script loaded after this one adds a page of its own with `Menu.add`.

/** A page of the menu. It gets a row on the first page, unless it is hidden there. */
interface MenuPage {
  key: string; name: string;
  /** The small text of its row, asked again whenever the menu is drawn. */
  about?(): string;
  /** Fills the page. `Menu.redraw` calls it again. */
  build(page: HTMLElement): void;
  /** Where the page is left. */
  left?(): void;
}

const Menu = (() => {
  const $ = (id: string) => document.getElementById(id)!, menu = $('menu') as HTMLDialogElement, button = $('open') as HTMLButtonElement, body = $('page'), title = $('title');
  const kept = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } }, keep = (key: string, on: boolean) => { try { localStorage.setItem(key, on ? '1' : ''); } catch { /* A page without storage forgets it. */ } };
  const pages: MenuPage[] = [], places: Record<string, string> = {}, { button: make } = Look;
  let controls: ReturnType<typeof Controls>, act: { again(): void }, now = 'home', closed = 0, front = 0, free = { x: 0, y: 0, wide: 2, high: 2 };
  const glide = Look.glide(menu, true);

  // Pieces of a page
  const pane = (...rows: HTMLElement[]) => { const d = document.createElement('div'); d.className = 'glass pane'; d.append(...rows); return d; };
  const row = (name: string, about: string, go: () => void) => { const b = make('row', '<span><b></b><i></i></span>', go); b.querySelector('b')!.textContent = name; const i = b.querySelector('i')!; if (about) i.textContent = about; else i.remove(); return b; };
  const big = (name: string, go: () => void) => { const b = make('act glass', '', go); b.textContent = name; return b; };
  const acts = (...all: HTMLElement[]) => { const d = document.createElement('div'); d.className = 'acts'; d.append(...all); return d; };
  let switches: [HTMLElement, () => boolean][] = [];
  const toggle = (name: string, get: () => boolean, set: (on: boolean) => void) => { const b = row(name, '', () => { set(!get()); refresh(); }); b.setAttribute('role', 'switch'); switches.push([b, get]); return b; };
  const refresh = () => { for (const [b, get] of switches) { const on = String(get()); if (b.getAttribute('aria-checked') !== on) b.setAttribute('aria-checked', on); } };

  // The readout of speed and size is off until somebody wants it. The device remembers the choice.
  let fps = kept('wildbeat.fps'); $('stats').hidden = !fps;

  // Hoozaps: his faces and colours come from his own module, see creatures/hoozap/looks.ts.
  const faces = Faces(fetch(`${BASE}hoozap.wasm?${MARK}`).then(r => r.arrayBuffer()));
  const all = () => { const own = Collection.own(), won = Collection.list(); return won.includes(own) ? won : [own, ...won]; };
  const colours = async () => { const s = Collection.worn(); await faces.know([s]); if (s === Collection.worn()) Look.wear(faces.known.get(s)!.traits); if (!menu.open) return; if (now === 'hoozaps') body.querySelector('.name')?.replaceWith(who()); else if (now === 'home') redraw(); };
  const known = () => faces.known.get(Collection.worn());
  const called = () => { const k = known(); return k ? `${LOOK_NAMES[k.kind]}, ${RARITIES[rarityOf(k.kind)]}` : ''; };
  /** The name under the creature. */
  const who = () => { const d = document.createElement('div'), k = known(); d.className = 'name'; d.innerHTML = '<b>Hoozap</b><span></span>'; if (k) { const em = document.createElement('em'); em.textContent = RARITIES[rarityOf(k.kind)]; d.lastElementChild!.append(LOOK_NAMES[k.kind], em); } return d; };
  let looks: ReturnType<typeof Looks> | null = null, asked = 0;
  const hoozaps: MenuPage = {
    key: 'hoozaps', get name() { return Collection.list().length ? 'Hoozaps' : 'Hoozap'; }, about: called,
    build(page) {
      looks ??= Looks(faces, { counts: true, wear: seed => {
        const ok = Collection.wear(seed), say = body.querySelector('.say'); if (say) say.textContent = ok ? '' : 'You can change once no wild Hoozap is near.';
        return ok;
      } });
      const say = document.createElement('p'); say.className = 'small say'; say.setAttribute('role', 'status');
      page.append(who(), Rings.bars(), looks.box, say, acts(big('Controls', () => go('controls')), big('Fly', close)));
      // With nobody won yet there is nothing to choose from.
      looks.box.hidden = !Collection.list().length;
      const mine = ++asked, seeds = all(); if (looks.box.hidden) return;
      void faces.know(seeds).then(() => {
        if (mine !== asked || !looks) return;
        const groups: number[][] = RARITIES.map(() => []); for (const s of seeds) groups[rarityOf(faces.known.get(s)!.kind)].push(s);
        looks.fill(groups, Collection.worn());
        if (glide.at && looks.box.contains(glide.at)) { looks.first.focus({ preventScroll: true }); glide.to(looks.first, true); }
      }, e => console.error('looks', e));
    },
  };

  // Controls
  const GESTURES: Record<string, string> = {
    tap: '<circle cx="14" cy="14" r="3.5" fill="currentColor"/><circle cx="14" cy="14" r="9"/>', hold: '<circle cx="14" cy="14" r="6.5" fill="currentColor"/><circle cx="14" cy="14" r="11"/>',
    down: '<circle cx="14" cy="6.5" r="3" fill="currentColor"/><path d="M14 10v14M8.5 18.5 14 24l5.5-5.5"/>', side: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M8 9.5 3.5 14 8 18.5M20 9.5l4.5 4.5-4.5 4.5"/>',
    slide: '<circle cx="14" cy="14" r="3" fill="currentColor"/><path d="M14 3v5M14 20v5M3 14h5M20 14h5"/>',
  };
  const how = (text: string) => text.split(/(\{\w+\})/).filter(s => s.trim()).map(s => {
    const k = s.match(/^\{(\w+)\}$/)?.[1], e = document.createElement('span'); if (!k) { e.textContent = s.trim(); return e; }
    if (GESTURES[k]) { e.innerHTML = `<svg class="gesture" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GESTURES[k]}</svg>`; return e.firstElementChild!; }
    const kbd = document.createElement('kbd'); kbd.textContent = k; if (/^[ABXY]$/.test(k)) kbd.className = 'round'; return kbd;
  });
  let shown: Device | null = null;
  const DEVICES: [Device, string][] = [['touch', 'Touch'], ['pad', 'Controller'], ['keys', 'Keyboard']];
  const guide: MenuPage = {
    key: 'controls', name: 'Controls', about: () => 'Moves and combos',
    build(page) {
      const list = document.createElement('div'), tabs = document.createElement('div'); tabs.className = 'glass tabs'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Device'); list.className = 'glass pane moves';
      const show = (d: Device) => {
        shown = d; for (const [i, [of]] of DEVICES.entries()) tabs.children[i].setAttribute('aria-pressed', String(of === d));
        const line = (m: Move) => { const l = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); l.className = 'line'; b.textContent = m.name; s.append(...how(m[d])); l.append(b, s); return l; };
        const note = document.createElement('p'), head = document.createElement('div'); note.className = 'small'; note.append(...how(NOTES[d]).flatMap(e => [e, ' '])); head.className = 'line'; head.innerHTML = '<h2>Combos</h2>'; if (!COMBOS.length) { const s = document.createElement('span'); s.textContent = 'Come with the attacks'; s.className = 'small'; head.append(s); }
        list.replaceChildren(...MOVES.map(line), note, head, ...COMBOS.map(line));
      };
      for (const [d, name] of DEVICES) { const b = make('', name, () => show(d)); b.addEventListener('focus', () => show(d)); tabs.append(b); }
      show(shown ?? controls.device); page.append(tabs, list);
    },
  };

  const home: MenuPage = {
    key: 'home', name: 'Wildbeat',
    build(page) {
      const rows = pages.map(p => { const b = row(p.name, p.about?.() ?? '', () => go(p.key)); b.dataset.key = p.key; if (p === hoozaps) { const i = faces.face(); b.prepend(i); faces.into(i, Collection.worn()); } return b; });
      const assets = document.createElement('a'); assets.className = 'row'; assets.href = `${BASE}assets/`; assets.innerHTML = '<span><b>Assets</b><i>Everything alone, up close</i></span>';
      page.append(pane(...rows, assets), pane(
        toggle('Sound', () => !window.Sound?.muted, on => window.Sound?.mute(!on)),
        toggle('Show fps', () => fps, on => { fps = on; keep('wildbeat.fps', on); $('stats').hidden = !on; }),
        toggle('Invert up and down', () => controls.inverted, on => controls.invert(on)),
      ), acts(big('Start over', () => { act.again(); close(); }), big('Fly', close)));
    },
  };
  pages.push(hoozaps, guide);
  const page = (key: string) => key === 'home' ? home : pages.find(p => p.key === key) ?? home;

  const back = $('back') as HTMLButtonElement;
  const draw = () => {
    const p = page(now); switches = []; title.textContent = p.name; menu.dataset.page = now; menu.setAttribute('aria-label', p.name);
    const fresh = document.createElement('div'); fresh.className = 'dock'; p.build(fresh); body.replaceChildren(fresh); refresh();
  };
  /** The things of a page by their order, so that the selection stays where it was when the page is built again. */
  const spot = () => { const e = glide.at; return e && body.contains(e) ? [...body.querySelectorAll('button,a,input')].indexOf(e) : -1; };
  const start = () => { const again = body.querySelector<HTMLElement>(`[data-key="${places[now]}"]`) ?? body.querySelector<HTMLElement>('.tabs [aria-pressed=true],.kinds [aria-pressed=true]') ?? (now === 'home' ? body.querySelector<HTMLElement>('.acts button:last-child') : body.querySelector<HTMLElement>('button,a')) ?? back; again.focus({ preventScroll: true }); glide.to(again, true); };
  const redraw = () => { if (!menu.open) return; const at = spot(), top = body.scrollTop; draw(); body.scrollTop = top; const e = at < 0 ? null : body.querySelectorAll<HTMLElement>('button,a,input')[at]; if (e) { e.focus({ preventScroll: true }); glide.to(e, true); } };
  const go = (key: string) => { if (now !== key) page(now).left?.(); if (now === 'home') places.home = key; now = key; draw(); body.scrollTop = 0; start(); };
  const open = (key = 'home') => {
    if (menu.open) { if (key !== now) go(key); return; }
    controls.held = true; controls.release(); document.exitPointerLock?.(); shown = null; delete places.home; now = key; menu.showModal(); go(key);
  };
  const close = () => menu.close();
  const up = () => now === 'home' ? close() : go('home');

  menu.addEventListener('close', () => { page(now).left?.(); controls.held = false; controls.release(); closed = performance.now(); button.blur(); });
  menu.addEventListener('cancel', e => { e.preventDefault(); up(); });
  back.addEventListener('click', up); button.addEventListener('click', () => open());
  menu.addEventListener('keydown', e => { const w = Look.WAYS[e.key]; if (!w || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches('input')) return; e.preventDefault(); glide.step(...w); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.open && controls && performance.now() - closed > 200) { e.preventDefault(); open(); } });
  // The browser keeps Esc for itself while the mouse is caught, and lets go of the mouse instead.
  let caught = false;
  document.addEventListener('pointerlockchange', () => { if (caught && !document.pointerLockElement && document.hasFocus()) open(); caught = !!document.pointerLockElement; });

  return {
    /** Adds a page, at load time. */
    add(p: MenuPage) { pages.push(p); },
    open, close, redraw,
    get isOpen() { return menu.open; },
    begin(c: typeof controls, a: typeof act) { controls = c; act = a; Collection.changed(() => { void colours().catch(e => console.error('colours', e)); }); void colours().catch(e => console.error('colours', e)); },
    /** Once in every picture: with a controller, Options opens and closes, A presses and B goes back. */
    step() {
      const pressed = Look.pad(menu.open);
      if (pressed.has('menu')) { if (menu.open) close(); else { controls.device = 'pad'; open(); } return; }
      if (!menu.open) return; refresh();
      for (const k of pressed) if (Look.WAYS[k]) glide.step(...Look.WAYS[k]);
      if (pressed.has('do')) glide.press(); else if (pressed.has('back')) up();
    },
    /** How far the camera has gone round to his front, 0 to 1, and where he should stand in the picture. */
    front(dt: number) {
      const to = menu.open && now === 'hoozaps' ? 1 : 0, dock = body.firstElementChild;
      front = matchMedia('(prefers-reduced-motion: reduce)').matches ? to : front + Math.sign(to - front) * Math.min(Math.abs(to - front), dt / .55);
      if (!front) return null;
      if (to && dock) {
        const r = dock.getBoundingClientRect(), beside = r.left > innerWidth * .3, x = r.left / innerWidth, y = r.top / innerHeight;
        free = beside ? { x: x - 1, y: 0, wide: 2 * x, high: 1.8 } : { x: 0, y: 1 - y - .04, wide: 1.9, high: 2 * y - .1 };
      }
      return { k: front * front * (3 - 2 * front), ...free };
    },
  };
})();
