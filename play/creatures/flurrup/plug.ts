// The ice wolves on the page of the game: everything the browser has to know of Flurrup, Fenrime and Howlstice. Their side of
// the rules is game.blood beside this file, the creatures themselves are creatures/flurrup.
Plugs.add({
  family: 6,
  forms: [
    { key: 'flurrup', name: 'Flurrup', level: 1, unit: .28, large: 1, from: 'flurrup', stage: 0, soles: 1.30, sizes: [37500, 12500, 5100], walks: true, swims: true },
    { key: 'fenrime', name: 'Fenrime', level: 15, unit: .335, large: 1.3, from: 'flurrup', stage: 1, soles: 1.55, sizes: [43000, 14500, 6100], walks: true, swims: true },
    { key: 'howlstice', name: 'Howlstice', level: 40, unit: .365, large: 1.8, from: 'flurrup', stage: 2, soles: 1.75, sizes: [65000, 22600, 9600], walks: true, swims: true },
  ],
  looks: [['Plum', 0], ['Silver', 1], ['Dusk', 1], ['Night', 2], ['Snow', 3]].map(([name, rarity]) => ({ name: String(name), rarity: Number(rarity) })),
  element: 4,
  // The Hoozap's lightning, sparks and ribbons: the wolf has no shaders of its own for coming into the world yet.
  way: { sparks: Plugs.shader(6, 6), count: 1300, threads: Plugs.shader(6, 7), many: 44, call: 'wolf.frost-howl', gone: Plugs.shader(6, 8), dust: 500 },
  moves: [
    { kind: 96, name: 'Shard Volley', place: 0, level: 1, sign: Sign.at(17, 38, 30, .8, Sign.shard) + Sign.at(32, 30, 40, 1.1, Sign.shard) + Sign.at(50, 44, 45, .8, Sign.shard) },
    { kind: 97, name: 'Frost Lunge', place: 1, level: 1, sign: Sign.at(42, 28, 60, 1.15, Sign.shard) + Sign.line('M4 30h14M6 42h18M12 54h16', 2.5) },
    { kind: 101, name: 'Whiteout', place: 1, level: 40, form: 20, sign: Sign.round(6, 12, Sign.line('M0 10V-10M0-4l5-5M0-4l-5-5', 2.5, true)) + Sign.ring(28, 1.8, '3 6') },
    { kind: 98, name: 'Frost Howl', place: 2, level: 1, sign: Sign.shape('M10 50 24 18 30 26 40 10 42 24 34 32 46 34 38 42 26 42z') + Sign.line('M48 16a10 10 0 0 1 0 14M54 10a19 19 0 0 1 0 26', 2.5) },
    { kind: 100, name: 'Shard Ring', place: 2, level: 15, form: 19, sign: Sign.round(8, 19, Sign.shard, .5) + Sign.ring(10, 2) },
    { kind: 99, name: 'Glacier Bite', place: 3, level: 1, sign: Sign.shape('M6 10H58L50 16 46 32 40 17H36L32 26 28 17H24L18 32 14 16z') + Sign.shape('M10 56H54L48 50 44 38 38 50H26L20 38 16 50z') },
  ],
  cries: { 96: 'wolf.shard-volley', 97: 'wolf.frost-lunge', 98: 'wolf.frost-howl', 99: 'wolf.glacier-bite', 100: 'wolf.shard-ring', 101: 'wolf.whiteout' },
  breaks: 'wolf.glacier-bite',
  // `ICE_BREAKS` in creatures/evolutions/fenrime.blood and `SHATTERS` in howlstice.blood.
  evolves: { 18: { step: 7, strike: [4.7, 'wolf.glacier-bite'] }, 19: { step: 8, strike: [5.4, 'wolf.frost-howl'] } },
  // Over the fire and the water, under the lightning.
  layer: 1,
  // The ice of all wolves: solid crystals first, then the light and thin ice, then the flakes.
  attacks({ gl, x, program, shader, scene, room, dye }) {
    const ICE = 19, MOST = 12, at = room<Float32Array>(MOST * ICE * 4), whoseAt = room<Uint32Array>(MOST * 4), none = gl.createVertexArray();
    const [ice, sheet, flake] = [0, 2, 4].map(i => program(shader(i), scene(shader(i + 1))));
    // Mirrored in creatures/flurrup/moves/frost.ts: how many crystals each attack has, its sheets as [what, around, along], and its flakes.
    const CRYSTALS: Record<number, number> = { 96: 54, 97: 64, 98: 156, 99: 56 }, FLAKES = 300 * 6;
    const SHEETS: Record<number, [what: number, wide: number, long: number][]> = { 97: [[0, 8, 40]], 98: [[2, 96, 6], [1, 180, 8]], 100: [[3, 120, 4]] };
    // Drawn once with nothing in it, so that the first ice of a fight does not hold up the picture.
    for (const p of [ice, sheet, flake]) { gl.useProgram(p.p); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    return f => {
      const n = x.play_frosts(f.id, f.flock, f.others, f.me, at, MOST * ICE, whoseAt, MOST); if (!n) return;
      const all = new Float32Array(x.memory.buffer as ArrayBuffer, at, n * ICE).slice(), whose = new Uint32Array(x.memory.buffer, whoseAt, n).slice();
      const each = (p: Paint, draw: (attack: Float32Array) => void) => {
        const { u } = p;
        gl.useProgram(p.p); gl.uniformMatrix4fv(u('lens'), false, f.lens); gl.uniform3f(u('eye'), 0, 0, 0); gl.uniform1f(u('clock'), f.clock % 1000); gl.uniform1f(u('scene'), 1);
        for (let i = 0; i < n; i++) { const one = all.subarray(i * ICE, i * ICE + ICE); gl.uniform4fv(u('kin'), dye(whose[i], 18 + one[15])); gl.uniform3fv(u('body'), one.subarray(16, 19)); gl.uniform1fv(u('A'), one.subarray(0, 16)); draw(one); }
      };
      gl.bindVertexArray(none); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // The crystals are solid, so they hide what is behind them.
      gl.depthMask(true);
      each(ice, a => { const many = CRYSTALS[a[0]]; if (many) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, many); });
      gl.depthMask(false);
      each(sheet, a => { for (const [what, wide, long] of SHEETS[a[0]] ?? []) { gl.uniform1i(sheet.u('what'), what); gl.uniform2i(sheet.u('net_'), wide, long); gl.drawArrays(gl.TRIANGLES, 0, wide * long * 6); } });
      each(flake, () => gl.drawArrays(gl.TRIANGLES, 0, FLAKES));
      gl.bindVertexArray(null); gl.blendFunc(gl.ONE, gl.ONE);
    };
  },
});
