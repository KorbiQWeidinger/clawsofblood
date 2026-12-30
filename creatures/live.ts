// Draws creatures live on the pages made by site/list.awk: in every <canvas class="live" data-creature="hoozap">, from their own
// module and their own shaders, never from a picture. One graphics context draws all of them and hands each its part, because
// a phone allows a page only a few contexts. Only what is on the screen is drawn.
//
// The page loads creatures/evolutions/form.ts first. The modules lie beside this script.

(() => {
  type Shown = { canvas: HTMLCanvasElement; to: CanvasRenderingContext2D; name: string; whole: boolean; seen: boolean };
  /** How many small ones are drawn in one frame. When there are more, they take turns. */
  const AT_ONCE = 6;
  const source = new URL((document.currentScript as HTMLScriptElement).src), still = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return console.error('These creatures need WebGL 2, which this browser does not offer.');

  const all: Shown[] = [...document.querySelectorAll<HTMLCanvasElement>('canvas.live')].map(c => ({ canvas: c, to: c.getContext('2d')!, name: c.dataset.creature!, whole: c.classList.contains('whole'), seen: false }));
  const eye = new IntersectionObserver(es => { for (const e of es) all.find(s => s.canvas === e.target)!.seen = e.isIntersecting; wake(); }, { rootMargin: '80px' });

  const forms = new Map<string, Form>(), stance = standing(1), chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };

  const draw = (s: Shown, time: number) => {
    const form = forms.get(s.name); if (!form) return;
    // Small ones are always drawn at twice their size, or their many feathers would have ragged edges.
    const sharp = s.whole ? Math.min(2, devicePixelRatio) : 2, w = Math.round(s.canvas.clientWidth * sharp), h = Math.round(s.canvas.clientHeight * sharp); if (!w || !h) return;
    if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
    // As close as he fits with his wings open.
    const detail = s.whole ? 0 : 1, [wide, low, high] = form.grow(0, detail).box, t = time + s.name.length * 1.7, aspect = w / h, tan = TAN * Math.max(1, 1.5 / aspect);
    const far = 1.12 * Math.max(wide / (tan * aspect), (high - low) / 2 / tan), l = lensAt(Math.sin(t * .45) * .45, .04, far, [0, SOLES[s.name] + (low + high) / 2, 0], w, h);
    stance[Stance.blink] = blink(t);
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, stance, 0, t, false, { detail }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // The shine is added over him, but not into what is see-through.
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); form.draw(l, stance, 0, t, true, { detail });
    s.to.clearRect(0, 0, w, h); s.to.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h); s.canvas.classList.add('here');
  };

  let asked = 0, turn = 0;
  const wake = () => { if (!asked) asked = requestAnimationFrame(frame); };
  const frame = (now: number) => {
    asked = 0; if (gl.isContextLost()) return;
    const time = still.matches ? 0 : now / 1000, seen = all.filter(s => s.seen), small = seen.filter(s => !s.whole), turns = Math.ceil(small.length / AT_ONCE); turn++;
    for (const s of seen) if (s.whole || still.matches || (small.indexOf(s) + turn) % turns === 0) draw(s, time);
    // Who asks a device for less motion gets one picture, and a new one when something changes.
    if (seen.length && !still.matches) wake();
  };
  addEventListener('resize', wake); still.addEventListener('change', wake);

  // One creature after the other, with a pause between them, so that the page can be used meanwhile.
  const begin = async () => {
    for (const name of new Set(all.map(s => s.name))) try {
      FORMS[name] ??= await fetch(new URL(`${name}.wasm${source.search}`, source)).then(r => { if (!r.ok) throw Error(`${r.status}`); return r.arrayBuffer(); });
      const form = await Form(gl, name);
      for (const whole of new Set(all.filter(s => s.name === name).map(s => s.whole))) { await new Promise(r => setTimeout(r)); form.grow(0, whole ? 0 : 1); }
      forms.set(name, form); wake();
    } catch (e) { console.error(`${name} could not be drawn`, e); }
  };
  // A phone may take the graphics away while the page is in the background.
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { forms.clear(); void begin(); });
  for (const s of all) eye.observe(s.canvas);
  void begin();
})();
