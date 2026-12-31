// The page of the types. All of them stand in a circle; the one that is picked comes to the middle, what it beats goes to its
// right, or below it on a tall screen, and what beats it to the other side. Light flows from the stronger one to the weaker one.
// What there is comes from site/facts/types.blood. The address keeps the pick: ?type=storm.

type Force = { number: number; name: string; beats: number[]; light: number[] };
declare const TYPES: { all: Force[]; strong: number; weak: number };
declare const LIGHT: [string, string];

(() => {
  const canvas = document.getElementById('graph') as HTMLCanvasElement, box = document.getElementById('all')!, gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const { all, strong, weak } = TYPES, still = matchMedia('(prefers-reduced-motion: reduce)'), key = (k: Force) => k.name.toLowerCase();
  let picked = all.find(k => key(k) === new URLSearchParams(location.search).get('type'));

  // Where each one is on its way to: its middle and half its width in pixels, and how brightly it shines.
  type Spot = { x: number; y: number; r: number; shine: number };
  const spots = new Map<Force, Spot>(), beats = (a: Force, b: Force) => a.beats.includes(b.number);
  let room = 76;
  const goal = (k: Force): Spot => {
    const w = innerWidth, h = innerHeight, top = room + (picked && h > w ? 24 : 0), x = w / 2, y = top + (h - top) / 2 - 12, tall = h > w, long = tall ? h - top : w, short = tall ? w : h - top, size = Math.min(short * .15, long * .1, 96);
    if (!picked) {
      const a = (all.indexOf(k) / all.length - .25) * 2 * Math.PI, r = size * .78, far = short / 2 - r * 1.75;
      return { x: x + Math.cos(a) * far * (tall ? 1 : 1.35), y: y + Math.sin(a) * (tall ? Math.min(far * 1.9, long / 2 - r - 50) : far), r, shine: 1 };
    }
    if (k === picked) return { x, y, r: size * 1.4, shine: 1 };
    const side = beats(picked, k) ? 1 : beats(k, picked) ? -1 : 0, same = all.filter(o => o !== picked && (beats(picked!, o) ? 1 : beats(o, picked!) ? -1 : 0) === side), at = same.indexOf(k) - (same.length - 1) / 2;
    // Those it is even with stay small and dim in the corners between.
    const along = side ? side * Math.min(long * .34, 390, tall ? long / 2 - size - 48 : 390) : (at || .001) < 0 ? -long * .16 : long * .16, across = side ? at * Math.min(short * .46, 280) : -short * .38;
    return { x: x + (tall ? across : along), y: y + (tall ? along : across), r: side ? size : size * .55, shine: side ? 1 : .35 };
  };

  const buttons = all.map(k => {
    const b = Look.button('', '<b><span></span><i></i></b>', () => pick(k === picked ? undefined : k)); b.querySelector('span')!.textContent = k.name; box.append(b); return b;
  });
  const label = () => all.forEach((k, i) => {
    const b = buttons[i], wins = !!picked && beats(picked, k), loses = !!picked && beats(k, picked), text = wins ? `takes ${strong}×` : loses ? `deals ${strong}×` : '';
    b.setAttribute('aria-pressed', String(k === picked)); b.classList.toggle('above', loses); b.classList.toggle('strong', wins); b.classList.toggle('weak', loses); b.querySelector('i')!.textContent = text;
    b.setAttribute('aria-label', wins ? `${k.name}: ${picked!.name} hits it ${strong}×` : loses ? `${k.name}: it hits ${picked!.name} ${strong}×, and is hit ${weak}×` : k.name);
  });
  const pick = (k: Force | undefined) => { picked = k; label(); turn(); history.replaceState(null, '', location.pathname + (k ? `?type=${key(k)}` : '')); };

  let draw: (time: number) => void = () => {};
  /** Also after the graphics card has forgotten everything, as it may on a phone. */
  const begin = () => {
    if (!gl) return;
    const p = gl.createProgram()!;
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => { const s = gl.createShader(t)!; gl.shaderSource(s, LIGHT[i]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s); });
    gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = (n: string) => gl.getUniformLocation(p, n), at = Object.fromEntries(['kind', 'size', 'time', 'spot', 'ends', 'tint', 'other', 'shine', 'bow', 'number'].map(n => [n, u(n)]));
    draw = time => {
      const w = innerWidth, h = innerHeight, sharp = Math.min(2, devicePixelRatio); if (canvas.width !== Math.round(w * sharp) || canvas.height !== Math.round(h * sharp)) { canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(at.size, w, h); gl.uniform1f(at.time, time);
      for (const a of all) for (const b of all) {
        if (!beats(a, b)) continue; const s = spots.get(a)!, t = spots.get(b)!, far = Math.hypot(t.x - s.x, t.y - s.y) || 1, x = (t.x - s.x) / far, y = (t.y - s.y) / far, near = !picked || a === picked || b === picked;
        gl.uniform4f(at.ends, s.x + x * s.r * 1.12, s.y + y * s.r * 1.12, t.x - x * t.r * 1.12, t.y - y * t.r * 1.12); gl.uniform1f(at.bow, picked && near ? .12 : -.22);
        gl.uniform3f(at.tint, a.light[0], a.light[1], a.light[2]); gl.uniform3f(at.other, b.light[0], b.light[1], b.light[2]); gl.uniform1f(at.shine, near ? 1 : .10);
        const thick = Math.min(s.r, t.r) * .42; gl.uniform4f(at.spot, 0, 0, thick, Math.max(1.1, thick * .055)); gl.uniform1i(at.kind, 1); gl.drawArrays(gl.TRIANGLES, 0, 240); gl.uniform1i(at.kind, 2); gl.drawArrays(gl.TRIANGLES, 0, 240);
      }
      gl.uniform1i(at.kind, 0);
      for (const k of all) { const s = spots.get(k)!; gl.uniform4f(at.spot, s.x, s.y, s.r, 0); gl.uniform1f(at.shine, s.shine); gl.uniform1f(at.number, k.number); gl.uniform3f(at.tint, k.light[0], k.light[1], k.light[2]); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    };
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); draw = () => {}; });
  canvas.addEventListener('webglcontextrestored', () => { begin(); wake(); });
  let last = 0, asked = 0;
  const frame = (now: number) => {
    asked = 0; const dt = Math.min(.05, (now - last) / 1000); last = now;
    all.forEach((k, i) => {
      const to = goal(k), s = spots.get(k) ?? { ...to }; spots.set(k, s); const go = still.matches ? 1 : 1 - Math.exp(-7 * dt); for (const n of ['x', 'y', 'r', 'shine'] as const) s[n] += (to[n] - s[n]) * go;
      buttons[i].style.setProperty('--wide', `${(s.r * 2).toFixed(1)}px`); buttons[i].style.transform = `translate(${(s.x - s.r).toFixed(1)}px,${(s.y - s.r).toFixed(1)}px)`; buttons[i].style.opacity = String(Math.max(.75, s.shine));
    });
    draw(still.matches ? 3 : now / 1000); if (!still.matches) wake();
  };
  const wake = () => { if (!asked) asked = requestAnimationFrame(frame); };
  // Below each other they have their names above, beside and below them, out of the way of the light.
  const turn = () => { room = (document.querySelector('nav')?.getBoundingClientRect().bottom ?? 64) + 12; box.classList.toggle('tall', !!picked && innerHeight > innerWidth); wake(); };
  addEventListener('resize', turn); still.addEventListener('change', wake); begin(); label(); turn();

  // The arrow keys and a controller go from one to the next by where they are; a button of the page's own selection would hide the balls.
  const items = () => [...buttons, ...document.querySelectorAll<HTMLElement>('.tabs a, .back')];
  const step = (x: number, y: number) => {
    const mid = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, from = items().find(e => e === document.activeElement); if (!from) return buttons[picked ? all.indexOf(picked) : 0].focus();
    const [a, b] = mid(from); let best: HTMLElement | null = null, least = Infinity;
    const balls = x && buttons.includes(from as HTMLButtonElement);
    for (const e of balls ? buttons : items()) { const [c, d] = mid(e), along = (c - a) * x + (d - b) * y, off = Math.abs((c - a) * y + (d - b) * x); if (e !== from && along > 8 && along + off * 2 < least) { least = along + off * 2; best = e; } }
    best?.focus();
  };
  addEventListener('keydown', e => { const w = Look.WAYS[e.key]; if (!w || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); step(...w); });
  const pad = () => { for (const k of Look.pad()) if (Look.WAYS[k]) step(...Look.WAYS[k]); else if (k === 'do') (document.activeElement as HTMLElement | null)?.click(); else if (k === 'back') document.querySelector<HTMLElement>('.back')!.click(); requestAnimationFrame(pad); };
  addEventListener('gamepadconnected', pad, { once: true });
})();
