/** Both renders read this one camera, move and clock switch. Split is a fraction of the canvas width. */
interface ShowcaseState {
  mode: 'side' | 'wipe' | 'current' | 'experimental';
  split: number;
  move: 'stand' | 'run' | 'swim' | 'drop-shot' | 'wave-dash';
  paused: boolean;
  seed: number;
  detail: 0 | 1 | 2;
  display: 'material' | 'wireframe' | 'skeleton';
  yaw: number; pitch: number; far: number; focus: Vec3;
}

interface ShowcaseStats {
  triangles: number;
  submitted: number;
  bytes: number;
  calls: number;
  gpu: number | null;
}

const showcaseUI = (() => {
  const by = (id: string) => document.getElementById(id)!;
  const canvas = by('view'), main = canvas.parentElement!, divider = by('divider'), note = by('note');
  const portrait = matchMedia('(orientation: portrait)');
  const cameras = {
    full: { yaw: .68, pitch: .12, far: 3.88, focus: [0, .54, 0] as Vec3 },
    face: { yaw: .45, pitch: .08, far: 1.65, focus: [0, .77, .24] as Vec3 },
    game: { yaw: 2.7, pitch: .12, far: 8, focus: [0, .49, 0] as Vec3 },
  };
  const state: ShowcaseState = {
    mode: portrait.matches ? 'wipe' : 'side', split: .5, seed: 0, move: 'stand',
    paused: matchMedia('(prefers-reduced-motion: reduce)').matches, detail: 0, display: 'material', ...cameras.full,
  };
  const stacked = () => state.mode === 'side' && portrait.matches;
  const buttons = (id: string) => [...by(id).querySelectorAll('button')];
  const modes = buttons('mode'), angles = buttons('camera');
  const select = (list: HTMLButtonElement[], value: string) => {
    for (const b of list) b.setAttribute('aria-pressed', String(b.value === value));
  };
  const mode = (value: ShowcaseState['mode']) => {
    main.dataset.mode = state.mode = value;
    divider.hidden = value !== 'wipe';
    by('current').hidden = value === 'experimental';
    by('experimental').hidden = value === 'current';
    select(modes, value);
  };
  for (const b of modes) b.onclick = () => mode(b.value as ShowcaseState['mode']);
  for (const b of angles) b.onclick = () => {
    Object.assign(state, cameras[b.value as keyof typeof cameras]);
    select(angles, b.value);
  };
  mode(state.mode);
  Look.one(by('mode'));
  Look.one(by('camera'));
  const pause = (paused: boolean) => {
    state.paused = paused;
    by('pause').setAttribute('aria-label', paused ? 'Play' : 'Pause');
    by('icon').setAttribute('d', paused ? 'M7 5v14l11-7z' : 'M8 5v14M16 5v14');
  };
  by('pause').onclick = () => pause(!state.paused);
  pause(state.paused);
  const field = (id: string, change: (value: string) => void) => {
    const input = by(id) as HTMLSelectElement;
    input.onchange = () => change(input.value);
  };
  field('move', v => { state.move = v as ShowcaseState['move']; });
  field('detail', v => { state.detail = Number(v) as ShowcaseState['detail']; });
  field('display', v => { state.display = v as ShowcaseState['display']; });
  field('seed', v => { state.seed = Number(v); });

  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  const split = (v: number) => {
    state.split = clamp(v, 0, 1);
    divider.style.left = state.split * 100 + '%';
    divider.setAttribute('aria-valuenow', String(Math.round(state.split * 100)));
  };
  divider.onpointerdown = e => divider.setPointerCapture(e.pointerId);
  divider.onpointermove = e => {
    if (!divider.hasPointerCapture(e.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    split((e.clientX - rect.left) / rect.width);
  };
  divider.onkeydown = e => {
    const step = Look.way(e);
    if (step) split(state.split + .02 * (step[0] - step[1]));
    else if (e.key === 'Home') split(0);
    else if (e.key === 'End') split(1);
    else return;
    e.preventDefault();
  };

  const free = () => {
    if (angles.some(b => b.getAttribute('aria-pressed') === 'true')) select(angles, '');
  };
  const turn = (x: number, y: number) => {
    free();
    state.yaw -= x;
    state.pitch = clamp(state.pitch + y, -1.5, 1.5);
  };
  const zoom = (by: number) => { free(); state.far = clamp(state.far * by, .85, 15); };
  const held = new Map<number, [number, number]>();
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    held.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = e => {
    const a = held.get(e.pointerId);
    if (!a) return;
    if (held.size === 1) turn((e.clientX - a[0]) * .0065, (e.clientY - a[1]) * .005);
    else {
      const [, o] = [...held].find(([id]) => id !== e.pointerId)!;
      zoom(Math.hypot(a[0] - o[0], a[1] - o[1]) / Math.max(20, Math.hypot(e.clientX - o[0], e.clientY - o[1])));
    }
    a[0] = e.clientX; a[1] = e.clientY;
  };
  canvas.onlostpointercapture = e => held.delete(e.pointerId);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY, -240, 240) * .0012));
  }, { passive: false });
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement) return;
    const step = Look.way(e);
    if (step) turn(-step[0] * .12, -step[1] * .10);
    else if (e.key === '+' || e.key === '=') zoom(.92);
    else if (e.key === '-') zoom(1.087);
    else if (e.key === ' ' && (e.target === canvas || e.target === document.body)) pause(!state.paused);
    else return;
    e.preventDefault();
  });

  // D-pad steps through controls, A cycles a list. Sticks orbit and wipe, triggers zoom.
  let active: HTMLElement | undefined, previous = 0;
  const pad = (time: number) => {
    const dt = Math.min(.05, (time - previous) / 1000);
    previous = time;
    for (const key of Look.pad(false)) {
      if (Look.WAYS[key]) {
        const items = [...document.querySelectorAll<HTMLElement>('a,button,select')];
        const [x, y] = Look.WAYS[key], i = active ? items.indexOf(active) : -1;
        active?.removeAttribute('data-pad');
        active = items[i < 0 ? 0 : (i + x + y + items.length) % items.length];
        active.setAttribute('data-pad', '');
        active.focus({ preventScroll: true });
      } else if (key === 'do' && active instanceof HTMLSelectElement) {
        active.selectedIndex = (active.selectedIndex + 1) % active.length;
        active.dispatchEvent(new Event('change'));
      } else if (key === 'do') active?.click();
      else if (key === 'back') document.querySelector<HTMLElement>('a.back')!.click();
    }
    const controller = [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard');
    if (!controller) { poll = false; active?.removeAttribute('data-pad'); return; }
    const axis = (i: number) => Math.abs(controller.axes[i]) > .14 ? controller.axes[i] : 0;
    const x = axis(0), y = axis(1), z = (controller.buttons[6]?.value || 0) - (controller.buttons[7]?.value || 0);
    if (x || y) turn(-x * dt * 2.4, -y * dt * 1.8);
    if (z) zoom(Math.exp(z * dt * 1.2));
    if (state.mode === 'wipe' && axis(2)) split(state.split + dt * axis(2));
    requestAnimationFrame(pad);
  };
  let poll = false;
  addEventListener('gamepadconnected', () => { if (!poll) { poll = true; requestAnimationFrame(pad); } });
  addEventListener('pointerdown', () => { active?.removeAttribute('data-pad'); active = undefined; });

  const number = new Intl.NumberFormat('en');
  const readout = (id: string) => {
    const dl = document.createElement('dl');
    by(id).append(dl);
    const fields = ['Triangles', 'Submitted', 'Mesh', 'Calls', 'GPU'].map(label => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label;
      if (label === 'Mesh') row.title = 'Vertex and index buffers. The experimental scale texture adds about 350 kB including mipmaps.';
      if (label === 'GPU') row.title = 'Creature rendering only. Excludes the scene and overlays. Requires timer support and Material mode without Wipe.';
      row.append(dt, dd); dl.append(row);
      return dd;
    });
    let last = -Infinity, previous = -1;
    return (stats: ShowcaseStats | null, now: number) => {
      if (!stats || (!state.paused && stats.triangles === previous && now - last < 180)) return;
      previous = stats.triangles;
      last = now;
      const values = [number.format(stats.triangles), number.format(stats.submitted), number.format(Math.round(stats.bytes / 1000)) + ' kB',
        String(stats.calls), stats.gpu === null ? '—' : stats.gpu.toFixed(2) + ' ms'];
      fields.forEach((f, i) => { if (f.textContent !== values[i]) f.textContent = values[i]; });
    };
  };
  const left = readout('current'), right = readout('experimental');
  return {
    state, stacked,
    metrics(current: ShowcaseStats | null, experimental: ShowcaseStats | null) {
      const t = performance.now();
      left(current, t); right(experimental, t);
    },
    ready() { note.hidden = true; },
    error(message: string) { note.textContent = message; note.hidden = false; },
  };
})();
