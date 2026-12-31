// Draws the creatures of the index, see site/live.ts: `creature:hoozap`, from their own modules and their own shaders.
// The page loads creatures/evolutions/form.ts first. The modules lie beside this script.
{
  const source = new URL((document.currentScript as HTMLScriptElement).src);
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  const forms = new Map<string, Form>(), stance = standing(1), chance = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const blink = (t: number) => { const n = Math.floor(t / 4.4), d = t - n * 4.4 - .4 - 3 * chance(n + 1), k = d < 0 || d > .3 ? 0 : d < .08 ? d / .08 : d < .13 ? 1 : 1 - (d - .13) / .17; return k * k * (3 - 2 * k); };

  // Only who comes near the screen is loaded, one after the other, with a pause between them, so that the page can be used meanwhile.
  const ready = new Map<string, boolean>(), bloods: Record<string, Blood> = {}; let queue = Promise.resolve();
  const make = async (name: string, detail: number) => {
    try {
      FORMS[moduleOf(name)] ??= await fetch(new URL(`${moduleOf(name)}.wasm${source.search}`, source)).then(r => { if (!r.ok) throw Error(`${r.status}`); return r.arrayBuffer(); });
      if (!forms.has(name)) forms.set(name, await Form(gl!, name));
      await new Promise(r => setTimeout(r)); forms.get(name)!.grow(0, detail); ready.set(`${name} ${detail}`, true);
    } catch (e) { console.error(`${name} could not be drawn`, e); }
  };

  PAINTERS.creature = {
    atOnce: 6,
    async begin() {
      if (!gl) throw Error('WebGL 2 is needed, which this browser does not offer');
      // A phone may take the graphics away while the page is in the background.
      canvas.addEventListener('webglcontextlost', e => e.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { forms.clear(); ready.clear(); });
    },
    draw(name, w, h, whole, time) {
      if (!gl || gl.isContextLost()) return;
      const detail = whole ? 0 : 1, key = `${name} ${detail}`;
      if (!ready.has(key)) { ready.set(key, false); queue = queue.then(() => make(name, detail)); }
      if (!ready.get(key)) return;
      const form = forms.get(name)!;
      if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      // As close as he fits with his wings open.
      const [wide, low, high] = form.grow(0, detail).box, t = time + name.length * 1.7, aspect = w / h, tan = TAN * Math.max(1, 1.5 / aspect);
      const far = 1.12 * Math.max(wide / (tan * aspect), (high - low) / 2 / tan), l = lensAt(Math.sin(t * .45) * .45, .04, far, [0, SOLES[name] + (low + high) / 2, 0], w, h);
      stance[Stance.blink] = blink(t);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); form.draw(l, stance, 0, t, false, { detail }); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      // The shine is added over him, but not into what is see-through.
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); form.draw(l, stance, 0, t, true, { detail });
      return canvas;
    },
    blood(name) { const form = forms.get(name); return form && (bloods[name] ??= Look.blood(form.kin(0))); },
  };
}
