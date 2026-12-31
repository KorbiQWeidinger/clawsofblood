// Draws the lightning of a Joltlynx's own attacks. The page of its moves and the game both use it, with the program made from halves 2 and 3
// of spark.blood. The program has to be in use, with the lens, the eye, the clock, the colours and the thinnest line in it, and blending has
// to be on. Something without triangles of its own has to be bound.

/** `own` is what one Attack.show writes, 20 numbers, and `ball` what Orb.show writes, 12. The ball itself is solid, all else is light. */
const jolt = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, own: Float32Array | null, ball: Float32Array | null, solid: boolean) => {
  // Mirrored in spark.blood: corners of what the claws, a pounce and the ball leave.
  const CLAWS = 336 * 6, POUNCE = 498 * 6, BALL = 512 * 6, AROUND = 1005 * 6, draw = (what: number, corners: number) => { gl.uniform1i(u('what'), what); gl.drawArrays(gl.TRIANGLES, 0, corners); };
  if (ball?.[0]) { gl.uniform1fv(u('O'), ball); if (!solid) draw(3, AROUND); else if (ball[10] < 0) draw(2, BALL); }
  if (own?.[0] && !solid) { gl.uniform1fv(u('S'), own); if (own[0] === 48) draw(0, CLAWS); else draw(1, POUNCE); }
};
