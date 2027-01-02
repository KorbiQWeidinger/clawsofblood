/// <reference path="../flock.ts" />
// Plays the trailer in Voltwood. Who is where at which moment is in the `.blood` files beside this one; here it is brought to the picture.
// It is calculated while it plays, so it is as sharp as the screen and the same on every device. The first press plays it again with sound, and after the end every press plays it again.
// With #hold in the address nothing moves by itself, and `window.trailer.at(seconds)` goes to a moment.
(() => {
  // Mirrored in root.blood.
  const HEAD = 56, STRUCK = 28, EACH = 88, ALL = 29, VIEW = HEAD + 2 * STRUCK + ALL * EACH, ENDS = 26, LYNX = 9;
  /** The forest's clock when it begins: chosen so that lightning crosses the sky as the animals come running, and when he strikes back. */
  const CLOCK = 297.34;
  const RED = [1, .05, .07] as const, hold = location.hash === '#hold';
  const cam: Forest.Camera = { x: 21, y: 12, z: -66, yaw: 0, pitch: 0, step };
  const seen = new Float32Array(4), dry = new Float32Array(2);
  let x: TrailerModule, id = 0n, v = new Float32Array(VIEW), many = 0, viewAt: At<Float32Array>, camAt: At<Float64Array>, birds: Flock;
  let time = 0, runs = false, shot = 0, shots = 1, clock = 0;
  let heard = false;
  let light: () => void, glow: () => void, over: () => void;

  const again = () => { if (id) x.trailer_end(id); id = x.trailer_open(); time = 0; if (window.voltwood) window.voltwood.clock = CLOCK; };
  function step(dt: number, now: number) {
    clock = now; if (!runs) { shot++; return; }
    // While it is heard the picture follows the sound, or a slow device would fall behind it.
    const second = window.Sound?.film('trailer', time < ENDS ? time : null) ?? null; if (second !== null) { heard = true; dt = Math.max(0, second - time); }
    if (time >= ENDS) return;
    const was = time; time = x.trailer_go(id, dt);
    // The lightning in the sky belongs to the film as well.
    if (second !== null) window.voltwood!.clock = clock = CLOCK + time;
    // By now the flock has taken the place of the lynx's full mesh.
    if (was < 11 && time >= 11) birds.ready(0, LYNX).catch(console.error);
  }

  const load = async (file: string) => { const m = (await WebAssembly.instantiate(await own(file), {})).instance.exports as unknown as BloodModule; m.__wasm_call_ctors?.(); return m; };
  const see = (w: number, h: number) => {
    // Until it begins, every place it will be filmed from is looked at in turn, so that all of them have grown.
    if (!runs && !hold) { shots = x.trailer_scout(shot % shots, w / h, h, viewAt, 28, camAt, 3); many = 0; } else many = x.trailer_see(id, w / h, h, viewAt, VIEW, camAt, 3);
    v = new Float32Array(x.memory.buffer, viewAt, VIEW).slice(); [cam.x, cam.y, cam.z] = new Float64Array(x.memory.buffer, camAt, 3);
    cam.yaw = Math.atan2(-v[24], v[26]); cam.pitch = Math.asin(Math.max(-1, Math.min(1, -v[25]))); dry.set(v.subarray(29, 31));
  };
  const lens = () => v.subarray(0, 16), body = (i: number) => v.subarray(HEAD + 2 * STRUCK + i * EACH, HEAD + 2 * STRUCK + (i + 1) * EACH);
  const everybody = (): InFlock[] => Array.from({ length: many }, (_, i) => {
    const b = body(i), [seed, form, whole, charge] = b.subarray(72, 76), who = b[87];
    // Whoever is hit comes apart in red, and whoever changes does so in his own light.
    return { seed, form, numbers: b.subarray(0, 72), me: who < 6, whole, tint: who === 4 ? RED : birds.tint(seed, form), burst: [b[76], b[77], b[78], b[79]] as const, charge };
  }).filter(b => b.whole > .01 && b.burst[0] < 1);

  const open = async ({ gl, small, Q }: Forest.Ground) => {
    x = await load('trailer.wasm') as TrailerModule; const room = <A>(bytes: number) => { const p = x.blood_alloc(bytes, 16) >>> 0; if (!p) throw Error('out of memory'); return p as At<A>; };
    viewAt = room(VIEW * 4); camAt = room(24); const TEXT = 65536, textAt = room<Uint8Array>(TEXT), text = (i: number) => { const n = x.trailer_shader(i, textAt, TEXT); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
    if (small) Q.detail = .5;
    const programs = Programs(gl), program = (a: string, b: string) => { const p = programs.make(a, b); programs.made(p, true); return p; };
    const [owl, lynx] = await Promise.all([load('hoozap.wasm'), load('joltlynx.wasm')]); birds = Flock(gl, [[0, owl], [LYNX, lynx]], small, load, text(14), text(15));
    const none = gl.createVertexArray(), full = text(6), air = program(text(8), text(9)), shade = program(text(10), text(11));
    const dark = program(full, '#version 300 es\nprecision mediump float; uniform vec4 how; out vec4 o; void main(){ o=how; }');
    // The shadow of something enormous that flies over: it lies on everything that has a depth, and ends in a slanting, uneven edge.
    const giant = program(full, `#version 300 es
      precision highp float; uniform sampler2D uDepth; uniform vec2 size, deep; uniform vec3 right, up, back, eye; uniform vec2 edge; out vec4 o;
      void main(){
        float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(d>=1.) discard;
        vec2 k=gl_FragCoord.xy/size*2.-1.; vec3 p=eye+(right*k.x+up*k.y-back)*(deep.y/(d*2.-1.+deep.x));
        float a=edge.x-p.x-.35*abs(p.z-4.)+1.1*sin(p.z*.5)+.5*sin(p.z*1.3+1.);
        o=vec4(vec3(1.-edge.y*smoothstep(-2.5,2.5,a)*smoothstep(52.,42.,a))+vec3(0.,0.,.03),1.);
      }`);
    const strikes = Plugs.of(0).attacks!({ gl, x: x as unknown as PlayModule, program, shader: n => text(Plugs.shader(0, n)), scene: f => f, room, dye: (seed, form) => birds.kin(seed, form), tint: (seed, form) => birds.tint(seed, form) });
    const nothing = new Float32Array(0);
    light = () => {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(shade.p); gl.uniformMatrix4fv(shade.u('lens'), false, lens()); gl.bindVertexArray(none);
      for (let i = 0; i < many; i++) { const b = body(i); if (b[86] < .01) continue; gl.uniform4fv(shade.u('spot'), b.subarray(80, 84)); gl.uniform4f(shade.u('lie'), b[84], b[85], b[86], 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.blendFunc(gl.ONE, gl.ONE); birds.light();
      if (v[49]) strikes({ id: 0n, flock: 0n, others: 0n, me: 0, lens: lens(), cam, clock: v[48], high: gl.drawingBufferHeight, strikes: Array.from({ length: v[49] }, (_, i) => ({ seed: 0, mine: true, shown: v.slice(HEAD + i * STRUCK, HEAD + (i + 1) * STRUCK) })), falls: [], targets: nothing });
      gl.useProgram(air.p); gl.uniformMatrix4fv(air.u('lens'), false, lens()); gl.uniform1f(air.u('time'), v[48]); gl.bindVertexArray(none);
      const sparks = (kind: number, count: number, at: ArrayLike<number>, u: number, way: ArrayLike<number>, k: number, tint: readonly number[]) => { gl.uniform1i(air.u('kind'), kind); gl.uniform4f(air.u('at'), at[0], at[1], at[2], u); gl.uniform4f(air.u('way'), way[0], way[1], way[2], k); gl.uniform3f(air.u('tint'), tint[0], tint[1], tint[2]); gl.drawArrays(gl.TRIANGLES, 0, count * 6); };
      // Red: what the beaten one was goes over to him. In waves, so that it flows.
      if (v[39] >= 0) for (let i = 0; i < 4; i++) { const u = v[39] - i * .22; if (u > 0 && u < 1.5) sparks(3, 150, [v[36], v[37] + .25 * (i % 2), v[38]], u, v.subarray(40, 43), .7, RED); }
      if (v[47] >= 0) sparks(5, 120, v.subarray(44, 47), v[47], [0, 1, 0], 1, birds.tint(0, 0));
      gl.disable(gl.BLEND);
    };
    glow = () => {
      if (v[33] < .01) return; const m = lens(); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(giant.p); gl.uniform1i(giant.u('uDepth'), 4); gl.uniform2f(giant.u('size'), gl.drawingBufferWidth, gl.drawingBufferHeight);
      // The third row of the lens says how near something is for each depth.
      gl.uniform2f(giant.u('deep'), m[2] * v[24] + m[6] * v[25] + m[10] * v[26], m[14]);
      gl.uniform3f(giant.u('right'), v[16] * v[19], v[17] * v[19], v[18] * v[19]); gl.uniform3f(giant.u('up'), v[20] * v[23], v[21] * v[23], v[22] * v[23]); gl.uniform3f(giant.u('back'), v[24], v[25], v[26]);
      gl.uniform3f(giant.u('eye'), cam.x - 21, cam.y - 9, cam.z + 72); gl.uniform2f(giant.u('edge'), v[32], v[33]); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE);
    };
    over = () => {
      const black = runs || hold ? v[28] : 1, flash = runs || hold ? v[31] * .13 : 0; if (black < .004 && flash < .004) return;
      const [r, g, b] = birds.tint(0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(dark.p); gl.uniform4f(dark.u('how'), (.5 + .5 * r) * flash, (.5 + .5 * g) * flash, (.5 + .5 * b) * flash, Math.max(black, flash * .5)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    };
    again(); await Promise.all([[0, 0], [24, 0], [13, 0], [5, 0], [0, LYNX]].map(([seed, form]) => birds.ready(seed, form)));
  };

  window.Flyer = {
    cam, seen, dry, open, view(U, w, h) { see(w, h); U.set(v.subarray(0, 16), 0); U.set(v.subarray(16, 28), 20); },
    solid: () => birds.solid(everybody(), clock), light: () => light(), glow: () => glow(), over: () => over(), lines: () => [`trailer    ${time.toFixed(2)} s`],
    ready() {
      // The forest's own music would play over it.
      window.Sound?.scene('film'); again(); runs = true;
      // Browsers allow sound only after a press. So the first one begins it again, to be heard, and after its end every one does.
      const press = () => { if (!heard && !window.Sound?.muted || time >= ENDS) again(); };
      document.getElementById('view')!.addEventListener('pointerdown', press); addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'Enter') press(); });
    },
  };
  window.trailer = { at(to) { again(); if (to) time = x.trailer_go(id, to); window.voltwood!.clock = clock = CLOCK + time; }, get time() { return time; }, ready: () => birds.settled() };
})();

interface Window { trailer?: { at(seconds: number): void; readonly time: number; /** Once every creature asked for so far has its full mesh. */ ready(): Promise<void> } }
