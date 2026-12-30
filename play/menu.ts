// The menu: how to play on each device, the combos, and a few choices. While it is open Hoozap waits. It can be used with
// a finger, a mouse, the keyboard and a controller. Its look is plain on purpose and lives in page.html alone.

const Menu = (controls: ReturnType<typeof Controls>, act: { again(): void }) => {
  const $ = (id: string) => document.getElementById(id)!, menu = $('menu') as HTMLDialogElement, button = $('open') as HTMLButtonElement;
  const tabs = [...menu.querySelectorAll<HTMLButtonElement>('[data-device]')], invert = $('invert') as HTMLInputElement, fps = $('fps') as HTMLInputElement;
  let shown: Device = controls.device;
  const row = (m: Move) => { const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td'); th.scope = 'row'; th.textContent = m.name; td.textContent = m[shown]; tr.append(th, td); return tr; };
  const show = (device: Device) => {
    shown = device; for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.device === device));
    $('moves').replaceChildren(...MOVES.filter(m => m[shown]).map(row)); $('combos').replaceChildren(...COMBOS.map(row)); $('no-combos').hidden = COMBOS.length > 0;
  };
  for (const t of tabs) t.addEventListener('click', () => show(t.dataset.device as Device));
  invert.addEventListener('change', () => controls.invert(invert.checked));

  // The readout of speed and size is off until somebody wants it. The device remembers the choice.
  try { fps.checked = localStorage.getItem('wildbeat.fps') === '1'; } catch {}
  const readout = () => { $('stats').hidden = !fps.checked; }; readout();
  fps.addEventListener('change', () => { readout(); try { localStorage.setItem('wildbeat.fps', fps.checked ? '1' : ''); } catch {} });

  let closed = 0;
  const open = () => { if (menu.open) return; controls.held = true; controls.release(); document.exitPointerLock?.(); invert.checked = controls.inverted; show(controls.device); menu.showModal(); $('go').focus({ preventScroll: true }); menu.scrollTop = 0; };
  menu.addEventListener('close', () => { controls.held = false; controls.release(); closed = performance.now(); button.blur(); });
  button.addEventListener('click', open); $('go').addEventListener('click', () => menu.close()); $('again').addEventListener('click', () => { act.again(); menu.close(); });
  menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.open && performance.now() - closed > 200) { e.preventDefault(); open(); } });
  // The browser keeps Esc for itself while the mouse is caught, and lets go of the mouse instead.
  let caught = false;
  document.addEventListener('pointerlockchange', () => { if (caught && !document.pointerLockElement && document.hasFocus()) open(); caught = !!document.pointerLockElement; });

  // With a controller: Options opens and closes, the stick or the cross moves on, A chooses, B closes.
  let before = new Set<string>();
  const step = () => {
    const g = controls.pad(); if (!g) return;
    const down = new Set<string>(), b = (i: number) => (g.buttons[i]?.value || 0) > .5, y = g.axes[1] || 0, x = g.axes[0] || 0;
    if (b(9)) down.add('menu'); if (b(0)) down.add('do'); if (b(1)) down.add('back');
    if (b(12) || b(14) || y < -.6 || x < -.6) down.add('up'); if (b(13) || b(15) || y > .6 || x > .6) down.add('down');
    const now = (k: string) => down.has(k) && !before.has(k);
    if (now('menu')) { if (menu.open) menu.close(); else { controls.device = 'pad'; open(); } }
    else if (menu.open) {
      const all = [...menu.querySelectorAll<HTMLElement>('button,input,a')], at = all.indexOf(document.activeElement as HTMLElement);
      if (now('back')) menu.close();
      else if (now('do')) all[at]?.click();
      else if (now('up') || now('down')) { const to = all[(at + (now('up') ? -1 : 1) + all.length) % all.length]; to.focus(); to.scrollIntoView({ block: 'nearest' }); }
    }
    before = down;
  };
  return { step, open, get isOpen() { return menu.open; } };
};
