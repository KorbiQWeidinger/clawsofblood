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
    { kind: 16, name: 'Drop Shot', place: 0, level: 1, sign: Sign.at(36, 28, 45, 1.25, Sign.drop) + Sign.line('M8 46l9-8M16 56l10-9', 2) + Sign.at(13, 53, 45, .3, Sign.drop) },
    { kind: 17, name: 'Wave Dash', place: 1, level: 1, sign: Sign.shape('M6 50C8 24 26 10 46 14 56 16 58 26 51 30 48 22 38 24 36 32 34 42 44 48 58 50z') + Sign.line('M6 57q9-5 17 0t17 0 17 0', 2) },
    { kind: 18, name: 'Ring Wave', place: 2, level: 1, sign: Sign.at(32, 30, 0, .8, Sign.drop) + Sign.ring(20, 2.5) + Sign.ring(27, 1.5) },
    { kind: 20, name: 'Whirlpool', place: 2, level: 15, form: 4, sign: Sign.line('M32 32c0-5 8-5 8 2 0 9-16 9-16-3 0-14 26-14 26 4 0 20-38 19-38-5 0-15 14-22 24-22', 3.5, true) + Sign.dot(32, 32, 3) },
    { kind: 19, name: 'Tide Jet', place: 3, level: 1, sign: Sign.shape('M8 26 44 14Q56 20 56 32T44 50L8 38z') + Sign.line('M14 32h34M22 26l20-5M22 38l20 5', 1.6) + Sign.dot(58, 14, 2.5) + Sign.dot(59, 51, 2.5) },
    { kind: 21, name: 'Tsunami', place: 3, level: 40, form: 5, sign: Sign.shape('M4 54C4 22 22 6 42 8 56 10 60 22 54 30 50 20 38 20 34 32 32 42 42 52 60 54z') + Sign.shape('M12 54C14 36 20 26 26 22 22 34 26 46 34 54z', 1) + Sign.dot(58, 8, 2.5) + Sign.dot(50, 4, 1.8) },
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
