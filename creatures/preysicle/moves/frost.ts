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
  const FLOOR = 96 * 40 * 6, SICKLE = 112, FAN = 114, SCYTHES = 115, GRIP = 116, CLEAR = 117;
  // Mirrored in frost.blood: for each attack its parts, and how many corners each has.
  const SOLID: Record<number, [what: number, corners: number][]> = { [SICKLE]: [[0, 16 * 24]], [FAN]: [[1, 230 * 54]], [SCYTHES]: [[4, 34 * 54]], [GRIP]: [[2, 26 * 54 + 8 * 180], [4, 34 * 54]] };
  const SOFT: Record<number, [what: number, corners: number]> = { [SICKLE]: [0, 138 * 6], [SCYTHES]: [1, 200 * 6], [FAN]: [2, 270 * 6], [GRIP]: [3, 66 * 6], [CLEAR]: [5, 132 * 6] };
  const PIECES = 96 * 54, LEFT = 176 * 6, GROUND = 64 * 8 * 6;
  const wear = ({ p, u }: Program, s: Fjord) => { gl.useProgram(p); gl.bindVertexArray(none); gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform1f(u('thin'), .8 / s.high); gl.uniform3fv(u('tint'), s.kin.subarray(4, 7)); gl.uniform1fv(u('C'), s.own.subarray(80, 92)); };
  const draw = ({ u }: Program, what: number, corners: number) => { gl.uniform1i(u('what'), what); gl.drawArrays(gl.TRIANGLES, 0, corners); };
  const each = (s: Fjord, part: (a: Float32Array) => void) => { for (const i of [0, 20, 40, 60]) { const a = s.own.subarray(i, i + 20); if (a[0]) part(a); } };
  return {
    /** What is solid. Depth is written, blending is off. */
    solid(s: Fjord) {
      wear(ice, s); each(s, a => { gl.uniform1fv(ice.u('S'), a); for (const [what, corners] of SOLID[a[0]] ?? []) draw(ice, what, corners); });
      if (s.own[80] && s.own[82] >= 0) draw(ice, 3, PIECES);
    },
    /** The ground of the page. It fades out toward its edge, so it comes after the sky, and blending has to be on. */
    floor(s: Fjord) {
      wear(place, s); const { u } = place; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u('high'), 0); gl.uniform1f(u('shade'), Math.exp(-1.8 * s.lift) * (1 - .8 * s.veil)); gl.uniform4f(u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.drawArrays(gl.TRIANGLES, 0, FLOOR);
    },
    /** Frost, snow and what glitters: drawn last, with blending on and without writing depth. */
    mist(s: Fjord) {
      wear(mist, s); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      each(s, a => { if (a[0] !== FAN && a[0] !== GRIP) return; gl.uniform1fv(mist.u('S'), a); draw(mist, 6, GROUND); });
      each(s, a => { const it = SOFT[a[0]]; if (!it) return; gl.uniform1fv(mist.u('S'), a); draw(mist, ...it); });
      if (s.own[80]) { gl.uniform1fv(mist.u('S'), new Float32Array(20)); draw(mist, 4, LEFT); }
    },
  };
};
