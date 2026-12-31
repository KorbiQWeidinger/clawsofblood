// Draws what bolt.blood describes: bolts and sparks, feathers, the shell of a shock, and the crystals to practise on. Used by the page of
// his moves and by the game, each with its own camera. Light is added to the picture, so it is drawn last.

/** Everything for one picture. Places are from the camera's middle point, `unit` is one metre there. */
type Strike = {
  lens: Float32Array; eye: Vec3; unit: number;
  /** What Attack.show writes for each attack, 28 numbers, with its three places moved to where the camera's middle point is. */
  shown: Float32Array;
  /** The 28 numbers of hoozap_traits: his lightning has his own colour. */
  kin: Float32Array;
  /** What Target.show writes, for each. */
  targets: Float32Array;
  clock: number; high: number;
  /** How bright it may get: 1 on a plain page, less where the picture is lit and bleeds. */
  level: number;
};

/** What each attack sounds like, by its number in the book.blood of its creature. */
const CRIES: Record<number, string> = { 1: 'hoozap.jump', 2: 'hoozap.volley', 3: 'hoozap.burst', 4: 'hoozap.bolt', 5: 'hoozap.feather', 6: 'hoozap.dive', 7: 'hoozap.shield', 8: 'hoozap.chain',
  48: 'lynx.claws', 49: 'lynx.pounce', 50: 'lynx.orb',
  16: 'dragon.drop-shot', 17: 'dragon.wave-dash', 18: 'dragon.ring-wave', 19: 'dragon.tide-jet', 20: 'dragon.whirlpool', 21: 'dragon.tsunami',
  32: 'snake.spit', 33: 'snake.lunge', 34: 'snake.wave', 35: 'snake.eruption', 36: 'snake.portal', 37: 'snake.breath', 38: 'snake.meteor',
  80: 'magmole.toss', 81: 'magmole.burrow', 82: 'magmole.shell', 83: 'magmole.quake',
  128: 'ram.charge', 129: 'ram.ring', 130: 'ram.hammer', 131: 'ram.step', 132: 'ram.fall',
  144: 'scorpyst.beam', 145: 'scorpyst.dart', 146: 'scorpyst.burst', 147: 'scorpyst.spike', 148: 'scorpyst.guard' };
const cry = (kind: number, how?: { metres: number }) => { const name = CRIES[kind]; if (name) window.Sound?.play(name, how); };

const Bolt = (gl: WebGL2RenderingContext, p: WebGLProgram) => {
  const at: Record<string, WebGLUniformLocation | null> = {}, u = (n: string) => at[n] ??= gl.getUniformLocation(p, n);
  // Mirrored in bolt.blood: strands times pieces, sparks, the ring; six feathers and their trails; rings and rays of a shock, its shell; the arcs of a charge.
  const none = gl.createVertexArray(), BOLT = 18 * 72 * 6, SPARKS = 150 * 6, RING = 64 * 6, FEATHERS = 60 * 6, TRAILS = 288 * 6, RINGS = 576 * 6, SHELL = 512 * 6, ARCS = 224 * 6, FEATHER = 48 * 6, STATIC = 340 * 6, CONE = 480 * 6, WAKE = 320 * 6, CROWN = 332 * 6, LINK = 349 * 6;
  /** Blending has to be on already. Returns how many triangles it drew. */
  return (s: Strike) => {
    const count = s.targets.length / 9, many = s.shown.length / 28; if (!many && !count) return 0;
    let n = 0; const draw = (kind: number, v: number) => { gl.uniform1i(u('kind'), kind); gl.drawArrays(gl.TRIANGLES, 0, v); n += v / 3; };
    gl.useProgram(p); gl.bindVertexArray(none);
    // Light over light grows brighter, but never past white.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.uniformMatrix4fv(u('lens'), false, s.lens); gl.uniform3fv(u('eye'), s.eye); gl.uniform1f(u('unit'), s.unit);
    gl.uniform4fv(u('dye'), s.kin.subarray(20, 28)); gl.uniform1f(u('snow'), s.kin[19]); gl.uniform1f(u('level'), s.level);
    const thin = 0.8 / s.high;
    for (let i = 0; i < many; i++) {
      const a = s.shown.subarray(i * 28, i * 28 + 28), [time, glow, , mark] = a.subarray(9), [kind, ends, flies] = a.subarray(16);
      gl.uniform3fv(u('from'), a.subarray(0, 3)); gl.uniform3fv(u('to'), a.subarray(3, 6)); gl.uniform3fv(u('way'), a.subarray(6, 9)); gl.uniform1f(u('big'), kind === 4 ? 2.4 : 1);
      gl.uniform4f(u('more'), ends, flies, a[21], a[20]);
      // Lightning from the sky is the bolt of a jump that has just arrived.
      const t = kind === 4 ? time - .42 + .36 : time; gl.uniform4f(u('now'), t, glow, mark, thin);
      if (kind > 2 && time < 1 && a[20] > 0) { gl.uniform3fv(u('from'), a.subarray(24, 27)); draw(8, ARCS); gl.uniform3fv(u('from'), a.subarray(0, 3)); }
      if (kind === 1 && time < 1.2 || kind === 4 && glow > 0) { if (glow > 0) draw(0, BOLT); draw(1, SPARKS); }
      if (kind === 2) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); draw(4, FEATHERS); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); draw(5, TRAILS); }
      if (kind === 5) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); draw(20, FEATHER); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); draw(21, STATIC); }
      // A dive: the cone around him, what he leaves along his way, and where he ends a crown of bolts and a shell.
      if (kind === 6 && glow > 0) {
        gl.uniform4f(u('gem'), a[24], a[25], a[26], a[22]); gl.uniform4f(u('state'), ends / 63, flies, 0, 0);
        if (a[22] < .09) draw(30, CONE); draw(31, WAKE);
        if (a[22] > 0) { draw(32, CROWN); gl.uniform3fv(u('from'), a.subarray(3, 6)); gl.uniform4f(u('now'), time, Math.exp(-a[22] * 5), mark, thin); draw(7, SHELL); draw(6, RINGS); }
      }
      if (kind === 3 && glow > 0) { draw(7, SHELL); draw(6, RINGS); }
      if (kind === 8 && a[23] >= 0) { gl.uniform4f(u('more'), a[22], a[23], ends, 0); draw(50, LINK); }
      // The shell of a shield while it stands, and what it throws back: a[17] are the seconds since then, below 0 when it does not.
      if (kind === 40 && glow > 0) { draw(40, 4800); draw(41, 1200); }
      if (kind === 40 && ends >= 0) { draw(42, 4800); draw(43, 2160); }
      // Where lightning comes down a small shell bursts as well.
      if (kind === 4 && t > .36) { const x = t - .36; gl.uniform3fv(u('from'), a.subarray(3, 6)); gl.uniform4f(u('now'), time, Math.exp(-x * 5), mark, thin); gl.uniform4f(u('more'), 0, 0, 3.4 * (1 - Math.exp(-x * 11)), 0); draw(7, SHELL); draw(6, RINGS); }
    }
    for (let i = 0; i < count; i++) {
      const t = s.targets.subarray(i * 9, i * 9 + 9); gl.uniform4f(u('now'), s.clock + i * 1.7, 0, 0, thin); gl.uniform4fv(u('gem'), t.subarray(0, 4)); gl.uniform4fv(u('state'), t.subarray(4, 8));
      draw(2, 24); draw(3, RING);
    }
    gl.bindVertexArray(null); return n;
  };
};
