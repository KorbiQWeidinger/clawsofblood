// Draws what water.blood describes: the ground or the sea below the dragon, what its attacks throw, and the crystal to practise on.
// Used by the page of its moves. Water lies over the picture, so it is drawn last.

/** The module of the moves on this page, in base64, put into it by creatures/evolutions/bundle.blood. */
declare const MOVES_MODULE: string;

/** Everything for one picture. Places are in metres, seen from below the dragon. */
type Shore = {
  lens: Float32Array; eye: Vec3; kin: Float32Array; clock: number;
  /** The heights of the ground and of the sea, where the dragon is, which way the picture looks, how fast it swims there (0 if it does not), and metres to a unit of its mesh. */
  ground: number; sea: number; at: [x: number, z: number, turn: number]; swims: number; unit: number;
  /** What Attack.show and the page's crystal write, see show.blood. */
  attack: Float32Array; gem: Float32Array;
};

const Water = (gl: WebGL2RenderingContext, text: (half: number) => string) => {
  const [place, thrown, crystal, below] = [0, 2, 4, 6].map(i => programOf(gl, text(i), text(i + 1))), none = gl.createVertexArray();
  // Mirrored in water.blood: corners of the ground, and for each kind of attack its sheets as [what, around, along, how many of them].
  const PLACE = 96 * 56 * 6, DROPS = 260 * 6, GATHER = 46 * 6;
  const SHEETS: Record<number, [what: number, wide: number, long: number, many: number][]> = { 16: [[0, 20, 14, 3]], 17: [[3, 72, 16, 1]], 18: [[1, 120, 18, 1]], 19: [[2, 90, 14, 1]], 20: [[4, 96, 24, 1], [5, 36, 36, 1]], 21: [[6, 110, 40, 1]] };
  const wear = ({ p, u }: Program, s: Shore) => { gl.useProgram(p); gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform4fv(u('kin'), s.kin); gl.uniform1fv(u('A'), s.attack); };
  return {
    /** The crystal is solid: it comes before the sky. */
    solid(s: Shore) {
      if (s.gem[3] <= 0) return;
      wear(crystal, s); gl.uniform4fv(crystal.u('gem'), s.gem.subarray(0, 4)); gl.uniform4fv(crystal.u('state'), s.gem.subarray(4, 8)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 36);
    },
    /** Whether the camera is under water. Then this stands in for the sky. */
    deep: (s: Shore) => s.eye[1] < s.sea,
    /** `right`, `up` and `back` are those of the camera, `tan` what half the height of the picture is at one metre, `aspect` its width by its height. */
    under(s: Shore, l: Lens) {
      wear(below, s); const k = l.tan * l.aspect, m = new Float32Array(16); for (let i = 0; i < 3; i++) { m[i] = l.right[i] * k; m[4 + i] = l.up[i] * l.tan; m[8 + i] = -l.back[i] - l.up[i] * l.tan * l.raise; }
      gl.uniformMatrix4fv(below.u('back'), false, m); gl.uniform1f(below.u('high'), s.sea); gl.uniform4f(below.u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** Blending has to be on already. */
    clear(s: Shore) {
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const sea = s.sea > -900, high = sea ? s.sea : s.ground;
      if (!this.deep(s)) {
      wear(place, s);
      gl.uniform1i(place.u('wet'), Number(sea)); gl.uniform1f(place.u('high'), high); gl.uniform1f(place.u('wide'), 26 + Math.min(9, Math.max(0, -high))); gl.uniform4f(place.u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.uniform1f(place.u('there'), 1 - Math.min(1, Math.max(0, (-high - 5) / 6))); gl.uniform1f(place.u('speed'), s.swims); gl.uniform1f(place.u('unit'), high < -2 ? 1e-3 : s.unit / .3);
      gl.drawArrays(gl.TRIANGLES, 0, PLACE);
      }
      const kind = s.attack[0]; if (!SHEETS[kind]) return;
      wear(thrown, s); const { u } = thrown; gl.uniform1i(u('under'), Number(sea && s.attack[10] < s.sea));
      for (const [what, wide, long, many] of SHEETS[kind]) { gl.uniform1i(u('what'), what); gl.uniform2i(u('net_'), wide, long); gl.drawArraysInstanced(gl.TRIANGLES, 0, wide * long * 6, many); }
      gl.depthMask(false);
      if (s.attack[1] < s.attack[13]) { gl.uniform1i(u('what'), 9); gl.drawArrays(gl.TRIANGLES, 0, GATHER); }
      gl.uniform1i(u('what'), 8); gl.drawArrays(gl.TRIANGLES, 0, DROPS); gl.depthMask(true);
    },
  };
};
