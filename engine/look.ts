// The look of all menus and buttons, for every page: site/look.css draws it, this file gives it its colours and moves the
// selection. Built to /look.js; pages load both before their own scripts. docs/menus.md says how to use it.

type Rgb = [r: number, g: number, b: number];
type Colours = { accent: Rgb; base: Rgb; ink: Rgb; soft: Rgb; deep: Rgb; pane: Rgb };
interface Glide {
  /** Selects an element, or nothing. */
  to(e: HTMLElement | null, quick?: boolean): void;
  /** Selects the nearest button in a direction: 1 is right and down. Says whether there was one. */
  step(x: number, y: number): boolean;
  /** Presses what is selected, as a controller does it. */
  press(): void;
  readonly at: HTMLElement | null;
}

const Look = (() => {
  // A theme is a base, an accent and the contrast between them. Lightness is set in OKLCH, where the same number looks
  // equally light in every colour, so that red reads as well as blue.
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const linear = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, curved = (v: number) => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055;
  type Lch = [light: number, chroma: number, hue: number];
  const toLch = (c: Rgb): Lch => {
    const [r, g, b] = c.map(linear), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .8086757660 * s;
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
  };
  const raw = ([L, C, h]: Lch): Rgb => {
    const A = C * Math.cos(h), B = C * Math.sin(h), l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  // Colours no screen can show lose chroma until one can.
  const toRgb = ([L, C, h]: Lch): Rgb => { while (C > 0 && raw([L, C, h]).some(v => v < -.0005 || v > 1.0005)) C -= .004; return raw([L, Math.max(0, C), h]).map(v => clamp(curved(Math.max(0, v)))) as Rgb; };
  const over = (a: Rgb, k: number, b: Rgb) => a.map((v, i) => v * k + b[i] * (1 - k)) as Rgb;

  /**
   * The theme of a Hoozap, from the dyes among his traits (creatures/hoozap/shape/looks.blood): how much grey stays, then
   * what stands for green and for blue in his coat, and the same for his lightning.
   */
  const theme = (traits: ArrayLike<number>): Colours => {
    const t = traits, grey = t[15], white = t[19] > .5;
    const dyed = ([r, g, b]: Rgb, at: number, left: number) => [0, 1, 2].map(k => Math.max(0, r * left + t[at + k] * (g - r) + t[at + 4 + k] * (b - r))) as Rgb;
    const bolt = toLch(dyed([.10, .74, 1], 20, 0)), coat = toLch(dyed([.10, .18, .40], 12, grey)), h = bolt[2];
    const accent = toRgb([Math.min(.85, Math.max(.70, bolt[0] + .07)), Math.min(bolt[1], .17), h]), base = toRgb([.17, coat[0] > .6 ? .022 : .052, grey < .5 || white ? h : coat[2]]);
    return { accent, base, ink: toRgb([.985, .006, h]), soft: toRgb([.90, .02, h]), deep: toRgb([.20, .05, h]), pane: over(accent, .20, base) };
  };

  /**
   * The blood of a creature, from the same numbers: gold for those that are white and gold, black for the dark ones, and for all
   * others the colour of their lightning or fire.
   */
  const blood = (traits: ArrayLike<number>) => {
    const t = traits, grey = t[15], [r, g, b] = [.10, .74, 1], [, , hue] = toLch([0, 1, 2].map(k => Math.max(0, t[20 + k] * (g - r) + t[24 + k] * (b - r))) as Rgb);
    if (grey > 2) return { clears: [1, .72, .20] as Rgb, body: [.62, .33, .05] as Rgb, metal: 1 };
    if (grey < .7) return { clears: over([.30, .27, .29], .62, toRgb([.75, .16, hue])), body: over([.012, .010, .013], .95, toRgb([.75, .16, hue])), metal: 0 };
    return { clears: toRgb([.68, .20, hue]).map(v => Math.max(.10, v)) as Rgb, body: toRgb([.33, .15, hue]), metal: 0 };
  };

  /** The types by their number, from 1, with the light of each, as in engine/rules/elements.blood. */
  const TYPES: { name: string; light: Rgb }[] = [{ name: 'Storm', light: [.62, .52, 1] }, { name: 'Water', light: [.10, .70, 1] }, { name: 'Fire', light: [1, .42, .10] }, { name: 'Frost', light: [.62, .90, 1] }, { name: 'Stone', light: [.86, .66, .40] }];
  /** The name of a type and the blood of its drop, wherever a type or what belongs to it is shown in one. */
  const typeName = (number: number) => (TYPES[number - 1] ?? TYPES[0]).name;
  const typeBlood = (number: number) => { const l = (TYPES[number - 1] ?? TYPES[0]).light; return { clears: l, body: l.map(v => v * .42) as Rgb, metal: 0 }; };

  // The last colours are kept, so that the lists of assets have them too and a page starts in them.
  const root = document.documentElement, KEPT = 'wildbeat.colours';
  const paint = (all: Record<string, string>) => {
    for (const [k, v] of Object.entries(all)) if (/^[\d ]{5,11}$/.test(v)) root.style.setProperty(`--c-${k}`, v);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', `rgb(${(all.base ?? '').replace(/ /g, ',')})`);
  };
  try { const old = JSON.parse(localStorage.getItem(KEPT) ?? 'null'); if (old) paint(old); } catch { /* A page without storage starts in blue. */ }
  /** Gives the page the colours of the Hoozap with these traits. */
  const wear = (traits: ArrayLike<number>) => {
    const all = Object.fromEntries(Object.entries(theme(traits)).map(([k, c]) => [k, c.map(v => Math.round(v * 255)).join(' ')]));
    paint(all); try { localStorage.setItem(KEPT, JSON.stringify(all)); } catch { /* See above. */ }
  };

  /** The weakest contrast of text on glass, with nothing but white behind the menu. Below 4.3 it is too hard to read. */
  const reads = (traits: ArrayLike<number>) => {
    const t = theme(traits), own = getComputedStyle(root), of = (n: string) => Number(own.getPropertyValue(n)), light = (c: Rgb) => { const [r, g, b] = c.map(linear); return .2126 * r + .7152 * g + .0722 * b; };
    const pane = over(t.pane, of('--pane'), over(t.base, of('--veil'), [1, 1, 1])), pair = (a: Rgb, b: Rgb) => (light(a) + .05) / (light(b) + .05);
    return Math.min(pair(t.soft, pane), pair(t.ink, over(t.accent, .23, pane)), pair(t.accent, t.deep));
  };

  // Some browsers on an iPhone held sideways, such as Chrome, already keep the page clear of the camera and still report the
  // space for it, which would then be left free twice. A page that lost that space has far less than the whole width.
  const sides = () => {
    root.style.removeProperty('--safe-l'); root.style.removeProperty('--safe-r'); if (innerWidth < innerHeight) return;
    const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)'; root.append(probe);
    const at = getComputedStyle(probe), left = parseFloat(at.paddingLeft) || 0, right = parseFloat(at.paddingRight) || 0, lost = Math.max(screen.width, screen.height) - innerWidth; probe.remove();
    if (left + right > 0 && lost > left + right + 40) { root.style.setProperty('--safe-l', '0px'); root.style.setProperty('--safe-r', '0px'); }
  };
  sides(); addEventListener('resize', sides);

  const CAN = 'button:not(:disabled),a[href],input,textarea';
  const seen = (e: HTMLElement) => e.getClientRects().length > 0;
  /**
   * Gives a box its selection. It follows the finger, the mouse and the keyboard's focus. With `keep` something is always
   * selected, as in a menu; without, the selection goes when the focus does.
   */
  const glide = (box: HTMLElement, keep = false): Glide => {
    const sel = document.createElement('div'); sel.className = 'sel gone'; box.classList.add('glide'); box.append(sel);
    let at: HTMLElement | null = null;
    // Whatever around it changes its size may move it.
    const sizes = new ResizeObserver(() => place(true));
    let spot = '';
    const place = (moved = false) => {
      if (!at || !box.contains(at) || !seen(at)) { sel.classList.add('gone'); return; }
      const a = at.getBoundingClientRect(), b = box.getBoundingClientRect();
      const to = `translate(${a.left - b.left - box.clientLeft + box.scrollLeft}px,${a.top - b.top - box.clientTop + box.scrollTop}px)`, now = `${to} ${a.width} ${a.height}`;
      if (now === spot) return; spot = now; if (moved) sel.classList.add('quick');
      Object.assign(sel.style, { transform: to, width: `${a.width}px`, height: `${a.height}px`, borderRadius: getComputedStyle(at).borderRadius });
    };
    const to = (e: HTMLElement | null, quick = false) => {
      if (sel.parentNode !== box) box.append(sel);
      if (e === at && e && !sel.classList.contains('gone')) return place();
      at?.classList.remove('on', 'down'); const hidden = sel.classList.contains('gone'); at = e;
      // What scrolls by itself shows its own choice.
      const own = !e || !!e.closest('.faces') || e.matches('input,textarea');
      sel.classList.remove('down', 'lit'); sel.classList.toggle('gone', own); if (!e) return;
      e.classList.add('on'); if (own) return;
      sizes.disconnect(); for (let p: HTMLElement | null = e; p; p = p === box ? null : p.parentElement) sizes.observe(p);
      sel.classList.toggle('locked', e.getAttribute('aria-disabled') === 'true'); sel.classList.toggle('quick', quick || hidden); place(); void sel.offsetWidth; if (!quick) sel.classList.add('lit');
    };
    const of = (t: EventTarget | null) => { const e = t instanceof Element ? t.closest<HTMLElement>(CAN) : null; return e && box.contains(e) ? e : null; };
    // What scrolls inside the box takes the selection along.
    box.addEventListener('scroll', () => place(true), { capture: true, passive: true });
    const down = (on: boolean) => { if (!at || at.getAttribute('aria-disabled') === 'true') on = false; at?.classList.toggle('down', on); sel.classList.toggle('down', on); };
    // Safari does not focus a button that is tapped, so that is done here.
    box.addEventListener('pointerdown', e => { const b = of(e.target); if (!b) return; to(b); if (b !== document.activeElement && !b.closest('.faces')) b.focus({ preventScroll: true }); if (!b.closest('.faces')) down(true); });
    for (const k of ['pointerup', 'pointercancel', 'pointerleave'] as const) box.addEventListener(k, e => { down(false); if (!keep && k === 'pointerup' && (e as PointerEvent).pointerType !== 'mouse') to(null); });
    // Only a mouse that moves selects. One that rests must not take the selection when the page changes under it.
    let mouse = '';
    box.addEventListener('pointermove', e => { const spot = `${e.clientX} ${e.clientY}`; if (e.pointerType !== 'mouse' || spot === mouse) return; mouse = spot; if (e.buttons) return; const b = of(e.target); if (b ? b !== at : !keep) to(b); });
    box.addEventListener('focusin', e => { const b = of(e.target); if (b && (keep || b.matches(':focus-visible'))) to(b); });
    if (!keep) for (const k of ['focusout', 'pointerleave'] as const) box.addEventListener(k, () => to(null));
    // What cannot be done now says so with a shake.
    box.addEventListener('click', e => { const b = of(e.target); if (b?.getAttribute('aria-disabled') !== 'true') return; e.preventDefault(); e.stopImmediatePropagation(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }, true);
    const step = (x: number, y: number) => {
      const all = [...box.querySelectorAll<HTMLElement>(CAN)].filter(seen); if (!at || !all.includes(at)) { (all.find(e => e.hasAttribute('aria-current')) ?? all[0])?.focus({ preventScroll: true }); return all.length > 0; }
      const middle = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = at.getBoundingClientRect(), [u, v] = middle(at);
      let best: { e: HTMLElement; d: number } | null = null;
      for (const e of all) {
        if (e === at) continue; const r = e.getBoundingClientRect(), [p, q] = middle(e), along = (p - u) * x + (q - v) * y;
        // To the side only within the same line; up and down to whatever lies closest, the chosen one of a row of faces first.
        if (along < 6 || (x && (r.bottom <= a.top + 4 || r.top >= a.bottom - 4)) || (y && Math.abs(q - v) < 16)) continue;
        const aside = x ? Math.abs(q - v) * 2 : Math.max(0, r.left - u, u - r.right) * .5, d = along + aside + (y && e.closest('.faces,.one') && !e.matches('[aria-pressed=true]') ? 400 : 0);
        if (!best || d < best.d) best = { e, d };
      }
      if (!best) return false;
      best.e.focus({ preventScroll: true }); to(best.e); best.e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); return true;
    };
    const press = () => { const b = at; if (!b) return; down(true); setTimeout(() => { down(false); b.click(); }, 110); };
    return { to, step, press, get at() { return at; } };
  };

  /** A row of buttons of which exactly one is chosen (`aria-pressed`): the light glides to it by itself. */
  const one = (box: HTMLElement) => {
    box.classList.add('one', 'glide'); const sel = document.createElement('div'); sel.className = 'sel gone quick'; box.append(sel);
    const place = () => {
      const on = [...box.querySelectorAll<HTMLElement>('[aria-pressed=true]')], e = on.length === 1 && seen(on[0]) ? on[0] : null, hidden = sel.classList.contains('gone');
      sel.classList.toggle('gone', !e); if (!e) return;
      const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); sel.classList.toggle('quick', hidden);
      Object.assign(sel.style, { transform: `translate(${a.left - b.left + box.scrollLeft}px,${a.top - b.top + box.scrollTop}px)`, width: `${a.width}px`, height: `${a.height}px` });
    };
    new MutationObserver(place).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
    new ResizeObserver(place).observe(box); document.fonts?.ready.then(place); place();
  };

  /** Presses on a controller since the last call: `left`, `right`, `up`, `down`, `do`, `back`, `menu`. */
  const pad = (() => {
    let before = new Set<string>();
    return (sticks = true) => {
      let g: Gamepad | null | undefined; try { g = [...navigator.getGamepads()].find(p => p?.connected && p.mapping === 'standard'); } catch { /* Not allowed here. */ }
      const now = new Set<string>(); if (!g) { before = now; return now; }
      const b = (i: number) => (g.buttons[i]?.value || 0) > .5, x = sticks ? g.axes[0] || 0 : 0, y = sticks ? g.axes[1] || 0 : 0, was = before;
      if (b(0)) now.add('do'); if (b(1)) now.add('back'); if (b(9)) now.add('menu'); if (b(2)) now.add('swish');
      if (b(14) || x < -.6) now.add('left'); if (b(15) || x > .6) now.add('right'); if (b(12) || y < -.6) now.add('up'); if (b(13) || y > .6) now.add('down');
      before = now; return new Set([...now].filter(k => !was.has(k)));
    };
  })();
  /** Moves a selection by a direction's name, as `pad` and the arrow keys have it. */
  const WAYS: Record<string, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /** Where a key moves the selection. Up and down also leave a field, and Enter goes on from one that has a single line. */
  const way = (e: KeyboardEvent): [number, number] | null => {
    const w = WAYS[e.key], t = e.target as HTMLElement; if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return null;
    if (t.matches?.('input')) return e.key === 'Enter' ? [0, 1] : w && w[1] ? w : null;
    if (w && t instanceof HTMLTextAreaElement) return w[1] && t.selectionStart === t.selectionEnd && t.selectionStart === (w[1] < 0 ? 0 : t.value.length) ? w : null;
    return w ?? null;
  };
  // On every page of an asset Escape goes back. The game has its menu there.
  addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog') && !(e.target as HTMLElement).matches?.('input:not([type=range]),textarea')) document.querySelector<HTMLElement>('a.back')?.click(); });
  // Back returns to the very place somebody came from, if that is the page it leads to or, from a page that shows one thing, any entry.
  addEventListener('click', e => {
    const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a.back') : null; if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || history.length < 2 || !document.referrer) return;
    const from = new URL(document.referrer), entry = !document.body.classList.contains('list') && /\/assets\/(creatures|biomes)\/[^/]+\/([^/]+\/)?$/.test(from.pathname);
    if (from.origin === location.origin && from.pathname !== location.pathname && (from.pathname === new URL(a.href).pathname || entry)) { e.preventDefault(); history.back(); }
  });

  /** A whole page of buttons and links: the arrow keys and a controller move the selection, B goes back. */
  const page = (box: HTMLElement) => {
    const g = glide(box);
    addEventListener('keydown', e => { const w = way(e); if (!w) return; e.preventDefault(); g.step(...w); });
    const see = () => { for (const k of pad()) if (WAYS[k]) g.step(...WAYS[k]); else if (k === 'do') g.press(); else if (k === 'back') box.querySelector<HTMLElement>('.back')?.click(); requestAnimationFrame(see); };
    addEventListener('gamepadconnected', see, { once: true }); return g;
  };
  /** A button. `html` is the page's own, never anything from outside. */
  const button = (cls: string, html: string, act?: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; if (act) b.addEventListener('click', act); return b; };
  return { theme, blood, typeName, typeBlood, wear, reads, glide, one, page, pad, WAYS, way, button };
})();
