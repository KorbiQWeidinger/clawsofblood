// What the player asks for, from a controller, a touch screen, or keyboard and mouse. It draws nothing: on a touch screen
// the thumbs work wherever they land. What each move is called and how to do it stands in `MOVES`, which the menu shows.

/**
 * Every move and how to do it. What stands in {braces} is drawn as a key, or as a gesture: tap, hold, down, up, side, slide.
 * Attacks and their combos are in `COMBOS`. The menu lists both, the attacks after the first three, and leaves out a move that a device has no control for.
 * `walks` says that only those without wings have it, or only those with them. `swims`: also those without wings that can swim.
 */
type Move = { name: string; pad: string; touch: string; keys: string; walks?: boolean; swims?: boolean };
const MOVES: Move[] = [
  { name: 'Steer, run', pad: 'Left stick', touch: '{slide} Left thumb', keys: '{W} {A} {S} {D}' },
  { name: 'Beat wings, leap', walks: false, pad: '{A}', touch: '{hold} Hold right thumb', keys: '{Space}' },
  { name: 'Leap', walks: true, pad: '{A}', touch: '{hold} Hold right thumb', keys: '{Space}' },
  { name: 'Dive', walks: false, swims: true, pad: '{B}', touch: '{down} Right thumb down', keys: '{Shift}' },
  { name: 'Land', walks: false, pad: 'Glide low', touch: 'Glide low', keys: 'Glide low' },
  { name: 'Look around', pad: 'Right stick', touch: '{side} Right thumb', keys: 'Mouse' },
  { name: 'Zoom', pad: 'Press right stick', touch: 'Pinch on the right', keys: 'Mouse wheel' },
  { name: 'Menu', pad: 'Options', touch: 'Top right', keys: '{Esc}' },
];
// All attacks lie on two buttons: Q and E, the left and right mouse button, X and Y, a tap and a flick up. The second one
// alone is the dash, because evading can't wait to see whether another press follows. What a combination does
// stands in `Strikes.press`.
// Which attack each of them is stands in attacks.ts, by its type.
// `next` takes the next attack of the same type.
const COMBOS: (Omit<Move, 'name'> & { place: number; next: { pad: string; keys: string } })[] = [
  { place: 0, pad: '{X}', touch: '{tap} Tap right', keys: '{Q} or click', next: { pad: '{west}', keys: '{1}' } },
  { place: 1, pad: '{Y}', touch: '{up} Flick right thumb up', keys: '{E} or right click', next: { pad: '{north}', keys: '{2}' } },
  { place: 2, pad: '{X} {X}', touch: '{tap} {tap} Tap twice', keys: '{Q} {Q}', next: { pad: '{south}', keys: '{3}' } },
  { place: 3, pad: '{X} {X} {Y}', touch: '{tap} {tap} {up} Tap twice, flick up', keys: '{Q} {Q} {E}', next: { pad: '{east}', keys: '{4}' } },
];

type Device = 'pad' | 'touch' | 'keys';
type Asked = { turn: number; climb: number; flap: number; dive: number; /** How far to turn the view, to the right and up, as angles. */ lookX: number; lookY: number; /** How much farther away the camera goes, 1 for no change. */ zoom: number; /** The attack button that was just pressed, 1 or 2, or 3 to 6 for the card of one of the four types, or 0 for none. */ attack: number; /** The type, 1 to 4, of which he wants the next attack. */ next?: number };

const Controls = (canvas: HTMLCanvasElement) => {
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  // The device last used, also after the page was closed: the menu shows how to play with that one.
  const KEY = 'wildbeat.device', last = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
  let device: Device = last === 'pad' || last === 'touch' || last === 'keys' ? last : matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  const used = (d: Device) => { if (device === d) return; device = d; try { localStorage.setItem(KEY, d); } catch {} };
  const me = { held: false, afoot: false, inverted: false, /** Whether taps and flicks on the screen attack. They do not while there are cards to press. */ taps: true }, TURNED = 'wildbeat.invert'; try { me.inverted = localStorage.getItem(TURNED) === '1'; } catch {}

  // A finger anywhere counts, also on the title or the menu.
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') used('touch'); }, true);

  const keys = new Set<string>(), KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', e => { if (me.held || e.metaKey || e.ctrlKey || e.altKey || !KEYS.has(e.code)) return; keys.add(e.code); used('keys'); e.preventDefault(); });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });

  // An attack is asked for once, however long the button is held.
  let zooms = false, step = 0;
  const pressed: number[] = [], padHeld = [false, false], crossHeld = [false, false, false, false], turned: number[] = [], STEPS = [1, 1.8, .6], attack = (button: number) => { if (pressed.length < 3) pressed.push(button); };
  addEventListener('keydown', e => { if (me.held || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.code !== 'KeyQ' && e.code !== 'KeyE')) return; attack(e.code === 'KeyQ' ? 1 : 2); used('keys'); e.preventDefault(); });
  addEventListener('keydown', e => { const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code) + 1; if (!n || me.held || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; turned.push(n); used('keys'); e.preventDefault(); });

  // Mouse: a click takes the pointer. From then on it turns the view, its wheel zooms, and both buttons attack, also in a
  // browser that does not give the pointer away.
  const look = { x: 0, y: 0, zoom: 1 }; let free = false;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (me.held) return; used('keys');
    if (e.button === 2) attack(2);
    else if (e.button === 0 && (free || document.pointerLockElement === canvas)) attack(1);
    else if (document.pointerLockElement !== canvas) try { (canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => { free = true; }); } catch { free = true; }
  });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { look.x += e.movementX * .0026; look.y -= e.movementY * .0026; } });
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (me.held) return; used('keys'); look.zoom *= Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? 6 : 1), -240, 240) * .0011); }, { passive: false });

  // Touch: the left thumb steers from wherever it lands. The right one beats the wings while it is held, dives when it is
  // pulled down, and attacks with a tap and with a quick flick up. One that starts to the side turns the view until it is lifted.
  // Two on the right half zoom when they are pinched. Times are those of the
  // touches themselves: after a slow frame they arrive late, and a flick would seem slow.
  type Thumb = { left: boolean; x0: number; y0: number; x: number; y: number; since: number; flicked: boolean; looks: boolean; rests: number };
  const thumbs = new Map<number, Thumb>(), stick = { x: 0, y: 0 }, REACH = 52, PULL = 38, SIDE = 18, WAIT = 70, CALM = .2, FLICK = 260, TAP = 190;
  const pinched = () => { const [a, b] = [...thumbs.values()].filter(o => !o.left); return a && b ? Math.hypot(a.x0 + a.x - b.x0 - b.x, a.y0 - a.y - b.y0 + b.y) : 0; };
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); if (me.held) return; used('touch');
    for (const t of e.changedTouches) thumbs.set(t.identifier, { left: t.clientX < innerWidth * .5 && ![...thumbs.values()].some(o => o.left), x0: t.clientX, y0: t.clientY, x: 0, y: 0, since: e.timeStamp, flicked: false, looks: false, rests: 0 });
    // Neither of two that pinch does anything else, also not when the other one is lifted first.
    if (pinched()) for (const o of thumbs.values()) if (!o.left) o.flicked = o.looks = true;
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault(); const wide = pinched();
    for (const t of e.changedTouches) {
      const o = thumbs.get(t.identifier); if (!o) continue; const x = o.x, y = o.y;
      const dx = t.clientX - o.x0, dy = o.y0 - t.clientY, d = Math.hypot(dx, dy) || 1; o.x = dx; o.y = dy;
      if (!o.left && !o.flicked && o.y > PULL && o.y > Math.abs(o.x) && e.timeStamp - o.since < FLICK) { o.flicked = true; if (me.taps) attack(2); }
      if (!o.left && !o.flicked && Math.abs(o.x) > SIDE && Math.abs(o.x) > Math.abs(o.y)) o.flicked = o.looks = true;
      else if (!o.left && o.looks && !wide) { look.x += (o.x - x) * .0075; look.y += (o.y - y) * .0075; }
      if (!o.left) continue;
      const k = Math.min(1, d / REACH) / d; stick.x = dx * k; stick.y = dy * k;
      // The middle follows a thumb that wanders off, so that turning back is always quick.
      if (d > REACH * 1.3) { const far = d - REACH * 1.3; o.x0 += dx / d * far; o.y0 -= dy / d * far; }
    }
    if (wide > 20) look.zoom *= clamp(wide / Math.max(20, pinched()), .7, 1.4);
  }, { passive: false });
  const lift = (e: TouchEvent) => {
    for (const t of e.changedTouches) {
      const o = thumbs.get(t.identifier); if (!o) continue; thumbs.delete(t.identifier);
      if (o.left) stick.x = stick.y = 0;
      else if (me.taps && e.type === 'touchend' && !o.flicked && Math.hypot(o.x, o.y) < 16 && e.timeStamp - o.since < TAP) attack(1);
    }
  };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
  const release = () => { keys.clear(); thumbs.clear(); stick.x = stick.y = look.x = look.y = pressed.length = turned.length = 0; look.zoom = 1; };
  addEventListener('blur', release);

  const on = (...codes: string[]) => codes.some(c => keys.has(c)) ? 1 : 0;
  // A small push steers finely, a full one all the way.
  const bent = (v: number) => { const a = Math.abs(v); return a < .12 ? 0 : Math.sign(v) * ((a - .12) / .88) ** 1.35; };
  const pad = () => { try { return [...navigator.getGamepads()].find(g => g?.connected && g.mapping === 'standard') ?? null; } catch { return null; } };

  return Object.assign(me, {
    pad, release, used, now: () => device,
    /** A card was pressed: the attack of this type, at once. */
    strike(place: number) { attack(3 + place); },
    /** Up and down the other way round, a switch in the menu. */
    invert(on: boolean) { me.inverted = on; try { localStorage.setItem(TURNED, on ? '1' : ''); } catch {} },
    asked(dt: number): Asked {
      const w: Asked = { turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), climb: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), flap: on('Space'), dive: on('ShiftLeft', 'ShiftRight'), lookX: look.x, lookY: look.y, zoom: look.zoom, attack: 0 };
      look.x = look.y = 0; look.zoom = 1;
      w.turn += bent(stick.x); w.climb += bent(stick.y);
      for (const t of thumbs.values()) if (!t.left) {
        if (t.looks) continue; t.rests += Math.min(dt, .05);
        if (t.y < -PULL) w.dive = 1;
        // On the ground it waits longer, counted in frames that were drawn, so that looking around does not make him leap.
        // A thumb on its way down is about to dive and one on its way up to jump, so the wings wait a moment for it.
        else if (performance.now() - t.since > (t.y > 14 ? FLICK + 90 : WAIT) && (!me.afoot || t.rests > CALM) && t.y > -14 && Math.abs(t.x) < 9 + Math.abs(t.y)) w.flap = 1;
      }
      const g = pad();
      if (g) {
        const b = (i: number) => g.buttons[i]?.value || 0, a = [0, 1, 2, 3].map(i => bent(g.axes[i] || 0)), flap = b(0), dive = b(1);
        const one = b(2) > .5, two = b(3) > .5; if (one && !padHeld[0]) attack(1); if (two && !padHeld[1]) attack(2); padHeld[0] = one; padHeld[1] = two;
        if (a.some(Boolean) || flap || dive || one || two) used('pad');
        // The cross, from left to right as the cards lie: left, up, down, right.
        for (const [i, k] of [14, 12, 13, 15].entries()) { const is = b(k) > .5; if (is && !crossHeld[i] && !me.held) { used('pad'); turned.push(i + 1); } crossHeld[i] = is; }
        w.turn += a[0]; w.climb -= a[1]; w.flap = Math.max(w.flap, flap); w.dive = Math.max(w.dive, dive); w.lookX += a[2] * 2.6 * dt; w.lookY -= a[3] * 1.9 * dt;
        // A press on the right stick goes on to the next of three distances.
        const press = b(11) > .5; if (press && !zooms) { used('pad'); w.zoom *= STEPS[step = (step + 1) % 3] / STEPS[(step + 2) % 3]; } zooms = press;
      }
      // As in a plane: forward goes down, back goes up. The switch in the menu turns it round. On foot forward is always ahead.
      if (!me.inverted && !me.afoot) w.climb = -w.climb;
      w.attack = pressed.shift() ?? 0; w.next = turned.shift();
      w.turn = clamp(w.turn, -1, 1); w.climb = clamp(w.climb, -1, 1);
      return w;
    },
  });
};
