// The fire snakes on the page of the game: everything the browser has to know of Slizzle, Scorchiss and Infernaconda. Their side
// of the rules is game.blood beside this file, the creatures themselves are creatures/slizzle.
Plugs.add({
  family: 2,
  forms: [
    { key: 'slizzle', name: 'Slizzle', level: 1, unit: 1, large: .95, from: 'slizzle', stage: 0, soles: 0, sizes: [39000, 10000, 4000], veil: true, walks: true },
    { key: 'scorchiss', name: 'Scorchiss', level: 15, unit: 1, large: 1.26, from: 'slizzle', stage: 1, soles: 0, sizes: [41000, 10500, 4200], veil: true, walks: true },
    { key: 'infernaconda', name: 'Infernaconda', level: 40, unit: 1, large: 1.86, from: 'slizzle', stage: 2, soles: 0, sizes: [50000, 12500, 5000], veil: true, walks: true },
  ],
  looks: [['Ember', 0], ['Amber', 1], ['Violet', 1], ['Black with blue fire', 2], ['White and gold', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 3,
  way: { sparks: Plugs.shader(2, 2), count: 1500, threads: Plugs.shader(2, 3), many: 28, call: 'snake.spit', sky: false, strike: 'snake.eruption', gone: Plugs.shader(2, 4), dust: 900 },
  moves: [
    { kind: 32, name: 'Ember Spit', place: 0, level: 1 }, { kind: 37, name: 'Flame Breath', place: 0, level: 25, form: 7 },
    { kind: 33, name: 'Blaze Lunge', place: 1, level: 1 }, { kind: 36, name: 'Fire Portal', place: 1, level: 15, form: 7 },
    { kind: 34, name: 'Heat Wave', place: 2, level: 1 },
    { kind: 35, name: 'Eruption', place: 3, level: 1 }, { kind: 38, name: 'Meteor', place: 3, level: 40, form: 8 },
  ],
  cries: { 32: 'snake.spit', 33: 'snake.lunge', 34: 'snake.wave', 35: 'snake.eruption', 36: 'snake.portal', 37: 'snake.breath', 38: 'snake.meteor' },
  breaks: 'snake.wave',
  // `DOWN` in creatures/evolutions/scorchiss.blood and `ERUPTS` in infernaconda.blood.
  evolves: { 6: { step: 4, strike: [2.9, 'snake.portal'] }, 7: { step: 5, strike: [2.3, 'snake.eruption'] } },
  // Below the water and the lightning.
  layer: 0,
  // The fires of all snakes: flames lie over the picture, their light is added.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const FIRE = 146, MOST = 12, CORNERS = 4608, /** Mirrored in creatures/slizzle/moves/attack.blood. */ LIGHT = 12, GATE = 2, at = room<Float32Array>(MOST * FIRE * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray(), burn = program(shader(0), scene(shader(1))), { u } = burn;
    // Drawn once with nothing in it, so that the first fire of a fight does not hold up the picture.
    gl.useProgram(burn.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return f => {
      const fires = x.play_fires(f.id, f.flock, f.others, f.me, at, MOST * FIRE, whoseAt, MOST); if (!fires) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, fires * FIRE).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, fires).slice();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(burn.p); gl.bindVertexArray(none); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('now'), f.clock % 1000); gl.uniform1f(u('scene'), 1); gl.uniform3f(u('world'), f.cam.x % 512, 0, f.cam.z % 512);
      for (let i = 0; i < fires; i++) { const one = all.subarray(i * FIRE, i * FIRE + FIRE); gl.uniform4fv(u('kin'), dye(whose[i], one[1])); gl.uniform4fv(u('L'), one.subarray(2)); gl.drawArrays(gl.TRIANGLES, 0, CORNERS * one[0]); }
      // A ring of fire stands before the mist behind it, which is laid over the picture later and goes by how far away things are.
      const gates: number[] = []; for (let i = 0; i < fires; i++) for (let k = 0; k < all[i * FIRE]; k++) { const a = i * FIRE + 2 + k * LIGHT; if (all[a] === GATE) gates.push(...all.subarray(a, a + LIGHT)); }
      if (gates.length) {
        gl.colorMask(false, false, false, false); gl.depthMask(true); gl.uniform1f(u('firm'), .5);
        for (let i = 0; i < gates.length; i += FIRE - 2) { const some = gates.slice(i, i + FIRE - 2); gl.uniform4fv(u('L'), some); gl.drawArrays(gl.TRIANGLES, 0, CORNERS * some.length / LIGHT); }
        gl.uniform1f(u('firm'), 0); gl.depthMask(false); gl.colorMask(true, true, true, true);
      }
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
