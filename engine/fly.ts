// A free camera for keyboard and mouse, controller and touch. It knows nothing about what is drawn.
//
//   const fly = Fly(canvas, { x, y, z, yaw, pitch });
//   fly.step(seconds)   moves the camera; read fly.x, fly.y, fly.z, fly.yaw, fly.pitch afterwards
//   fly.floor = (x, y, z) => height   keeps the camera above the ground
//   fly.solid = (x, y, z) => boolean  keeps it out of rock; it slides along instead
//
// At yaw 0 the camera looks along -z; a positive yaw turns right, a positive pitch looks up.
type FlyCamera = {
  x: number; y: number; z: number; yaw: number; pitch: number;
  /** Metres a second, how many times faster when rushing, metres above the floor, and the lowest it may go. */
  pace: number; rush: number; clearance: number; lowest: number;
  /** Whether anybody has steered yet, and with what: `keys`, `touch` or `pad`. */
  touched: boolean; device: string;
  floor: ((x: number, y: number, z: number) => number) | null;
  solid: ((x: number, y: number, z: number) => boolean) | null;
  step(dt: number): FlyCamera;
};

const Fly = (canvas: HTMLCanvasElement, start: Partial<FlyCamera> = {}) => {
  const cam = { x: 0, y: 2, z: 0, yaw: 0, pitch: 0, pace: 6, rush: 5, clearance: 1.1, lowest: -1e9, touched: false, device: '', floor: null, solid: null, ...start } as FlyCamera;
  const v = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const keys = new Set<string>(), clamp = (a: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, a));
  const used = (device: string) => { cam.touched = true; cam.device = device; };
  const MOVES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !MOVES.has(e.code)) return;
    keys.add(e.code); used('keys'); e.preventDefault();
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Meta') keys.clear(); });
  addEventListener('blur', () => keys.clear());

  // Mouse: a click captures the pointer; where that is refused, dragging looks around.
  const look = (dx: number, dy: number, k: number) => { cam.yaw += dx * k; cam.pitch = clamp(cam.pitch - dy * k, -1.45, 1.45); };
  let held = false;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', () => {
    held = true; used('keys');
    if (document.pointerLockElement !== canvas) { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }
  });
  addEventListener('mouseup', () => { held = false; });
  addEventListener('mousemove', e => { if (held || document.pointerLockElement === canvas) look(e.movementX, e.movementY, .0022); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.pace = clamp(cam.pace * Math.exp(-e.deltaY * .001), 1, 40); }, { passive: false });

  // Touch: the left thumb moves, starting wherever it lands; the right thumb looks. Pushed far, the left thumb rushes.
  const touches = new Map<number, { left: boolean; x0: number; y0: number; x: number; y: number }>(), REACH = 56;
  const stick = { x: 0, y: 0, far: 0 };
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); used('touch');
    for (const t of e.changedTouches) {
      const left = t.clientX < innerWidth * .45 && ![...touches.values()].some(o => o.left);
      touches.set(t.identifier, { left, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY });
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const o = touches.get(t.identifier); if (!o) continue;
      if (o.left) {
        const dx = t.clientX - o.x0, dy = o.y0 - t.clientY, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / REACH) / d;
        stick.x = dx * k; stick.y = dy * k; stick.far = clamp((d - REACH * 1.25) / (REACH * .9), 0, 1);
      } else look(t.clientX - o.x, t.clientY - o.y, .0052);
      o.x = t.clientX; o.y = t.clientY;
    }
  }, { passive: false });
  const lift = (e: TouchEvent) => { for (const t of e.changedTouches) { const o = touches.get(t.identifier); if (o && o.left) stick.x = stick.y = stick.far = 0; touches.delete(t.identifier); } };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);

  const on = (...codes: string[]) => codes.some(c => keys.has(c)) ? 1 : 0;
  const dead = (a: number) => Math.abs(a) < .12 ? 0 : (a - Math.sign(a) * .12) / .88;
  cam.step = dt => {
    let side = on('KeyD') - on('KeyA') + stick.x, ahead = on('KeyW') - on('KeyS') + stick.y;
    let rise = on('Space', 'KeyE') - on('KeyC', 'KeyQ'), rush = Math.max(on('ShiftLeft', 'ShiftRight'), stick.far);
    let turn = (on('ArrowRight') - on('ArrowLeft')) * 1.7, tilt = (on('ArrowUp') - on('ArrowDown')) * 1.2;
    for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!g || !g.connected) continue;
      const a = (i: number) => dead(g.axes[i] || 0), b = (i: number) => g.buttons[i] ? g.buttons[i].value : 0;
      if (a(0) || a(1) || a(2) || a(3) || b(0) || b(1)) used('pad');
      side += a(0); ahead -= a(1);
      // Small pushes aim finely, full ones turn fast.
      turn += a(2) * Math.abs(a(2)) * 2.9; tilt -= a(3) * Math.abs(a(3)) * 2.1;
      rise += Math.max(b(0), b(7)) - Math.max(b(1), b(6)); rush = Math.max(rush, b(5), b(10));
      break;
    }
    const n = Math.max(1, Math.hypot(side, ahead)), speed = cam.pace * (1 + (cam.rush - 1) * rush);
    side /= n; ahead /= n; rise = clamp(rise, -1, 1);
    v.yaw += (turn - v.yaw) * (1 - Math.exp(-dt * 14)); v.pitch += (tilt - v.pitch) * (1 - Math.exp(-dt * 14));
    cam.yaw += v.yaw * dt; cam.pitch = clamp(cam.pitch + v.pitch * dt, -1.45, 1.45);
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const want = { x: (sy * cp * ahead + cy * side) * speed, y: (sp * ahead + rise * .8) * speed, z: (-cy * cp * ahead + sy * side) * speed };
    const k = 1 - Math.exp(-dt * 5.5);
    const free = !cam.solid || !cam.solid(cam.x, cam.y, cam.z);
    for (const a of ['x', 'y', 'z'] as const) {
      const had = cam[a]; v[a] += (want[a] - v[a]) * k; cam[a] += v[a] * dt;
      if (free && cam.solid && cam.solid(cam.x, cam.y, cam.z)) { cam[a] = had; v[a] = 0; }
    }
    if (cam.y < cam.lowest) { cam.y = cam.lowest; v.y = Math.max(0, v.y); }
    if (cam.floor) {
      const low = cam.floor(cam.x, cam.y, cam.z) + cam.clearance;
      if (cam.y < low) { cam.y += (low - cam.y) * (1 - Math.exp(-dt * 12)); v.y = Math.max(0, v.y); }
    }
    return cam;
  };
  return cam;
};
