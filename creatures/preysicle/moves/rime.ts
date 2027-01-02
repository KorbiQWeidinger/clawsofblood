// Draws the ice and frost of one attack of the mantis, or the copy it left. The page of its moves and the game both use it, with the
// programs made from halves 2 to 5 of frost.blood. The program has to be in use, with the lens, the eye, the clock, `thin` and the tint in it.

// Mirrored in frost.blood: for each attack its solid parts and its frost, as [what, how many corners]. A fan and a grip also freeze the ground.
const RIME_SOLID: Record<number, [what: number, corners: number][]> = { 112: [[0, 16 * 24]], 114: [[1, 230 * 54]], 115: [[4, 34 * 54]], 116: [[2, 26 * 54 + 8 * 180], [4, 34 * 54]] };
const RIME_SOFT: Record<number, [what: number, corners: number][]> = { 112: [[0, 138 * 6]], 115: [[1, 200 * 6]], 114: [[6, 64 * 8 * 6], [2, 270 * 6]], 116: [[6, 64 * 8 * 6], [3, 66 * 6]], 117: [[5, 132 * 6]] };
/** `attack` is what Attack.show writes. Something without triangles of its own has to be bound. Returns how many triangles it drew. */
const rime = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, solid: boolean, attack: Float32Array) => {
  let n = 0; gl.uniform1fv(u('S'), attack); for (const [what, corners] of (solid ? RIME_SOLID : RIME_SOFT)[attack[0]] ?? []) { gl.uniform1i(u('what'), what); gl.drawArrays(gl.TRIANGLES, 0, corners); n += corners / 3; } return n;
};
/** The same for a copy: `copy` is what Copy.show writes. Solid are the pieces it breaks into; while it stands it is drawn as a mantis. */
const shatter = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, solid: boolean, copy: Float32Array) => {
  if (!copy[0] || solid && copy[2] < 0) return 0; const corners = solid ? 96 * 54 : 176 * 6;
  gl.uniform1fv(u('S'), new Float32Array(20)); gl.uniform1fv(u('C'), copy); gl.uniform1i(u('what'), solid ? 3 : 4); gl.drawArrays(gl.TRIANGLES, 0, corners); return corners / 3;
};
