// Draws what frost.blood describes: the piece of frozen fjord below the mantis, and the ice and frost of its attacks. Used by the
// page of its moves.

/** Everything for one picture. Places are in metres, seen from below the mantis. */
type Fjord = {
  lens: Float32Array; eye: Vec3; clock: number; high: number;
  /** The 28 numbers of `traits_of`: the tint of its ice is in them. */
  kin: Float32Array;
  /** How high it is above the ground, how clear it is, where it is and which way the picture looks. */
  lift: number; veil: number; at: [x: number, z: number, turn: number];
  /** What Strikes.show writes: four attacks of 20 numbers and the copy with 12. */
  own: Float32Array;
};

const Frost = (gl: WebGL2RenderingContext, text: (half: number) => string) => {
  const [place, ice, mist] = [0, 2, 4].map(i => programOf(gl, text(i), text(i + 1))), none = gl.createVertexArray();
  const FLOOR = 96 * 40 * 6;
  const wear = ({ p, u }: Program, s: Fjord) => { gl.useProgram(p); gl.bindVertexArray(none); gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform1f(u('thin'), .8 / s.high); gl.uniform3fv(u('tint'), s.kin.subarray(4, 7)); };
  const each = (s: Fjord, part: (a: Float32Array) => void) => { for (const i of [0, 20, 40, 60]) { const a = s.own.subarray(i, i + 20); if (a[0]) part(a); } };
  return {
    /** What is solid. Depth is written, blending is off. */
    solid(s: Fjord) {
      wear(ice, s); each(s, a => rime(gl, ice.u, true, a)); shatter(gl, ice.u, true, s.own.subarray(80, 92));
    },
    /** The ground of the page. It fades out toward its edge, so it comes after the sky, and blending has to be on. */
    floor(s: Fjord) {
      wear(place, s); const { u } = place; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u('high'), 0); gl.uniform1f(u('shade'), Math.exp(-1.8 * s.lift) * (1 - .8 * s.veil)); gl.uniform4f(u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.drawArrays(gl.TRIANGLES, 0, FLOOR);
    },
    /** Frost, snow and what glitters: drawn last, with blending on and without writing depth. */
    mist(s: Fjord) {
      wear(mist, s); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); each(s, a => rime(gl, mist.u, false, a)); shatter(gl, mist.u, false, s.own.subarray(80, 92));
    },
  };
};
