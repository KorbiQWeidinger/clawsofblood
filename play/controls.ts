// What the player asks for, from a controller, a touch screen, or keyboard and mouse. It draws nothing: on a touch screen
// the thumbs work wherever they land. What each move is called and how to do it stands in `MOVES`, which the menu shows.

/**
 * Every move and how to do it. What stands in {braces} is drawn as a key, or as a gesture: tap, hold, down, up, side, slide.
 * Attacks and their combos are in `COMBOS`. The menu lists both, and leaves out a move that a device has no control for.
 */
type Move = { name: string; pad: string; touch: string; keys: string };
const MOVES: Move[] = [
  { name: 'Steer, run', pad: 'Left stick', touch: '{slide} Left thumb', keys: '{W} {A} {S} {D} or mouse' },
  { name: 'Beat wings, leap', pad: '{A}', touch: '{hold} Hold right thumb', keys: '{Space}' },
  { name: 'Dive', pad: '{B}', touch: '{down} Right thumb down', keys: '{Shift}' },
  { name: 'Land', pad: 'Glide low', touch: 'Glide low', keys: 'Glide low' },
  { name: 'Look around', pad: 'Right stick', touch: '{side} Right thumb', keys: '' },
  { name: 'Menu', pad: 'Options', touch: 'Top right', keys: '{Esc}' },
];
// All attacks lie on two buttons: Q and E, the left and right mouse button, X and Y, a tap and a flick up. The second one
// alone is the Thunder Jump, because evading can't wait to see whether another press follows. What a combination does
// stands in `Strikes.press`.
const COMBOS: Move[] = [
  { name: 'Feather Volley', pad: '{X}', touch: '{tap} Tap right', keys: '{Q} or click' },
  { name: 'Thunder Shock', pad: '{X} {X}', touch: '{tap} {tap} Tap twice', keys: '{Q} {Q}' },
  { name: 'Lightning Strike', pad: '{X} {X} {Y}', touch: '{tap} {tap} {up} Tap twice, flick up', keys: '{Q} {Q} {E}' },
  { name: 'Thunder Jump', pad: '{Y}', touch: '{up} Flick right thumb up', keys: '{E} or right click' },
];

type Device = 'pad' | 'touch' | 'keys';
type Asked = { turn: number; climb: number; flap: number; dive: number; lookX: number; lookY: number; /** The attack button that was just pressed, 1 or 2, or 0 for none. */ attack: number };

const Controls = (canvas: HTMLCanvasElement) => {
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  // The device last used, also after the page was closed: the menu shows how to play with that one.
  const KEY = 'wildbeat.device', last = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
  let device: Device = last === 'pad' || last === 'touch' || last === 'keys' ? last : matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  const used = (d: Device) => { if (device === d) return; device = d; try { localStorage.setItem(KEY, d); } catch {} };
  const me = { held: false, afoot: false, inverted: false }, TURNED = 'wildbeat.invert'; try { me.inverted = localStorage.getItem(TURNED) === '1'; } catch {}

  // A finger anywhere counts, also on the title or the menu.
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') used('touch'); }, true);

  const keys = new Set<string>(), KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', e => { if (me.held || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.code)) return; keys.add(e.code); used('keys'); e.preventDefault(); });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });

  // An attack is asked for once, however long the button is held.
  const pressed: number[] = [], padHeld = [false, false], attack = (button: number) => { if (pressed.length < 3) pressed.push(button); };
  addEventListener('keydown', e => { if (me.held || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.code !== 'KeyQ' && e.code !== 'KeyE')) return; attack(e.code === 'KeyQ' ? 1 : 2); used('keys'); e.preventDefault(); });

  // Mouse: a click takes the pointer. Moving it pushes a stick that slowly comes back to the middle. From then on
  // both buttons attack, also in a browser that does not give the pointer away.
  const mouse = { x: 0, y: 0 }; let free = false;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (me.held) return; used('keys');
    if (e.button === 2) attack(2);
    else if (e.button === 0 && (free || document.pointerLockElement === canvas)) attack(1);
    else if (document.pointerLockElement !== canvas) try { (canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => { free = true; }); } catch { free = true; }
  });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { mouse.x = clamp(mouse.x + e.movementX * .0045, -1, 1); mouse.y = clamp(mouse.y - e.movementY * .0045, -1, 1); } });

  // Touch: the left thumb steers from wherever it lands. The right one beats the wings while it is held, dives when it is
  // pulled down, looks to the side it is pushed to, and attacks with a tap and with a quick flick up. Times are those of the
  // touches themselves: after a slow frame they arrive late, and a flick would seem slow.
  type Thumb = { left: boolean; x0: number; y0: number; x: number; y: number; since: number; flicked: boolean };
  const thumbs = new Map<number, Thumb>(), stick = { x: 0, y: 0 }, REACH = 52, PULL = 38, WAIT = 70, FLICK = 260, TAP = 190;
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); if (me.held) return; used('touch');
    for (const t of e.changedTouches) thumbs.set(t.identifier, { left: t.clientX < innerWidth * .5 && ![...thumbs.values()].some(o => o.left), x0: t.clientX, y0: t.clientY, x: 0, y: 0, since: e.timeStamp, flicked: false });
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const o = thumbs.get(t.identifier); if (!o) continue;
      const dx = t.clientX - o.x0, dy = o.y0 - t.clientY, d = Math.hypot(dx, dy) || 1; o.x = dx; o.y = dy;
      if (!o.left && !o.flicked && o.y > PULL && o.y > Math.abs(o.x) && e.timeStamp - o.since < FLICK) { o.flicked = true; attack(2); }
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
      else if (e.type === 'touchend' && !o.flicked && Math.hypot(o.x, o.y) < 16 && e.timeStamp - o.since < TAP) attack(1);
    }
  };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
  const release = () => { keys.clear(); thumbs.clear(); stick.x = stick.y = mouse.x = mouse.y = pressed.length = 0; };
  addEventListener('blur', release);

  const on = (...codes: string[]) => codes.some(c => keys.has(c)) ? 1 : 0;
  // A small push steers finely, a full one all the way.
  const bent = (v: number) => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * ((a - .12) / .88) ** 1.35; };
  const pad = () => { try { return [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard') ?? null; } catch { return null; } };

  return Object.assign(me, {
    pad, release, used, now: () => device,
    /** Up and down the other way round, a switch in the menu. */
    invert(on: boolean) { me.inverted = on; try { localStorage.setItem(TURNED, on ? '1' : ''); } catch {} },
    asked(dt: number): Asked {
      const w = { turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), climb: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), flap: on('Space'), dive: on('ShiftLeft', 'ShiftRight'), lookX: 0, lookY: 0, attack: 0 };
      if (document.pointerLockElement === canvas) { const k = Math.exp(-dt * 1.3); mouse.x *= k; mouse.y *= k; w.turn += me.afoot && !w.climb ? 0 : mouse.x; w.climb += me.afoot ? 0 : mouse.y; }
      w.turn += bent(stick.x); w.climb += bent(stick.y);
      for (const t of thumbs.values()) if (!t.left) {
        const side = Math.abs(t.x) > PULL && Math.abs(t.x) > Math.abs(t.y);
        if (side) w.lookX = clamp((t.x - Math.sign(t.x) * PULL) / 90, -1, 1) * 2.4;
        else if (t.y < -PULL) w.dive = 1;
        // A thumb on its way down is about to dive and one on its way up to jump, so the wings wait a moment for it.
        else if (performance.now() - t.since > (t.y > 14 ? FLICK + 90 : WAIT) && t.y > -14) w.flap = 1;
      }
      const g = pad();
      if (g) {
        const b = (i: number) => g.buttons[i]?.value || 0, a = [0, 1, 2, 3].map(i => bent(g.axes[i] || 0)), flap = b(0), dive = b(1);
        const one = b(2) > .5, two = b(3) > .5; if (one && !padHeld[0]) attack(1); if (two && !padHeld[1]) attack(2); padHeld[0] = one; padHeld[1] = two;
        if (a.some(Boolean) || flap || dive || one || two) used('pad');
        w.turn += a[0]; w.climb -= a[1]; w.flap = Math.max(w.flap, flap); w.dive = Math.max(w.dive, dive); if (a[2] || a[3]) { w.lookX = a[2] * 2.4; w.lookY = -a[3] * .9; }
      }
      // On foot up is always ahead.
      if (!me.inverted && !me.afoot) w.climb = -w.climb;
      w.attack = pressed.shift() ?? 0;
      // As in a plane: forward goes down, back goes up. The switch in the menu turns it round. On the ground up is always
      // away from the camera.
      if (!me.inverted && !me.afoot) w.climb = -w.climb;
      w.turn = clamp(w.turn, -1, 1); w.climb = clamp(w.climb, -1, 1);
      return w;
    },
  });
};
