/// <reference path="../../../creatures/coralray/moves/surf.ts" />
// Coralray on the page of the game: everything the browser has to know of it. Its side of the rules is game.blood beside this
// file, the creature itself is creatures/coralray.
Plugs.add({
  family: 4,
  forms: [{ key: 'coralray', name: 'Coralray', level: 1, unit: .30, large: 1, from: 'coralray', stage: 0, soles: .62, sizes: [55200, 21600, 8400], walks: true, swims: true }],
  looks: [['Blue', 0], ['Jade', 1], ['Lilac', 1], ['Abyss', 2], ['Pearl', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 2,
  way: { sparks: Plugs.shader(4, 2), count: 1300, threads: Plugs.shader(4, 3), many: 44, call: 'coralray.disc', gone: Plugs.shader(4, 4), dust: 500 },
  // Drop Shot, Ring Wave and Whirlpool are the water dragon's.
  moves: [
    { kind: 66, name: 'Skip Disc', place: 0, level: 10, sign: Sign.shape('M8 26a24 9 0 0 0 48 0 24 9 0 0 0-48 0z') + Sign.line('M20 25a12 3.5 0 0 0 24 0', 1.6) + Sign.line('M6 52q8-10 16 0 8-10 16 0 8-10 20 0', 2.5) },
    { kind: 64, name: 'Breach', place: 1, level: 1, sign: Sign.shape('M32 6C38 16 48 20 60 20 50 30 40 30 36 42H28C24 30 14 30 4 20 16 20 26 16 32 6z') + Sign.line('M14 56q9-8 18 0t18 0M30 42c0 4 1 6 4 8', 2.5) },
    { kind: 65, name: 'Undertow', place: 3, level: 1, sign: Sign.line('M6 14c26-6 44 2 44 16S34 46 30 38s8-10 10-4', 4, true) + Sign.line('M6 26c16-3 24 2 24 8M10 54q11-7 22 0t22 0', 2) },
  ],
  borrows: [16, 18, 20],
  cries: { 64: 'coralray.breach', 65: 'coralray.undertow', 66: 'coralray.disc' },
  breaks: 'dragon.ring-wave',
  layer: 1,
  // The water of its own three attacks, drawn as the dragons' is. Its shader counts places from the soles of whoever throws it.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const SURF = 20, MOST = 12, at = room<Float32Array>(MOST * SURF * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const flood = program(shader(0), scene(shader(1))), { u } = flood;
    // Drawn once with nothing in it, so that the first water of a fight does not hold up the picture.
    gl.useProgram(flood.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return f => {
      const n = x.play_surfs(f.id, f.flock, f.others, f.me, at, MOST * SURF, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * SURF).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice(), lens = f.lens.slice();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(flood.p); gl.bindVertexArray(none); gl.uniform1f(u('clock'), f.clock % 1000); gl.uniform1f(u('scene'), 1);
      for (let i = 0; i < n; i++) {
        const one = all.subarray(i * SURF, i * SURF + SURF), [px, py, pz, form] = one.subarray(16); for (let r = 0; r < 4; r++) lens[12 + r] = f.lens[r] * px + f.lens[4 + r] * py + f.lens[8 + r] * pz + f.lens[12 + r];
        gl.uniformMatrix4fv(u('lens'), false, lens); gl.uniform3f(u('eye'), -px, -py, -pz); gl.uniform4fv(u('kin'), dye(whose[i], form)); surge(gl, u, one.subarray(0, 16), false);
      }
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
