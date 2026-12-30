// What the player asks for, from a controller, a touch screen, or keyboard and mouse. It draws nothing: on a touch screen
// the thumbs work wherever they land. What each move is called and how to do it stands in `MOVES`, which the menu shows.

/** Every move and how to do it. Attacks and their combos are in `COMBOS`. The menu lists both. */
type Move = { name: string; pad: string; touch: string; keys: string };
const MOVES: Move[] = [
  { name: 'Steer', pad: 'Left stick', touch: 'Left thumb, anywhere on the left half', keys: 'Arrow keys or WASD, or the mouse after a click' },
  { name: 'Beat the wings', pad: 'A or right trigger', touch: 'Hold the right thumb, tap for a single beat', keys: 'Space or left mouse button' },
  { name: 'Dive', pad: 'B or left trigger', touch: 'Pull the right thumb down and hold it', keys: 'Shift or right mouse button' },
  { name: 'Glide', pad: 'Let go', touch: 'Let go', keys: 'Let go' },
  { name: 'Look around', pad: 'Right stick', touch: 'Right thumb to the side', keys: 'Q and E' },
  { name: 'Menu', pad: 'Options', touch: 'The three lines at the top right', keys: 'Esc' },
];
const COMBOS: Move[] = [
  { name: 'Thunder Jump', pad: 'X, with the left stick for the way', touch: 'Flick the right thumb up, the left thumb gives the way', keys: 'F, with the steering keys for the way' },
];

type Device = 'pad' | 'touch' | 'keys';
type Asked = { turn: number; climb: number; flap: number; dive: number; lookX: number; lookY: number; /** The attack that was just asked for, 0 for none. 1 is the Thunder Jump. */ attack: number };

const Controls = (canvas: HTMLCanvasElement, changed: (device: Device) => void) => {
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const me = { device: (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys') as Device, inverted: false, held: false };
  try { me.inverted = localStorage.getItem('fly-inverted') === '1'; } catch {}
  const used = (d: Device) => { if (me.device !== d) { me.device = d; changed(d); } };

  const keys = new Set<string>(), KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', e => { if (me.held || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.code)) return; keys.add(e.code); used('keys'); e.preventDefault(); });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });

  // An attack is asked for once, however long the button is held.
  let attack = 0, padHeld = false;
  addEventListener('keydown', e => { if (me.held || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.code !== 'KeyF') return; attack = 1; used('keys'); e.preventDefault(); });

  // Mouse: a click takes the pointer. Moving it pushes a stick that slowly comes back to the middle.
  const mouse = { x: 0, y: 0, flap: false, dive: false };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || me.held) return; used('keys');
    if (document.pointerLockElement === canvas) { if (e.button === 0) mouse.flap = true; if (e.button === 2) mouse.dive = true; }
    else try { (canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch {}
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.flap = false; if (e.button === 2) mouse.dive = false; });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { mouse.x = clamp(mouse.x + e.movementX * .0045, -1, 1); mouse.y = clamp(mouse.y - e.movementY * .0045, -1, 1); } });

  // Touch: the left thumb steers from wherever it lands. The right one beats the wings while it is held, dives when it is
  // pulled down, looks to the side it is pushed to, and a quick flick up is the Thunder Jump. Times are those of the
  // touches themselves: after a slow frame they arrive late, and a flick would seem slow.
  type Thumb = { left: boolean; x0: number; y0: number; x: number; y: number; since: number; moved: boolean; flicked: boolean };
  const thumbs = new Map<number, Thumb>(), stick = { x: 0, y: 0 }, REACH = 52, PULL = 38, WAIT = 70, FLICK = 260;
  let tapped = 0;
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); if (me.held) return; used('touch');
    for (const t of e.changedTouches) thumbs.set(t.identifier, { left: t.clientX < innerWidth * .5 && ![...thumbs.values()].some(o => o.left), x0: t.clientX, y0: t.clientY, x: 0, y: 0, since: e.timeStamp, moved: false, flicked: false });
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const o = thumbs.get(t.identifier); if (!o) continue;
      const dx = t.clientX - o.x0, dy = o.y0 - t.clientY, d = Math.hypot(dx, dy) || 1; o.x = dx; o.y = dy; if (d > 14) o.moved = true;
      if (!o.left && !o.flicked && o.y > PULL && o.y > Math.abs(o.x) && e.timeStamp - o.since < FLICK) { o.flicked = true; attack = 1; }
      if (!o.left) continue;
      const k = Math.min(1, d / REACH) / d; stick.x = dx * k; stick.y = dy * k;
      // The middle follows a thumb that wanders off, so that turning back is always quick.
      if (d > REACH * 1.3) { const far = d - REACH * 1.3; o.x0 += dx / d * far; o.y0 -= dy / d * far; }
    }
  }, { passive: false });
  const lift = (e: TouchEvent) => {
    for (const t of e.changedTouches) {
      const o = thumbs.get(t.identifier); if (!o) continue; thumbs.delete(t.identifier);
      if (o.left) stick.x = stick.y = 0;
      else if (!o.moved && e.timeStamp - o.since < WAIT + 30) tapped = 5; // so short that no frame may have seen it
    }
  };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
  const release = () => { keys.clear(); thumbs.clear(); stick.x = stick.y = mouse.x = mouse.y = tapped = attack = 0; mouse.flap = mouse.dive = false; };
  addEventListener('blur', release);

  const on = (...codes: string[]) => codes.some(c => keys.has(c)) ? 1 : 0;
  // A small push steers finely, a full one all the way.
  const bent = (v: number) => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * ((a - .12) / .88) ** 1.35; };
  const pad = () => { try { return [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard') ?? null; } catch { return null; } };

  return Object.assign(me, {
    pad, release,
    invert(v: boolean) { me.inverted = v; try { localStorage.setItem('fly-inverted', v ? '1' : '0'); } catch {} },
    asked(dt: number): Asked {
      const w = { turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), climb: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), flap: on('Space'), dive: on('ShiftLeft', 'ShiftRight'), lookX: (on('KeyE') - on('KeyQ')) * 2, lookY: 0, attack: 0 };
      if (document.pointerLockElement === canvas) { const k = Math.exp(-dt * 1.3); mouse.x *= k; mouse.y *= k; w.turn += mouse.x; w.climb += mouse.y; w.flap = Math.max(w.flap, +mouse.flap); w.dive = Math.max(w.dive, +mouse.dive); }
      w.turn += bent(stick.x); w.climb += bent(stick.y);
      if (tapped > 0) { tapped--; w.flap = 1; }
      for (const t of thumbs.values()) if (!t.left) {
        const side = Math.abs(t.x) > PULL && Math.abs(t.x) > Math.abs(t.y);
        if (side) w.lookX = clamp((t.x - Math.sign(t.x) * PULL) / 90, -1, 1) * 2.4;
        else if (t.y < -PULL) w.dive = 1;
        // A thumb on its way down is about to dive and one on its way up to jump, so the wings wait a moment for it.
        else if (performance.now() - t.since > (t.y > 14 ? FLICK + 90 : WAIT) && t.y > -14) w.flap = 1;
      }
      const g = pad();
      if (g) {
        const b = (i: number) => g.buttons[i]?.value || 0, a = [0, 1, 2, 3].map(i => bent(g.axes[i] || 0)), flap = Math.max(b(0), b(7)), dive = Math.max(b(1), b(6));
        const x = b(2) > .5; if (x && !padHeld) attack = 1; padHeld = x;
        if (a.some(Boolean) || flap || dive || x) used('pad');
        w.turn += a[0]; w.climb -= a[1]; w.flap = Math.max(w.flap, flap); w.dive = Math.max(w.dive, dive); if (a[2] || a[3]) { w.lookX = a[2] * 2.4; w.lookY = -a[3] * .9; }
      }
      w.attack = attack; attack = 0;
      if (me.inverted) w.climb = -w.climb;
      w.turn = clamp(w.turn, -1, 1); w.climb = clamp(w.climb, -1, 1);
      return w;
    },
  });
};
