// Draws the ice of one attack of the ice wolf. The page of its moves and the game both use it, with the programs made from halves 2 to 7
// of frost.blood. The program has to be in use, with the lens, the eye, the clock, the colours and the chest in it.

/** What stands there as solid ice, the light and thin ice laid over the picture, and the flakes. */
type Freezing = 'ice' | 'sheet' | 'flake';
// Mirrored in frost.blood: how many crystals each attack has, its sheets as [what, around, along], and its flakes.
const CRYSTALS: Record<number, number> = { 96: 54, 97: 64, 98: 156, 99: 56 }, FLAKES = 300 * 6;
const THIN: Record<number, [what: number, wide: number, long: number][]> = { 97: [[0, 8, 40]], 98: [[2, 96, 6], [1, 180, 8]], 100: [[3, 120, 4]] };
/** `attack` is what Attack.show writes. Something without triangles of its own has to be bound. Returns how many triangles it drew. */
const freeze = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, part: Freezing, attack: Float32Array) => {
  let corners = 0; gl.uniform1fv(u('A'), attack);
  if (part === 'ice') { const n = CRYSTALS[attack[0]] ?? 0; if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n); corners = n * 36; }
  else if (part === 'sheet') for (const [what, wide, long] of THIN[attack[0]] ?? []) { gl.uniform1i(u('what'), what); gl.uniform2i(u('net_'), wide, long); gl.drawArrays(gl.TRIANGLES, 0, wide * long * 6); corners += wide * long * 6; }
  else if (attack[0]) { gl.drawArrays(gl.TRIANGLES, 0, FLAKES); corners = FLAKES; }
  return corners / 3;
};
