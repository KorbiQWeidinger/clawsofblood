// The stone rams on the page of the game: everything the browser has to know of Pebbleat and Ramolith. Their side of the rules
// is game.blood beside this file, the creatures themselves are creatures/pebbleat.
Plugs.add({
  family: 8,
  forms: [
    // Their meshes stand on their soles, see `grounded` in play/kin.blood.
    { key: 'pebbleat', name: 'Pebbleat', level: 1, unit: 1, large: .75, from: 'pebbleat', stage: 0, soles: 0, sizes: [38500, 15200, 6400], veil: true, walks: true },
    { key: 'ramolith', name: 'Ramolith', level: 25, unit: 1, large: 1.5, from: 'pebbleat', stage: 1, soles: 0, sizes: [63200, 25800, 11500], veil: true, walks: true },
  ],
  looks: [['Slate', 0], ['Sandstone', 1], ['Jade', 1], ['Obsidian', 2], ['Marble', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 5,
  // The Hoozap's lightning comes into the world and leaves it: the ram has no shaders of its own for that.
  way: { sparks: Plugs.shader(8, 8), count: 1300, threads: Plugs.shader(8, 9), many: 44, call: 'ram.ring', gone: Plugs.shader(8, 10), dust: 500 },
  moves: [
    { kind: 133, name: 'Rock Toss', place: 0, level: 1, sign: Sign.at(38, 26, 10, 1.15, Sign.rock) + Sign.line('M6 50l12-9M14 58l12-10', 2.5) },
    { kind: 128, name: 'Canyon Charge', place: 1, level: 1, sign: Sign.shape('M26 44C24 20 40 10 52 18 62 26 56 40 46 38 40 36 42 28 48 30 48 24 38 24 37 33L38 48z') + Sign.line('M4 24h14M8 34h12M4 44h14', 2.5) + Sign.line('M6 56h52', 2) },
    { kind: 129, name: 'Stone Ring', place: 2, level: 1, sign: Sign.round(8, 21, Sign.rock, .42) + Sign.ring(10, 2) },
    { kind: 131, name: 'Rock Step', place: 2, level: 12, sign: Sign.shape('M18 58 22 22 42 20 46 58z') + Sign.line('M22 22l10 6 10-8M32 28l-1 30', 1.5) + Sign.line('M32 14V4M26 9l6-6 6 6', 2.5) + Sign.line('M6 58h52', 2.5) },
    { kind: 130, name: 'Horn Hammer', place: 3, level: 1, sign: Sign.shape('M10 28C8 12 26 6 34 18 38 26 32 34 24 31 20 29 21 24 25 24 22 18 17 22 18 30zM54 28C56 12 38 6 32 18z') + Sign.line('M32 38v10M20 42l6 8M44 42l-6 8', 2.5) + Sign.line('M10 57h44', 3) },
    { kind: 134, name: 'Quake', place: 3, level: 25, form: 25, sign: Sign.shape('M4 36 22 32 28 38 34 30 42 36 60 32V44L46 48 38 44 30 52 20 46 4 50z') + Sign.line('M32 6v16M18 10l4 10M46 10l-4 10', 3) },
    { kind: 132, name: 'Mountainfall', place: 3, level: 40, form: 25, sign: Sign.shape('M12 8H52L46 24 38 28 32 46 26 28 18 24z') + Sign.line('M22 8l6 16 4 20M42 8l-8 16', 1.5) + Sign.line('M10 34v10M54 34v10M8 57h48', 2.5) },
  ],
  cries: { 128: 'ram.charge', 129: 'ram.ring', 130: 'ram.hammer', 131: 'ram.step', 132: 'ram.fall', 133: 'magmole.toss', 134: 'magmole.quake' },
  breaks: 'ram.hammer',
  // `BREAKS` in creatures/evolutions/ramolith.blood.
  evolves: { 24: { step: 6, strike: [4.7, 'ram.fall'] } },
  layer: 1,
  // The stones of all rams: the rocks and rubble are solid, the cracks and lights are laid over the picture.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const ONE = 436, MOST = 12, LINES = 144, at = room<Float32Array>(MOST * ONE * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    // Mirrored in creatures/pebbleat/moves/moves.ts: the corners of one line of rocks or rubble, of cracks and of lights.
    const [rocks, rubble, cracks, lights] = [0, 2, 4, 6].map(i => program(shader(i), scene(shader(i + 1))));
    // Drawn once with nothing in it, so that the first stone of a fight does not hold up the picture.
    for (const p of [rocks, rubble, cracks, lights]) { gl.useProgram(p.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return f => {
      const n = x.play_stones(f.id, f.flock, f.others, f.me, at, MOST * ONE, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * ONE).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice();
      const each = (p: Paint, which: number, corners: number) => {
        const { u } = p;
        gl.useProgram(p.p); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('now'), f.clock % 1000); gl.uniform1f(u('scene'), 1); gl.uniform3f(u('world'), f.cam.x % 512, 0, f.cam.z % 512); gl.uniform2f(u('hill'), 0, 0);
        for (let i = 0; i < n; i++) {
          const one = all.subarray(i * ONE, i * ONE + ONE), many = one[which]; if (!many) continue;
          gl.uniform4fv(u('kin'), dye(whose[i], one[3])); gl.uniform4fv(u('L'), one.subarray(4 + which * LINES, 4 + which * LINES + LINES)); gl.drawArrays(gl.TRIANGLES, 0, corners * many);
        }
      };
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // The stones are solid, so they hide what is behind them.
      gl.depthMask(true);
      each(rubble, 1, 1728); each(rocks, 2, 1728);
      gl.depthMask(false);
      each(cracks, 0, 576); each(lights, 0, 4608);
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
