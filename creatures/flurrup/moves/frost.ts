// Draws what frost.blood describes: the snow or the water below the wolf, the ice, light and flakes of its attacks, and the crystal
// to practise on. Used by the page of its moves.

/** Everything for one picture. Places are in metres, seen from below the wolf. */
type Winter = {
  lens: Float32Array; eye: Vec3; kin: Float32Array; clock: number;
  /** The heights of the ground and of the water, where the wolf is, which way the picture looks, how fast it swims there, metres to a unit of its mesh, and how high its chest is, and how far it is hidden. */
  ground: number; sea: number; at: [x: number, z: number, turn: number]; swims: number; unit: number; chest: number; hidden: number;
  /** What Strikes.show and the page's crystal write, see show.blood. */
  attacks: Float32Array[]; gem: Float32Array;
};

const WolfIce = (gl: WebGL2RenderingContext, text: (half: number) => string) => {
  const [place, ice, sheet, flake, crystal] = [0, 2, 4, 6, 8].map(i => programOf(gl, text(i), text(i + 1))), none = gl.createVertexArray();
  // Mirrored in frost.blood: corners of the ground.
  const PLACE = 96 * 56 * 6;
  const wear = ({ p, u }: Program, s: Winter) => {
    gl.useProgram(p); gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform4fv(u('kin'), s.kin); gl.uniform3f(u('body'), 0, s.chest, 0);
  };
  return {
    /** What is solid comes before the sky. */
    solid(s: Winter) {
      gl.bindVertexArray(none);
      if (s.gem[3] > 0) { wear(crystal, s); gl.uniform4fv(crystal.u('gem'), s.gem.subarray(0, 4)); gl.uniform4fv(crystal.u('state'), s.gem.subarray(4, 8)); gl.uniform4fv(crystal.u('more'), s.gem.subarray(8, 12)); gl.drawArrays(gl.TRIANGLES, 0, 36); }
      wear(ice, s); for (const a of s.attacks) freeze(gl, ice.u, 'ice', a);
    },
    /** Blending has to be on already. */
    clear(s: Winter) {
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); wear(place, s);
      const sea = s.sea > -900, { u } = place;
      gl.uniform1i(u('wet'), Number(sea)); gl.uniform1f(u('high'), sea ? s.sea : s.ground); gl.uniform4f(u('at'), s.at[0], s.at[1], Math.sin(s.at[2]), Math.cos(s.at[2])); gl.uniform1f(u('speed'), s.swims); gl.uniform1f(u('unit'), Math.max(.05, s.unit / .3 * (1 - s.hidden))); gl.drawArrays(gl.TRIANGLES, 0, PLACE);
      gl.depthMask(false);
      wear(sheet, s); for (const a of s.attacks) freeze(gl, sheet.u, 'sheet', a);
      wear(flake, s); for (const a of s.attacks) freeze(gl, flake.u, 'flake', a);
      gl.depthMask(true);
    },
  };
};
