// The night every asset page lies in, as the game's menu does: black, with veins in the colour of the blood, and the name of the
// game small at the top left. It also holds the one graphics context for all drops of a page, see site/live.ts. The dark and the
// drops are those of engine/drops, the name is play/letters.ts; build.sh puts both in front of this file, and drops.wasm beside it.
const Night = (() => {
  const beside = new URL((document.currentScript as HTMLScriptElement).src), still = matchMedia('(prefers-reduced-motion: reduce)');
  const glass = document.createElement('canvas'), dark = document.createElement('canvas'), to = dark.getContext('2d')!, root = document.documentElement;
  const told: ((drops: ReturnType<typeof Drops>) => void)[] = []; let drops: ReturnType<typeof Drops> | undefined;
  // The page's blood: what `--blood` says until somebody is worn.
  const [r, g, b] = getComputedStyle(root).getPropertyValue('--blood').trim().split(/\s+/).map(v => +v / 255); let blood: Blood = { clears: [r, g, b], body: [r * .42, g * .42, b * .42], metal: 0 };
  dark.className = 'dark'; dark.setAttribute('aria-hidden', 'true'); document.body.prepend(dark);

  /** The name, in the blood of the page. */
  const name = () => {
    for (const c of document.querySelectorAll<HTMLCanvasElement>('canvas.title')) {
      const w = Math.round(c.clientWidth * 2), k = w / LETTERS.wide, h = Math.round(LETTERS.high * k), pad = Math.round(w * .06), t = c.getContext('2d')!; if (!w) continue;
      c.width = w + 2 * pad; c.height = h + 2 * pad; t.setTransform(k, 0, 0, k, pad, pad);
      const rgb = (v: Rgb, more = 0) => `rgb(${v.map(x => Math.round(Math.min(1, x + more) * 255)).join(' ')})`, fill = t.createLinearGradient(0, 0, LETTERS.wide * .25, LETTERS.high);
      fill.addColorStop(0, rgb(blood.clears, .28)); fill.addColorStop(.45, rgb(blood.clears)); fill.addColorStop(1, rgb(blood.body));
      for (const part of [LETTERS.claws, LETTERS.blood]) {
        const p = new Path2D(part.path); t.shadowColor = rgb(blood.clears); t.shadowBlur = pad * .9; t.fillStyle = fill; t.fill(p);
        t.shadowBlur = 0; t.lineWidth = 1.2 / k; t.strokeStyle = 'rgb(255 255 255 / .35)'; t.stroke(p);
      }
    }
  };
  /** The dark, at half the size: its veins are soft and slow. */
  const paint = (now: number) => {
    if (!drops) return; const gl = glass.getContext('webgl2')!, w = Math.ceil(innerWidth / 2), h = Math.ceil(innerHeight / 2); if (gl.isContextLost() || !w || !h) return;
    if (glass.width < w || glass.height < h) { glass.width = Math.max(glass.width, w); glass.height = Math.max(glass.height, h); }
    if (dark.width !== w || dark.height !== h) { dark.width = w; dark.height = h; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); drops.dark(w, h, still.matches ? 0 : now / 1000, blood, 0, 0, 1);
    to.clearRect(0, 0, w, h); to.drawImage(glass, 0, glass.height - h, w, h, 0, 0, w, h); dark.classList.add('here');
  };
  let last = 0;
  const frame = (now: number) => { if (now - last > 90) { last = now; paint(now); } if (!still.matches) requestAnimationFrame(frame); };
  const anew = () => { last = 0; requestAnimationFrame(frame); };

  const ready = (async () => {
    const gl = glass.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) throw Error('WebGL 2 is needed, which this browser does not offer');
    const x = (await WebAssembly.instantiate(await fetch(new URL(`drops.wasm${beside.search}`, beside)).then(r => { if (!r.ok) throw Error(`${r.status}`); return r.arrayBuffer(); }), {})).instance.exports as unknown as DropsModule; x.__wasm_call_ctors?.();
    const begin = () => { drops = Drops(gl, x); for (const f of told) f(drops); anew(); };
    // A phone may take the graphics away while the page is in the background.
    glass.addEventListener('webglcontextlost', e => { e.preventDefault(); drops = undefined; }); glass.addEventListener('webglcontextrestored', begin); begin();
  })();
  ready.catch(e => console.error('the dark and the drops could not be drawn', e));
  addEventListener('resize', () => { if (still.matches) anew(); }); still.addEventListener('change', anew);
  addEventListener('DOMContentLoaded', name); addEventListener('resize', name);

  return {
    /** The canvas the drops are drawn into, from its lower left corner, and they themselves while the graphics are there. */
    glass, get drops() { return drops; },
    /** Fails when there can be no drops on this device. */
    ready,
    /** Calls `f` with the drops, now and whenever the graphics have come back. */
    on(f: (drops: ReturnType<typeof Drops>) => void) { told.push(f); if (drops) f(drops); },
    /** The whole page takes on this blood: the dark, the name and what glows. */
    wear(of: Blood) { blood = of; root.style.setProperty('--blood', of.clears.map(v => Math.round(v * 255)).join(' ')); name(); if (still.matches) anew(); },
  };
})();
