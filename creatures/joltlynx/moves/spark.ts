// Draws what spark.blood describes: the piece of forest below the lynx, the lightning of its own attacks and the ball that waits.
// The attacks it shares with Hoozap are drawn by creatures/hoozap/moves/bolt.ts. Used by the page of its moves.

/** Everything for one picture. Places are in metres, seen from below the lynx. */
type Glade = {
  lens: Float32Array; eye: Vec3; kin: Float32Array; clock: number; high: number;
  /** How high the ground is, where the lynx is and which way the picture looks, and the trunk: its middle, radius and top. */
  ground: number; at: [x: number, z: number, turn: number]; tree: Float32Array;
  /** What Strikes.show writes: three attacks of 20 numbers and the ball with 12. */
  own: Float32Array;
};

const Spark = (gl: WebGL2RenderingContext, text: (half: number) => string) => {
  const [place, light] = [0, 2].map(i => programOf(gl, text(i), text(i + 1))), none = gl.createVertexArray();
  // Mirrored in spark.blood: corners of the floor and of the trunk, of what the claws, a pounce and the ball leave.
  const FLOOR = 96 * 56 * 6, TRUNK = 96 * 48 * 6, CLAWS = 336 * 6, POUNCE = 498 * 6, BALL = 512 * 6, AROUND = 1005 * 6;
  const wear = ({ p, u }: Program, s: Glade) => { gl.useProgram(p); gl.bindVertexArray(none); gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform4fv(u('dye'), s.kin.subarray(20, 28)); };
  const glows = (s: Glade): [number, number, number, number] => { const o = s.own.subarray(60, 72); return !o[0] || o[1] < o[2] ? [0, 0, 0, 0] : [o[4], o[5], o[6], o[10] >= 0 ? 2.6 * Math.exp(-o[10] * 6) : .55 + .08 * Math.sin(s.clock * 9)]; };
  return {
    /** What is solid. The floor fades out toward its edge, so it comes after the sky, and blending has to be on. */
    solid(s: Glade) {
      wear(place, s); const { u } = place; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u('high'), s.ground); gl.uniform4f(u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.uniform4fv(u('tree'), s.tree); gl.uniform4f(u('lamp'), ...glows(s));
      gl.uniform1i(u('what'), 0); gl.drawArrays(gl.TRIANGLES, 0, FLOOR);
      if (s.tree[2] > 0) { gl.uniform1i(u('what'), 1); gl.drawArrays(gl.TRIANGLES, 0, TRUNK); }
      if (s.own[60] && s.own[70] < 0) { wear(light, s); gl.uniform1fv(light.u('O'), s.own.subarray(60, 72)); gl.uniform1f(light.u('thin'), .8 / s.high); gl.uniform1i(light.u('what'), 2); gl.drawArrays(gl.TRIANGLES, 0, BALL); }
    },
    /** What is light: drawn last, with blending on and without writing depth. */
    light(s: Glade) {
      wear(light, s); const { u } = light; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.uniform1f(u('thin'), .8 / s.high);
      for (const i of [0, 20, 40]) { const a = s.own.subarray(i, i + 20); if (!a[0]) continue; gl.uniform1fv(u('S'), a); gl.uniform1i(u('what'), a[0] === 48 ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, a[0] === 48 ? CLAWS : POUNCE); }
      if (s.own[60]) { gl.uniform1fv(u('O'), s.own.subarray(60, 72)); gl.uniform1i(u('what'), 3); gl.drawArrays(gl.TRIANGLES, 0, AROUND); }
    },
  };
};
