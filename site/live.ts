// Draws what the index shows live, never from a picture: every <canvas class="live" data-show="creature:hoozap">. The word before
// the first colon names who draws it. Each kind of thing brings one painter with one graphics context for all of its tiles, because a
// phone allows a page only a few contexts. Only what is on the screen is drawn. Painters: creatures/live.ts, biomes/voltwood/parts/tiles.ts.
// A canvas that is also `held` is a drop of blood with the thing inside: the same drop as in the game, `vessel` in engine/drops,
// in the blood its painter names, or that of the type whose number stands in `data-type`. The page loads engine/drops/drops.ts before this script, and drops.wasm lies beside it.

interface TilePainter {
  /** How many small ones it draws in one frame. When there are more on the screen, they take turns. */
  atOnce: number;
  /** Called when the first of its canvases comes near the screen, with everything the page wants from it. */
  begin(wanted: { key: string; whole: boolean }[]): Promise<void>;
  /** Draws one into the lower left corner of the canvas it returns. Nothing comes back while it is not ready. */
  draw(key: string, w: number, h: number, whole: boolean, time: number): HTMLCanvasElement | undefined;
  /** The blood of the drop that holds it, once that is known. */
  blood?(key: string): Blood | undefined;
}
const PAINTERS: Record<string, TilePainter> = {};

const LIVE = new URL((document.currentScript as HTMLScriptElement).src);

// The painters stand in scripts of their own behind this one.
addEventListener('DOMContentLoaded', () => {
  type Shown = { canvas: HTMLCanvasElement; to: CanvasRenderingContext2D; kind: string; key: string; whole: boolean; held: boolean; seen: boolean; stale: boolean; drop?: ReturnType<ReturnType<typeof Drops>['vessel']>; last: number };
  const still = matchMedia('(prefers-reduced-motion: reduce)'), ready = new Map<string, boolean>();
  const all = [...document.querySelectorAll<HTMLCanvasElement>('canvas.live')].map((canvas): Shown => {
    const [kind, ...rest] = canvas.dataset.show!.split(':');
    return { canvas, to: canvas.getContext('2d')!, kind, key: rest.join(':'), whole: canvas.classList.contains('whole'), held: canvas.classList.contains('held'), seen: false, stale: true, last: 0 };
  });

  const begin = (kind: string) => {
    if (ready.has(kind)) return;
    ready.set(kind, false);
    PAINTERS[kind].begin(all.filter(s => s.kind === kind)).then(() => { ready.set(kind, true); wake(); }, e => console.error(`${kind} could not be drawn`, e));
  };
  // ---- the drops: one graphics context for all of them, as with the painters

  /** How full a drop is that only holds something, and its blood while nobody has named one. */
  const LITTLE = .1, PLAIN: Blood = { clears: [.42, .44, .50], body: [.07, .07, .09], metal: 0 };
  const glass = document.createElement('canvas'); let drops: ReturnType<typeof Drops> | undefined;
  if (all.some(s => s.held)) (async () => {
    const gl = glass.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) throw Error('WebGL 2 is needed, which this browser does not offer');
    const x = (await WebAssembly.instantiate(await fetch(new URL(`drops.wasm${LIVE.search}`, LIVE)).then(r => { if (!r.ok) throw Error(`${r.status}`); return r.arrayBuffer(); }), {})).instance.exports as unknown as DropsModule; x.__wasm_call_ctors?.();
    const begin = () => { for (const s of all) { s.drop?.close(); s.drop = undefined; } drops = Drops(gl, x); wake(); };
    // A phone may take the graphics away while the page is in the background.
    glass.addEventListener('webglcontextlost', e => { e.preventDefault(); drops = undefined; }); glass.addEventListener('webglcontextrestored', begin); begin();
    // Without motion a drop is only drawn anew when something changes, such as which one is selected.
    const marks = new MutationObserver(es => { for (const e of es) for (const s of all) if (s.held && e.target.contains(s.canvas)) s.stale = true; wake(); });
    for (const s of all) { const a = s.held && s.canvas.closest('a'); if (a) marks.observe(a, { attributes: true, attributeFilter: ['class'] }); }
    // Without the drops everything is shown as it is.
  })().catch(e => { console.error('the drops could not be drawn', e); for (const s of all) s.held = false; renew(); });
  /** Draws the drop of `s` and returns where in it the thing is seen: left, top and the side of that square. */
  const hold = (s: Shown, w: number, h: number, time: number): [number, number, number] => {
    const gl = glass.getContext('webgl2')!, unit = Math.min(w / 3, h / 3.6), x = w / 2, y = h - 1.5 * unit, side = Math.round(1.7 * unit);
    if (glass.width < w || glass.height < h) { glass.width = Math.max(glass.width, w); glass.height = Math.max(glass.height, h); }
    s.drop ??= drops!.vessel(LITTLE); s.drop.step(Math.min(.1, time - s.last) || 1 / 60, LITTLE, 0); s.last = time;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    s.drop.draw({ w, h, time, x, y, unit, blood: PAINTERS[s.kind].blood?.(s.key) ?? (s.canvas.dataset.type ? Look.typeBlood(+s.canvas.dataset.type) : PLAIN), shown: 1, alarm: 0, worn: 0, chosen: +!!s.canvas.closest('a')?.classList.contains('on') });
    return [Math.round(x - side / 2), Math.round(y - side * .5), side];
  };

  const draw = (s: Shown, time: number) => {
    // Small ones are always drawn at twice their size, or feathers and leaves would have ragged edges.
    const sharp = s.whole ? Math.min(2, devicePixelRatio) : 2, w = Math.round(s.canvas.clientWidth * sharp), h = Math.round(s.canvas.clientHeight * sharp); if (!w || !h || s.held && (!drops || glass.getContext('webgl2')!.isContextLost())) return;
    // The drop is there before what it holds.
    const [left, top, side] = s.held ? hold(s, w, h, time) : [0, 0, 0], from = PAINTERS[s.kind].draw(s.key, side || w, side || h, s.whole, time); if (!from && !s.held) return;
    if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
    s.to.clearRect(0, 0, w, h); if (s.held) s.to.drawImage(glass, 0, glass.height - h, w, h, 0, 0, w, h);
    if (from) { if (s.held) s.to.drawImage(from, 0, from.height - side, side, side, left, top, side, side); else s.to.drawImage(from, 0, from.height - h, w, h, 0, 0, w, h); }
    s.canvas.classList.add('here'); s.stale = !from;
  };

  let asked = 0, turn = 0;
  const wake = () => { if (!asked) asked = requestAnimationFrame(frame); };
  const frame = (now: number) => {
    asked = 0; turn++;
    // Who asks a device for less motion gets one picture, and a new one when something changes.
    const seen = all.filter(s => s.seen && ready.get(s.kind) && (s.stale || !still.matches)), time = still.matches ? 0 : now / 1000;
    for (const kind of new Set(seen.map(s => s.kind))) {
      const mine = seen.filter(s => s.kind === kind), small = mine.filter(s => !s.whole), turns = Math.ceil(small.length / PAINTERS[kind].atOnce);
      for (const s of mine) if (s.whole || (small.indexOf(s) + turn) % turns === 0) draw(s, time);
    }
    if (seen.length) wake();
  };
  const renew = () => { for (const s of all) s.stale = true; wake(); };
  addEventListener('resize', renew); still.addEventListener('change', renew);
  const eye = new IntersectionObserver(es => { for (const e of es) { const s = all.find(s => s.canvas === e.target)!; s.seen = e.isIntersecting; if (s.seen) begin(s.kind); } wake(); }, { rootMargin: '80px' });
  for (const s of all) eye.observe(s.canvas);
});
