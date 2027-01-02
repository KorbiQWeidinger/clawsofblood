// The signs of the attacks, which stand on their cards (cards.ts). Each is drawn by code from a few shapes that all of them share,
// in a square of 64 by 64, and stands with its attack in the `plug.ts` of the creature it belongs to. What is filled glows
// in the light of the ink, lines and shades in the colour of his blood.
const Sign = (() => {
  const r1 = (n: number) => Math.round(n * 10) / 10, turns = (n: number) => Array.from({ length: n }, (_, i) => i / n);
  /** A filled shape: `0` bright, `1` a shade behind it. */
  const shape = (d: string, shade = 0) => `<path class="${shade ? 'dim' : 'lit'}" d="${d}"/>`;
  /** A line in the colour of the blood, `w` wide, or the bright one. */
  const line = (d: string, w = 2, bright = false) => `<path class="${bright ? 'ray' : 'way'}" stroke-width="${w}" d="${d}"/>`;
  /** Something at another place, turned by so many degrees and so much as large. */
  const at = (x: number, y: number, turn: number, large: number, what: string) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${large})">${what}</g>`;
  const ring = (r: number, w = 2, dash = '', x = 32, y = 32) => `<circle class="way" cx="${x}" cy="${y}" r="${r}" stroke-width="${w}"${dash && ` stroke-dasharray="${dash}"`}/>`;
  const dot = (x: number, y: number, r: number, shade = 0) => `<circle class="${shade ? 'dim' : 'lit'}" cx="${x}" cy="${y}" r="${r}"/>`;
  /** A star with `n` points that reach from `a` to `b`. */
  const star = (n: number, a: number, b: number, x = 32, y = 32, shade = 0) => shape(`M${turns(n * 2).map((t, i) => { const r = i % 2 ? a : b, w = t * 2 * Math.PI - Math.PI / 2; return `${r1(x + Math.cos(w) * r)} ${r1(y + Math.sin(w) * r)}`; }).join('L')}z`, shade);
  /** The same thing `n` times around the middle, each pointing outward, `r` away from it. */
  const round = (n: number, r: number, what: string, large = 1) => turns(n).map(t => { const w = t * 2 * Math.PI; return at(r1(32 + Math.sin(w) * r), r1(32 - Math.cos(w) * r), r1(t * 360), large, what); }).join('');
  // Around 0 0, pointing up.
  const feather = shape('M0-18C7-10 7 4 0 13-7 4-7-10 0-18z') + line('M0-13V20M0-3l4-4M0-3l-4-4M0 4l4-4M0 4l-4-4', 1.3), bolt = shape('M5-22-10 3h8L-6 22 11-5H2z'), drop = shape('M0-15C4-6 10-1 10 6A10 10 0 0 1-10 6C-10-1-4-6 0-15z');
  const flame = shape('M1-22C3-10 14-5 14 7A14 14 0 0 1-14 7c0-6 4-9 6-14 2 4 3 5 5 6C0-8-2-14 1-22z') + shape('M0-2C1 3 6 5 6 10A6 6 0 0 1-6 10C-6 5-1 3 0-2z', 1), shard = shape('M0-20 6-6 4 14-4 14-6-6z') + line('M0-20 1-4V14M1-4-6-6M1-4l5-2', 1), rock = shape('M-15 5-10-10 3-14 14-5 13 8 2 14-10 12z') + line('M-10-10-2-3 14-5M-2-3 2 14', 1.2), claw = shape('M-3-22C6-10 7 8 1 24-1 8-4-6-3-22z');
  const blade = shape('M-16 16C-20-8 0-22 20-18 4-14-6-4-8 14z') + line('M-12 15-18 24', 3), cloud = shape('M14 26a8 8 0 0 1 1-16A13 13 0 0 1 39 7a9.500 9.500 0 0 1 10 19z', 1);
  return { shape, line, at, ring, dot, star, round, feather, bolt, drop, flame, shard, rock, claw, blade, cloud, /** For an attack without a sign of its own, by its type. */ plain: [at(32, 32, 45, 1.1, shape('M0-22 12 18 0 10-12 18z')), line('M14 14l18 18-18 18M32 14l18 18-18 18', 5, true), star(8, 9, 22) + ring(27, 1.5, '6 5'), at(32, 32, 0, 1.2, bolt)] };
})();
