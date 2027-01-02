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
    { kind: 133, name: 'Rock Toss', place: 0, level: 1 }, { kind: 128, name: 'Canyon Charge', place: 1, level: 1 },
    { kind: 129, name: 'Stone Ring', place: 2, level: 1 }, { kind: 131, name: 'Rock Step', place: 2, level: 12 },
    { kind: 130, name: 'Horn Hammer', place: 3, level: 1 }, { kind: 134, name: 'Quake', place: 3, level: 25, form: 25 }, { kind: 132, name: 'Mountainfall', place: 3, level: 40, form: 25 },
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
