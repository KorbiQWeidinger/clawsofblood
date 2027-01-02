// The crystal scorpions on the page of the game: everything the browser has to know of Scorpyst and Scorpeak. Their side of
// the rules is game.blood beside this file, the creatures themselves are creatures/scorpyst.
Plugs.add({
  family: 9,
  forms: [
    { key: 'scorpyst', name: 'Scorpyst', level: 1, unit: 1, large: 1, from: 'scorpyst', stage: 0, soles: 0, sizes: [49500, 13200, 6000], walks: true },
    { key: 'scorpeak', name: 'Scorpeak', level: 20, unit: 1, large: 1.5, from: 'scorpyst', stage: 1, soles: 0, sizes: [59200, 16600, 7700], walks: true },
  ],
  looks: [['Amethyst', 0], ['Rose Quartz', 1], ['Emerald', 1], ['Citrine', 2], ['Marble', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 5,
  // The Hoozap's sparks, ribbons and departure: the scorpion has none of its own.
  way: { sparks: Plugs.shader(9, 4), count: 1300, threads: Plugs.shader(9, 5), many: 44, call: 'scorpyst.burst', gone: Plugs.shader(9, 6), dust: 500 },
  moves: [
    { kind: 144, name: 'Prism Beam', place: 0, level: 1, sign: Sign.shape('M18 14 32 38H4z') + Sign.line('M26 27 60 12M27 31 62 28M28 35l33 9', 3) + Sign.line('M4 14l9 10', 2, true) },
    { kind: 145, name: 'Wall Dart', place: 1, level: 1, sign: Sign.line('M8 4v56', 5) + Sign.shape('M60 32 38 20V27H16V37H38V44z') + Sign.line('M14 20l8-5M14 44l8 5', 2) },
    { kind: 146, name: 'Geode Burst', place: 2, level: 1, sign: Sign.round(8, 17, Sign.shard, .62) + Sign.star(6, 5, 9) },
    { kind: 148, name: 'Geode Guard', place: 2, level: 10, form: 27, sign: Sign.shape('M32 6 54 16 50 44 32 58 14 44 10 16z', 1) + Sign.line('M32 6 54 16 50 44 32 58 14 44 10 16z', 2) + Sign.at(32, 34, 0, .9, Sign.shard) },
    { kind: 147, name: 'Tail Spike', place: 3, level: 1, sign: Sign.line('M8 56C30 60 44 48 42 30 41 20 32 14 24 18', 6, true) + Sign.shape('M26 10 6 30 30 26z') + Sign.line('M20 52l4 8M34 46l7 6M42 32l8 2', 2) },
  ],
  cries: { 144: 'scorpyst.beam', 145: 'scorpyst.dart', 146: 'scorpyst.burst', 147: 'scorpyst.spike', 148: 'scorpyst.guard' },
  breaks: 'scorpyst.burst',
  // `BREAK` in creatures/evolutions/geode.blood.
  evolves: { 27: { step: 9, strike: [4.7, 'scorpyst.burst'] } },
  // Over the fire and the water, under the lightning.
  layer: 1,
  // The light of all scorpions' attacks: their crystals are solid and come first, then the light.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const GEODE = 292, MOST = 10, at = room<Float32Array>(MOST * GEODE * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const gems = program(shader(0), scene(shader(1))), lights = program(shader(2), shader(3));
    // Drawn once with nothing in it, so that the first attack of a fight does not hold up the picture.
    for (const p of [gems, lights]) { gl.useProgram(p.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return f => {
      const n = x.play_geodes(f.id, f.flock, f.others, f.me, at, MOST * GEODE, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * GEODE).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice();
      // `count` says where in an attack's numbers how many lines there are, `from` where they begin.
      const each = (p: Paint, count: number, from: number, corners: number) => {
        const { u } = p;
        gl.useProgram(p.p); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('now'), f.clock % 1000);
        if (p === gems) gl.uniform1f(u('scene'), 1);
        for (let i = 0; i < n; i++) {
          const one = all.subarray(i * GEODE, i * GEODE + GEODE); if (!one[count]) continue;
          gl.uniform4fv(u('kin'), dye(whose[i], 27 + one[2])); gl.uniform4fv(u('L'), one.subarray(from, from + 144)); gl.drawArrays(gl.TRIANGLES, 0, corners * one[count]);
        }
      };
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true); each(gems, 1, 148, 1080);
      gl.depthMask(false); each(lights, 0, 4, 2304);
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
