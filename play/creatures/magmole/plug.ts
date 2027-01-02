// Magmole on the page of the game: everything the browser has to know of it. Its side of the rules is game.blood beside this
// file, the creature itself is creatures/magmole. Heat Wave and Eruption are the fire snakes': their plug draws their fires.
Plugs.add({
  family: 5,
  forms: [{ key: 'magmole', name: 'Magmole', level: 1, unit: 1, large: 1, from: 'magmole', stage: 0, soles: 0, sizes: [74500, 24700, 12000], veil: true, walks: true }],
  looks: [['Basalt', 0], ['Sand', 1], ['Violet', 1], ['Black with blue fire', 2], ['White and gold', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 3,
  // The owls' sparks, ribbons and departure: the mole has none of its own.
  way: { sparks: Plugs.shader(5, 6), count: 1300, threads: Plugs.shader(5, 7), many: 44, call: 'magmole.quake', gone: Plugs.shader(5, 8), dust: 500 },
  moves: [
    { kind: 80, name: 'Rock Toss', place: 0, level: 1, sign: Sign.at(38, 26, 10, 1.15, Sign.rock) + Sign.line('M6 50l12-9M14 58l12-10', 2.5) },
    { kind: 81, name: 'Burrow', place: 1, level: 1, sign: Sign.shape('M10 46C12 30 22 24 32 24s20 6 22 22z') + Sign.line('M4 46h56', 2.5) + Sign.line('M14 54h10M30 56h8M44 54h8', 2) + Sign.dot(14, 24, 3) + Sign.dot(50, 22, 2.5) + Sign.dot(32, 12, 2.5) },
    { kind: 82, name: 'Basalt Shell', place: 2, level: 10, sign: Sign.shape('M8 48C8 24 18 12 32 12s24 12 24 36z') + Sign.line('M32 12v36M20 17l-2 31M44 17l2 31M10 34h44', 1.8) + Sign.line('M6 54h52', 3) },
    { kind: 83, name: 'Quake', place: 3, level: 25, sign: Sign.shape('M4 36 22 32 28 38 34 30 42 36 60 32V44L46 48 38 44 30 52 20 46 4 50z') + Sign.line('M32 6v16M18 10l4 10M46 10l-4 10', 3) },
  ],
  borrows: [34, 35],
  cries: { 34: 'snake.wave', 35: 'snake.eruption', 80: 'magmole.toss', 81: 'magmole.burrow', 82: 'magmole.shell', 83: 'magmole.quake' },
  breaks: 'magmole.quake',
  // Beside the fires, under the lightning.
  layer: 1,
  // The stones, cracks and fires of all moles. The stones are solid, the cracks and fires are laid over them.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const ONE = 292, MOST = 12, LINES = 144, STONES = 1728, CRACKS = 576, LIGHTS = 4608, at = room<Float32Array>(MOST * ONE * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const [stones, cracks, lights] = [0, 2, 4].map(i => program(shader(i), scene(shader(i + 1))));
    // Drawn once with nothing in it, so that the first stones of a fight do not hold up the picture.
    for (const p of [stones, cracks, lights]) { gl.useProgram(p.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return f => {
      const n = x.play_molten(f.id, f.flock, f.others, f.me, at, MOST * ONE, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * ONE).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice();
      const each = (p: Paint, from: number, count: number, corners: number) => {
        const { u } = p;
        gl.useProgram(p.p); gl.uniform1f(u('now'), f.clock % 1000); gl.uniform1f(u('scene'), 1); gl.uniform2f(u('hill'), 0, 0);
        for (let i = 0; i < n; i++) {
          // Places count from the height of the ground the attack began on, so the eye stands as high above that.
          const one = all.subarray(i * ONE, i * ONE + ONE), many = one[count], high = one[2], lens = f.lens.slice(); if (!many) continue;
          for (let r = 0; r < 4; r++) lens[12 + r] -= lens[4 + r] * high;
          gl.uniformMatrix4fv(u('lens'), false, lens); gl.uniform3f(u('eye'), 0, high, 0); gl.uniform3f(u('world'), f.cam.x % 512, 0, f.cam.z % 512);
          gl.uniform4fv(u('kin'), dye(whose[i], one[3])); gl.uniform4fv(u('L'), one.subarray(from, from + LINES)); gl.drawArrays(gl.TRIANGLES, 0, corners * many);
        }
      };
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true); each(stones, 4 + LINES, 1, STONES); gl.depthMask(false);
      each(cracks, 4, 0, CRACKS); each(lights, 4, 0, LIGHTS);
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
