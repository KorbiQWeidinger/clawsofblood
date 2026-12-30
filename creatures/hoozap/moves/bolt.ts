// Draws what bolt.blood describes: the bolt of a jump, its sparks, and the crystals to practise on. Used by the page of
// his moves and by the game, each with its own camera. Light is added to the picture, so it is drawn last.

/** Everything for one picture. Places are from the camera's middle point, `unit` is one metre there. */
type Strike = {
  lens: Float32Array; eye: Vec3; unit: number;
  /** What Attack.show writes, with its two places moved to where the camera's middle point is. */
  shown: Float32Array;
  /** The 28 numbers of hoozap_traits: his lightning has his own colour. */
  kin: Float32Array;
  /** What Target.show writes, for each. */
  targets: Float32Array;
  clock: number; high: number;
  /** How bright it may get: 1 on a plain page, less where the picture is lit and bleeds. */
  level: number;
};

const Bolt = (gl: WebGL2RenderingContext, p: WebGLProgram) => {
  const at: Record<string, WebGLUniformLocation | null> = {}, u = (n: string) => at[n] ??= gl.getUniformLocation(p, n);
  // Mirrored in bolt.blood: strands times pieces, sparks, the ring.
  const none = gl.createVertexArray(), BOLT = 18 * 72 * 6, SPARKS = 150 * 6, RING = 64 * 6;
  /** Blending has to be on already. Returns how many triangles it drew. */
  return (s: Strike) => {
    const [time, glow] = [s.shown[9], s.shown[10]], live = time > 0 && time < 1.2, count = s.targets.length / 8; if (!live && !count) return 0;
    let n = 0; const draw = (kind: number, v: number) => { gl.uniform1i(u('kind'), kind); gl.drawArrays(gl.TRIANGLES, 0, v); n += v / 3; };
    gl.useProgram(p); gl.bindVertexArray(none);
    // Light over light grows brighter, but never past white.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('unit'), s.unit);
    gl.uniform3fv(u('from'), s.shown.subarray(0, 3)); gl.uniform3fv(u('to'), s.shown.subarray(3, 6)); gl.uniform3fv(u('way'), s.shown.subarray(6, 9));
    gl.uniform4fv(u('dye'), s.kin.subarray(20, 28)); gl.uniform1f(u('snow'), s.kin[19]); gl.uniform1f(u('level'), s.level);
    const thin = 0.8 / s.high;
    if (live) { gl.uniform4f(u('now'), time, glow, s.shown[12], thin); if (glow > 0) draw(0, BOLT); draw(1, SPARKS); }
    for (let i = 0; i < count; i++) {
      const t = s.targets.subarray(i * 8, i * 8 + 8); gl.uniform4f(u('now'), s.clock + i * 1.7, 0, 0, thin); gl.uniform4fv(u('gem'), t.subarray(0, 4)); gl.uniform4fv(u('state'), t.subarray(4, 8));
      draw(2, 24); draw(3, RING);
    }
    gl.bindVertexArray(null); return n;
  };
};
