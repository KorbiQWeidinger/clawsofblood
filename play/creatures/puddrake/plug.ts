/// <reference path="../../../creatures/puddrake/moves/pour.ts" />
// The water dragons on the page of the game: everything the browser has to know of Puddrake, Wavern and Tsunagon. Their side of
// the rules is game.blood beside this file, the creatures themselves are creatures/puddrake.
Plugs.add({
  family: 1,
  forms: [
    { key: 'puddrake', name: 'Puddrake', level: 1, unit: .30, large: 1, from: 'puddrake', stage: 0, soles: 1.35, sizes: [55000, 15600, 6800], walks: true, swims: true },
    { key: 'wavern', name: 'Wavern', level: 15, unit: .37, large: 1.35, from: 'puddrake', stage: 1, soles: 1.65, sizes: [67700, 19300, 8500] },
    { key: 'tsunagon', name: 'Tsunagon', level: 40, unit: .478, large: 1.8, from: 'puddrake', stage: 2, soles: 1.65, sizes: [96000, 29600, 12200], veil: true },
  ],
  looks: [['Blue', 0], ['Jade', 1], ['Lilac', 1], ['Abyss', 2], ['Pearl', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 2,
  way: { sparks: Plugs.shader(1, 2), count: 1400, threads: Plugs.shader(1, 3), many: 36, call: 'dragon.drop-shot', sky: false, strike: 'dragon.ring-wave', gone: Plugs.shader(1, 4), dust: 800 },
  moves: [
    { kind: 16, name: 'Drop Shot', place: 0, level: 1 }, { kind: 17, name: 'Wave Dash', place: 1, level: 1 },
    { kind: 18, name: 'Ring Wave', place: 2, level: 1 }, { kind: 20, name: 'Whirlpool', place: 2, level: 15, form: 4 },
    { kind: 19, name: 'Tide Jet', place: 3, level: 1 }, { kind: 21, name: 'Tsunami', place: 3, level: 40, form: 5 },
  ],
  cries: { 16: 'dragon.drop-shot', 17: 'dragon.wave-dash', 18: 'dragon.ring-wave', 19: 'dragon.tide-jet', 20: 'dragon.whirlpool', 21: 'dragon.tsunami' },
  breaks: 'dragon.ring-wave',
  // `BURSTS` in creatures/evolutions/wavern.blood and `FALLS` in tsunagon.blood.
  evolves: { 3: { step: 2, strike: [5, 'dragon.ring-wave'] }, 4: { step: 3, strike: [5.3, 'dragon.tsunami'] } },
  // Over the fire and below the lightning.
  layer: 1,
  // The water of all dragons lies over the picture. Its shader counts places from the soles of whoever throws it.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const POUR = 21, MOST = 12, at = room<Float32Array>(MOST * POUR * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const flood = program(shader(0), scene(shader(1))), { u } = flood;
    // Drawn once with nothing in it, so that the first water of a fight does not hold up the picture.
    gl.useProgram(flood.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return f => {
      const waters = x.play_waters(f.id, f.flock, f.others, f.me, at, MOST * POUR, whoseAt, MOST); if (!waters) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, waters * POUR).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, waters).slice(), lens = f.lens.slice();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(flood.p); gl.bindVertexArray(none); gl.uniform1f(u('clock'), f.clock % 1000); gl.uniform1f(u('scene'), 1);
      for (let i = 0; i < waters; i++) {
        const one = all.subarray(i * POUR, i * POUR + POUR), [px, py, pz, form, under] = one.subarray(16); for (let r = 0; r < 4; r++) lens[12 + r] = f.lens[r] * px + f.lens[4 + r] * py + f.lens[8 + r] * pz + f.lens[12 + r];
        gl.uniformMatrix4fv(u('lens'), false, lens); gl.uniform3f(u('eye'), -px, -py, -pz); gl.uniform4fv(u('kin'), dye(whose[i], form)); pour(gl, u, one.subarray(0, 16), under > 0, false);
      }
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
