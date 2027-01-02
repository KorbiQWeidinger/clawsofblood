// The touch controls one sees: a stick on each side, and round buttons around the top left of the right one: A, B, and an eye that locks on to an enemy. They only
// show what the thumbs do; what that means is in controls.ts. A stick rests faintly at its place and comes under the thumb as soon
// as one lands. `Touch controls` in the settings turns them off, then the same thumbs work without anything on the screen.

/** A stick a thumb holds: where its middle is on the page, and how far the thumb is from there, up to 1 to each side, `y` up. */
type Held = { x: number; y: number; dx: number; dy: number };

const Sticks = (() => {
  const KEY = 'wildbeat.notouch', box = document.getElementById('sticks')!, [left, right, a, b, eye] = [...box.children] as HTMLElement[];
  let on = true, used = false; try { on = localStorage.getItem(KEY) !== '1'; } catch { /* A page without storage begins with them. */ }
  const show = () => { box.hidden = !on || !used; };
  /** How far beside a button a thumb still presses it, in points. Mirrored in the distance between the two in page.html, so that none takes the other's. */
  const NEAR = 9;
  return {
    /** Whether they are wanted. */
    get on() { return on; },
    set(want: boolean) { on = want; try { localStorage.setItem(KEY, want ? '' : '1'); } catch { /* For this visit only. */ } show(); },
    /** They are there while the player uses a touch screen. */
    used(touch: boolean) { used = touch; show(); },
    /** The button at a place of the page, if there is one. */
    button(x: number, y: number): 'a' | 'b' | 'eye' | null {
      for (const [name, e] of [['a', a], ['b', b], ['eye', eye]] as const) { const r = e.getBoundingClientRect(); if (Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) < r.width / 2 + NEAR) return name; }
      return null;
    },
    press(name: 'a' | 'b' | 'eye', down: boolean) { ({ a, b, eye })[name].classList.toggle('on', down); },
    /** The eye shines as long as he is locked on to somebody. */
    lit(on: boolean) { eye.classList.toggle('lit', on); },
    /** Puts a stick under the thumb that holds it, or back to where it rests. */
    hold(side: 'left' | 'right', at: Held | null) {
      const e = side === 'left' ? left : right; e.classList.toggle('on', !!at); if (!at) { e.style.cssText = ''; return; }
      e.style.cssText = `left:${at.x.toFixed(1)}px;top:${at.y.toFixed(1)}px;--x:${at.dx.toFixed(3)};--y:${(-at.dy).toFixed(3)}`;
    },
  };
})();
