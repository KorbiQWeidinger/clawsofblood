/// <reference path="../../../creatures/preysicle/moves/rime.ts" />
// Preysicle, the ice mantis, on the page of the game: everything the browser has to know of it. Its side of the rules is
// game.blood beside this file, the creature itself is creatures/preysicle.
Plugs.add({
  family: 7,
  forms: [{ key: 'preysicle', name: 'Preysicle', level: 1, unit: .30, large: 1.2, from: 'preysicle', stage: 0, soles: 2.15, sizes: [11900, 7800, 4500], walks: true }],
  looks: [['Crimson', 0], ['Cobalt', 1], ['Moss', 1], ['Raven', 2], ['Pearl', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 4,
  // The Hoozap's lightning, sparks and ribbons: the mantis has no shaders of its own for coming into the world yet.
  way: { sparks: Plugs.shader(7, 4), count: 1300, threads: Plugs.shader(7, 5), many: 44, call: 'mantis.clear', gone: Plugs.shader(7, 6), dust: 500 },
  moves: [
    { kind: 112, name: 'Flying Sickle', place: 0, level: 1, sign: Sign.at(34, 30, 20, 1.15, Sign.blade) + Sign.line('M54 38a24 24 0 0 1-18 18M10 20A24 24 0 0 1 24 8', 2) },
    { kind: 116, name: 'Cold Grip', place: 0, level: 10, sign: Sign.round(6, 11, Sign.line('M0 9V-8M0-3l4-4M0-3l-4-4', 2, true), .9) + Sign.line('M12 12C2 24 2 40 12 52M52 12c10 12 10 28 0 40', 4) },
    { kind: 113, name: 'Decoy Step', place: 1, level: 1, sign: Sign.at(22, 32, 0, 1, Sign.shape('M0-22 10-2 6 20H-6L-10-2z', 1) + Sign.line('M0-22 10-2 6 20H-6L-10-2z', 1.6)) + Sign.at(44, 32, 0, 1, Sign.shape('M0-22 10-2 6 20H-6L-10-2z')) },
    { kind: 114, name: 'Frost Fan', place: 2, level: 1, sign: [-56, -28, 0, 28, 56].map(w => Sign.at(32 + Math.sin(w * Math.PI / 180) * 26, 52 - Math.cos(w * Math.PI / 180) * 26, w, .85, Sign.shard)).join('') + Sign.dot(32, 54, 3) },
    { kind: 117, name: 'Clear Ice', place: 2, level: 20, sign: Sign.shape('M32 6 54 19V45L32 58 10 45V19z', 1) + Sign.line('M32 6 54 19V45L32 58 10 45V19zM10 19l22 13 22-13M32 32V58', 2) + Sign.line('M18 32v8M24 38v5', 2, true) },
    { kind: 115, name: 'Twin Scythes', place: 3, level: 1, sign: Sign.at(26, 30, 0, 1, Sign.blade) + `<g transform="translate(64 0) scale(-1 1)">${Sign.at(26, 30, 0, 1, Sign.blade)}</g>` },
  ],
  cries: { 112: 'mantis.sickle', 113: 'mantis.decoy', 114: 'mantis.fan', 115: 'mantis.scythes', 116: 'mantis.grip', 117: 'mantis.clear' },
  breaks: 'mantis.decoy-breaks',
  // With the ice of the wolves.
  layer: 1,
  // The ice of all mantises: the solid pieces first, then the frost.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const RIMES = 34, MOST = 12, at = room<Float32Array>(MOST * RIMES * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const [ice, mist] = [0, 2].map(i => program(shader(i), scene(shader(i + 1))));
    // Drawn once with nothing in it, so that the first ice of a fight does not hold up the picture.
    for (const p of [ice, mist]) { gl.useProgram(p.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return f => {
      const n = x.play_rimes(f.id, f.flock, f.others, f.me, at, MOST * RIMES, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * RIMES).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice();
      const each = (p: Paint, solid: boolean) => {
        const { u } = p;
        gl.useProgram(p.p); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('clock'), f.clock % 1000); gl.uniform1f(u('thin'), .8 / f.high); gl.uniform1f(u('scene'), 1);
        for (let i = 0; i < n; i++) {
          const one = all.subarray(i * RIMES, i * RIMES + RIMES), copy = one.subarray(20, 32);
          gl.uniform3fv(u('tint'), dye(whose[i], 21).subarray(4, 7)); gl.uniform2fv(u('lie'), one.subarray(32, 34));
          if (copy[0]) shatter(gl, u, solid, copy); else rime(gl, u, solid, one.subarray(0, 20));
        }
      };
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // The pieces are solid, so they hide what is behind them.
      gl.depthMask(true); each(ice, true);
      gl.depthMask(false); each(mist, false);
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
