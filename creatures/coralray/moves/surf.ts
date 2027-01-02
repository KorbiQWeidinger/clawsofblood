// Draws what surf.blood describes: the splashes, the current and the disc of Coralray's own attacks. It comes after the water of the
// dragon, creatures/puddrake/moves/water.ts, in the same picture and with the same blending.

// For each attack its sheets as [what, around, along, how many of them], as they are numbered in surf.blood.
const SURF_SHEETS: Record<number, [what: number, wide: number, long: number, many: number][]> = { 64: [[1, 90, 5, 2], [0, 96, 14, 2], [2, 26, 20, 1]], 65: [[4, 48, 24, 1], [3, 72, 5, 6]], 66: [[6, 48, 5, 10], [5, 54, 12, 1]] };
/** Draws what one attack throws, for the page of the moves and for the game. The program of surf.blood has to be in use, with the lens, the eye, the clock and the colours in it, blending on and something without triangles of its own bound. `attack` is what Attack.show writes, `solid` whether its sheets hide what is behind them. */
const surge = (gl: WebGL2RenderingContext, u: (name: string) => WebGLUniformLocation | null, attack: Float32Array, solid: boolean) => {
  const DROPS = 300 * 6, GATHER = 46 * 6, sheets = SURF_SHEETS[attack[0]]; if (!sheets) return;
  gl.uniform1fv(u('A'), attack);
  gl.depthMask(solid);
  for (const [what, wide, long, many] of sheets) { gl.uniform1i(u('what'), what); gl.uniform2i(u('net_'), wide, long); gl.drawArraysInstanced(gl.TRIANGLES, 0, wide * long * 6, many); }
  gl.depthMask(false);
  if (attack[1] < attack[13]) { gl.uniform1i(u('what'), 9); gl.drawArrays(gl.TRIANGLES, 0, GATHER); }
  gl.uniform1i(u('what'), 8); gl.drawArrays(gl.TRIANGLES, 0, DROPS); gl.depthMask(solid);
};

const Surf = (gl: WebGL2RenderingContext, text: (half: number) => string) => {
  const thrown = programOf(gl, text(0), text(1)), none = gl.createVertexArray();
  return {
    clear(s: Shore) {
      if (!SURF_SHEETS[s.attack[0]]) return;
      const { p, u } = thrown; gl.useProgram(p); gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('clock'), s.clock); gl.uniform4fv(u('kin'), s.kin);
      surge(gl, u, s.attack, true);
    },
  };
};
