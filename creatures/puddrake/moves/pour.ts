// Draws the water that an attack throws. The page of the dragon's moves and the game both use it, with the program made from halves 2 and 3
// of water.blood. The program has to be in use, with the lens, the eye, the clock and the colours in it, and blending has to be on.

// Mirrored in water.blood: for each kind of attack its sheets as [what, around, along, how many of them].
const SHEETS: Record<number, [what: number, wide: number, long: number, many: number][]> = { 16: [[0, 20, 14, 3], [7, 36, 6, 3]], 17: [[7, 64, 8, 1], [3, 64, 10, 2]], 18: [[1, 120, 18, 1]], 19: [[2, 72, 8, 3], [7, 40, 6, 3]], 20: [[4, 96, 24, 1], [5, 36, 36, 1]], 21: [[6, 110, 40, 1]] };
/** `attack` is what Attack.show writes, `under` whether it began under water, `solid` whether its sheets hide what is behind them. Something without triangles of its own has to be bound. */
const pour = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, attack: Float32Array, under: boolean, solid: boolean) => {
  const DROPS = (attack[0] === 17 || attack[0] === 19 ? 480 : 320) * 6, GATHER = 46 * 6, sheets = SHEETS[attack[0]]; if (!sheets) return;
  gl.uniform1fv(u('A'), attack); gl.uniform1i(u('under'), Number(under));
  gl.depthMask(solid);
  for (const [what, wide, long, many] of sheets) { gl.uniform1i(u('what'), what); gl.uniform2i(u('net_'), wide, long); gl.drawArraysInstanced(gl.TRIANGLES, 0, wide * long * 6, many); }
  gl.depthMask(false);
  if (attack[1] < attack[13]) { gl.uniform1i(u('what'), 9); gl.drawArrays(gl.TRIANGLES, 0, GATHER); }
  gl.uniform1i(u('what'), 8); gl.drawArrays(gl.TRIANGLES, 0, DROPS); gl.depthMask(solid);
};
