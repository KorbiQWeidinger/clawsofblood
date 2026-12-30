// Draws what the index shows live, never from a picture: every <canvas class="live" data-show="creature:hoozap">. The word before
// the first colon names who draws it. Each kind of thing brings one painter with one graphics context for all of its tiles, because a
// phone allows a page only a few contexts. Only what is on the screen is drawn. Painters: creatures/live.ts, biomes/voltwood/parts/tiles.ts.

interface TilePainter {
  /** How many small ones it draws in one frame. When there are more on the screen, they take turns. */
  atOnce: number;
  /** Called when the first of its canvases comes near the screen, with everything the page wants from it. */
  begin(wanted: { key: string; whole: boolean }[]): Promise<void>;
  /** Draws one into the lower left corner of the canvas it returns. Nothing comes back while it is not ready. */
  draw(key: string, w: number, h: number, whole: boolean, time: number): HTMLCanvasElement | undefined;
}
const PAINTERS: Record<string, TilePainter> = {};

// The painters stand in scripts of their own behind this one.
addEventListener('DOMContentLoaded', () => {
  type Shown = { canvas: HTMLCanvasElement; to: CanvasRenderingContext2D; kind: string; key: string; whole: boolean; seen: boolean; stale: boolean };
  const still = matchMedia('(prefers-reduced-motion: reduce)'), ready = new Map<string, boolean>();
  const all = [...document.querySelectorAll<HTMLCanvasElement>('canvas.live')].map((canvas): Shown => {
    const [kind, ...rest] = canvas.dataset.show!.split(':');
    return { canvas, to: canvas.getContext('2d')!, kind, key: rest.join(':'), whole: canvas.classList.contains('whole'), seen: false, stale: true };
  });

  const begin = (kind: string) => {
    if (ready.has(kind)) return;
    ready.set(kind, false);
    PAINTERS[kind].begin(all.filter(s => s.kind === kind)).then(() => { ready.set(kind, true); wake(); }, e => console.error(`${kind} could not be drawn`, e));
  };
  const draw = (s: Shown, time: number) => {
    // Small ones are always drawn at twice their size, or feathers and leaves would have ragged edges.
    const sharp = s.whole ? Math.min(2, devicePixelRatio) : 2, w = Math.round(s.canvas.clientWidth * sharp), h = Math.round(s.canvas.clientHeight * sharp); if (!w || !h) return;
    const from = PAINTERS[s.kind].draw(s.key, w, h, s.whole, time); if (!from) return;
    if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
    s.to.clearRect(0, 0, w, h); s.to.drawImage(from, 0, from.height - h, w, h, 0, 0, w, h); s.canvas.classList.add('here'); s.stale = false;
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
