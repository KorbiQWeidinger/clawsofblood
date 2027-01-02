/// <reference path="../../../creatures/hoozap/moves/bolt.ts" />
// The owls on the page of the game: everything the browser has to know of Hoozap, Hoovolt and Thunderhoo. Their side of the rules
// is game.blood beside this file, the creatures themselves are creatures/hoozap, creatures/hoovolt and creatures/thunderhoo.
Plugs.add({
  family: 0,
  forms: [
    { key: 'hoozap', name: 'Hoozap', level: 1, unit: .30, large: 1, from: 'hoozap', stage: 0, soles: 1.36, sizes: [98000, 25000, 9000], unsorted: true },
    { key: 'hoovolt', name: 'Hoovolt', level: 15, unit: .34, large: 1.33, from: 'hoovolt', stage: 0, soles: 2.06, sizes: [105000, 27000, 10700] },
    { key: 'thunderhoo', name: 'Thunderhoo', level: 40, unit: .56, large: 1.96, from: 'thunderhoo', stage: 0, soles: 1.29, sizes: [128000, 39500, 15800], veil: true },
  ],
  looks: LOOK_NAMES.map((name, i) => ({ name, rarity: rarityOf(i) })),
  element: 1,
  way: { sparks: Plugs.shader(0, 2), count: 1300, threads: Plugs.shader(0, 3), many: 44, call: 'hoozap.hello', gone: Plugs.shader(0, 4), dust: 500 },
  moves: [
    { kind: 2, name: 'Feather Volley', place: 0, level: 1, sign: Sign.at(16, 38, -32, .85, Sign.feather) + Sign.at(48, 38, 32, .85, Sign.feather) + Sign.at(32, 30, 0, 1.1, Sign.feather) },
    { kind: 5, name: 'Static Feather', place: 0, level: 5, sign: Sign.at(32, 32, 35, 1.35, Sign.feather) + Sign.line('M10 20l7 3-4 5 8 3M54 42l-7-2 3 6-8 1', 2) },
    { kind: 1, name: 'Thunder Jump', place: 1, level: 1, sign: Sign.at(33, 30, 42, 1.25, Sign.bolt) + Sign.line('M6 40l10-7M12 54l11-9M26 58l8-7', 2) + Sign.dot(9, 55, 3) },
    { kind: 6, name: 'Storm Dive', place: 1, level: 10, sign: Sign.at(34, 26, 200, 1.1, Sign.bolt) + Sign.line('M18 8v16M50 6v14', 2) + Sign.line('M10 54q11-7 22 0t22 0', 2.5) },
    { kind: 3, name: 'Storm Burst', place: 2, level: 1, sign: Sign.star(8, 8, 20) + Sign.ring(23, 2) + Sign.ring(29, 1.2, '7 5') },
    { kind: 7, name: 'Static Shield', place: 2, level: 20, sign: Sign.shape('M32 6 54 14V32C54 46 44 54 32 59 20 54 10 46 10 32V14z', 1) + Sign.line('M32 6 54 14V32C54 46 44 54 32 59 20 54 10 46 10 32V14z', 2) + Sign.at(32, 32, 0, .85, Sign.bolt) },
    { kind: 4, name: 'Lightning Strike', place: 3, level: 1, sign: Sign.cloud + Sign.at(32, 40, 6, .95, Sign.bolt) },
    { kind: 8, name: 'Chain Lightning', place: 3, level: 30, sign: Sign.line('M8 16 20 26 16 32 32 30 28 40 44 38 40 46 56 50', 3.5, true) + Sign.ring(6, 2, '', 8, 15) + Sign.ring(6, 2, '', 32, 32) + Sign.ring(6, 2, '', 56, 50) },
  ],
  cries: CRIES,
  breaks: 'hoozap.jump',
  // `STRIKE` in creatures/evolutions/hoovolt.blood and `STRUCK` in thunderhoo.blood. In both they hang in the air.
  evolves: {
    0: { step: 0, strike: [5.55, 'forest.thunder'], hangs: m => m[108] - m[3] },
    1: { step: 1, strike: [3.2, 'forest.thunder'], hangs: () => .71 },
  },
  // The same as `zap` in creatures/hoozap/look/shaders.blood does with the cyan of their lightning.
  tint: kin => { const [r, g, b] = [.10, .72, .92]; return [0, 1, 2].map(i => Math.min(1, Math.max(0, r + (g - r) * kin[20 + i] + (b - r) * kin[24 + i]))) as Vec3; },
  // The same steps as `core` there, brought to full strength.
  dawn: kin => {
    const plain = [.05, .55, 1], gold = [1, .62, .14], shine = plain.map((_, k) => { const own = plain[0] + (plain[1] - plain[0]) * kin[20 + k] + (plain[2] - plain[0]) * kin[24 + k]; return Math.max(0, own + (gold[k] - own) * kin[19]); }), full = Math.max(...shine);
    return shine.map(v => v / full) as Vec3;
  },
  // From afar only the long ears, look 2, can be told from the others; number 24 has them.
  afar: look => look === 2 ? 24 : 0,
  sways: .35,
  crackles: true,
  // Over the fires and the water.
  layer: 3,
  // The lightning and the feathers of their attacks, whoever has one of them, the lightning that strikes an owl that is beaten, and the crystals to practise on.
  attacks({ gl, program, shader, dye }) {
    const strike = Bolt(gl, program(shader(0), shader(1)).p), BOOK = 16, NONE: Float32Array = new Float32Array(0);
    return f => {
      const flash = (shown: Float32Array, seed: number, targets = NONE) => strike({ lens: f.lens, eye: [0, 0, 0], unit: 1, shown, targets, kin: dye(seed, 0), clock: f.clock % 1000, high: f.high, level: .5 });
      const mine = f.strikes.filter(s => s.shown[16] < BOOK);
      for (const s of mine) if (!s.mine) flash(s.shown, s.seed);
      for (const { seed, form, since, at: [a, b, c] } of f.falls) if (since < 1.1 && form < 3) flash(new Float32Array([a + 1.5, b + 13, c - 1, a, b, c, 0, -1, 0, since + .1, Math.max(0, 1 - since / .8), 1, seed % 997, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, a, b, c, 0]), seed);
      for (const s of mine) if (s.mine) flash(s.shown, s.seed);
      flash(NONE, f.me, f.targets); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
  // The shell of the eggs and its paint come from creatures/hoozap/egg.blood.
  eggs({ gl, program, tint }, module) {
    const x = module as HoozapModule, MOST = 32000, TEXT = 65536, room = <A>(bytes: number) => { const p = x.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    const textAt = room<Uint8Array>(TEXT), text = (i: number) => { const n = x.hoozap_shader(i, textAt, TEXT); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    const { p, u } = program(text(5), text(6)), at = room<Float32Array>(MOST * 4), corners = x.hoozap_egg(at, MOST); if (!corners) throw Error('the egg does not fit');
    const shell = gl.createVertexArray(); gl.bindVertexArray(shell); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, at, corners * 9), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null);
    x.blood_free(at, MOST * 4); x.blood_free(textAt, TEXT);
    return (eggs, lens, clock) => {
      gl.useProgram(p); gl.bindVertexArray(shell); gl.uniformMatrix4fv(u('lens'), false, lens); gl.uniform1f(u('clock'), clock % 1000);
      for (const e of eggs) { gl.uniform4fv(u('at'), e.at); gl.uniform2f(u('egg'), e.turn, e.age); gl.uniform3f(u('tint'), ...tint(e.seed, 0)); gl.drawArrays(gl.TRIANGLES, 0, corners); }
      gl.bindVertexArray(null); return eggs.length * corners / 3;
    };
  },
});
