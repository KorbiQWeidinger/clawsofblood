/// <reference path="../../../creatures/joltlynx/moves/jolt.ts" />
// Joltlynx on the page of the game: everything the browser has to know of it. Its side of the rules is game.blood beside this
// file, the creature itself is creatures/joltlynx.
Plugs.add({
  family: 3,
  forms: [{ key: 'joltlynx', name: 'Joltlynx', level: 1, unit: .30, large: 1, from: 'joltlynx', stage: 0, soles: 1.5, sizes: [59400, 18000, 7100], walks: true }],
  looks: [['Gold', 0], ['Silver', 1], ['Ember', 1], ['Night', 2], ['Snow', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 1,
  way: { sparks: Plugs.shader(3, 2), count: 1300, threads: Plugs.shader(3, 3), many: 40, call: 'lynx.pounce', sky: false, strike: 'lynx.landing', lead: 0, gone: Plugs.shader(3, 4), dust: 500 },
  moves: [
    { kind: 48, name: 'Spark Claws', place: 0, level: 1, sign: Sign.at(18, 32, 20, 1.05, Sign.claw) + Sign.at(33, 32, 20, 1.2, Sign.claw) + Sign.at(48, 32, 20, 1.05, Sign.claw) },
    { kind: 50, name: 'Tail Orb', place: 0, level: 5, sign: Sign.dot(38, 26, 11) + Sign.ring(16, 1.8, '8 5', 38, 26) + Sign.line('M6 58c12 0 8-14 18-22', 4, true) + Sign.line('M52 42l6 6M56 18l5-3M30 8l-2-5', 2) },
    { kind: 49, name: 'Branch Pounce', place: 1, level: 1, sign: Sign.line('M8 50C14 22 34 10 50 26', 3, true) + Sign.shape('M56 36 40 31 52 19z') + Sign.line('M4 57h30', 4) + Sign.line('M20 57l6-7', 2) },
  ],
  borrows: [3, 4, 7, 8],
  cries: { 48: 'lynx.claws', 49: 'lynx.pounce', 50: 'lynx.orb' },
  breaks: 'lynx.orb-burst',
  layer: 2,
  // The lightning of every Joltlynx's own attacks, its ball before the light.
  attacks({ gl, x, program, shader, room, dye }) {
    const JOLT = 32, MOST = 12, at = room<Float32Array>(MOST * JOLT * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray(), went = new Set<number>();
    const charge = program(shader(0), shader(1).replace('void main(){', 'void bare_(){') + '\n// In the forest what is bright shines beyond its edge, so the light is weaker.\nvoid main(){ bare_(); o.rgb*=.5; }'), { u } = charge;
    // Drawn once with nothing in it, so that the first spark of a fight does not hold up the picture.
    gl.useProgram(charge.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return f => {
      const jolts = x.play_jolts(f.id, f.flock, f.others, f.me, at, MOST * JOLT, whoseAt, MOST); if (!jolts) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, jolts * JOLT).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, jolts).slice();
      gl.useProgram(charge.p); gl.bindVertexArray(none); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('clock'), f.clock % 1000); gl.uniform1f(u('thin'), .8 / f.high);
      for (let i = 0; i < jolts; i++) {
        const one = all.subarray(i * JOLT, i * JOLT + JOLT), ball = one.subarray(20); gl.uniform4fv(u('dye'), dye(whose[i], 9).subarray(20, 28));
        gl.blendFunc(gl.ONE, gl.ZERO); jolt(gl, u, null, ball, true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); jolt(gl, u, one.subarray(0, 20), ball, false);
        // It goes off when somebody comes close, long after it was thrown.
        const mark = whose[i] % 9973 * 100 + ball[3]; if (ball[0] && ball[10] < 0) went.delete(mark); else if (ball[0] && !went.has(mark)) { went.add(mark); window.Sound?.play('lynx.orb-burst', { metres: Math.hypot(ball[4], ball[5], ball[6]) }); }
      }
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
