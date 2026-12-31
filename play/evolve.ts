// The player evolves in the middle of the game: he stops where he is, the camera goes round to his front, and one form turns
// into the other as on the page of the evolutions. What happens when is calculated in creatures/evolutions, one file for each
// step; here his two bodies move as they do in the game (`play_evolve` in root.blood), and the light around him is brought to
// his place. Everything is loaded and drawn with once before it begins, so that no picture has to wait.

/** The form he comes from, which step of creatures/evolutions that is, and the seconds since it began. */
type Evolving = { form: number; step: number; t: number };

const Evolve = (gl: WebGL2RenderingContext, birds: Flock, load: (file: string) => Promise<BloodModule>, /** How high his middle is above his soles now, in metres, for those who stand on the ground. */ stands: () => number) => {
  /** The step in creatures/evolutions/evolutions.blood with which a form becomes the next one. */
  const STEPS: Record<number, number> = { 0: 0, 1: 1, 3: 2, 4: 3, 6: 4, 7: 5, 18: 7, 19: 8, 24: 6, 27: 9 }, stepOf = (form: number) => STEPS[form];
  /** From this step on it is no owl. A snake has the numbers of `play_limbs`. */
  const STANDS = 2, snake = (step: number) => step === 4 || step === 5;
  /** Where what stands around him is ice that shines from within: it is dimmed as light is. */
  const FROZEN = [7, 8];
  const MOMENT = 136, STANCE = 48, COMES = .9, GOES = .8, TAN = .21333, NONE = gl.createVertexArray();
  /** When it is heard, in seconds, by step: `STRIKE` in creatures/evolutions/hoovolt.blood, `STRUCK` in thunderhoo.blood, `DOWN` in scorchiss.blood, `ERUPTS` in infernaconda.blood, `BURSTS` in wavern.blood, `FALLS` in tsunagon.blood, `ICE_BREAKS` in fenrime.blood, `SHATTERS` in howlstice.blood. */
  const STRIKES: Record<number, readonly [number, string]> = { 0: [5.55, 'forest.thunder'], 1: [3.2, 'forest.thunder'], 2: [5, 'dragon.ring-wave'], 3: [5.3, 'dragon.tsunami'], 4: [2.9, 'snake.portal'], 5: [2.3, 'snake.eruption'], 7: [4.7, 'mantis.decoy-breaks'], 8: [5.4, 'wolf.frost-howl'] };
  // The page of the evolutions shows light as it comes out of the shaders. In the forest what is bright shines beyond its edge,
  // so there the same light has to be weaker, as `level` in creatures/hoozap/moves/bolt.blood.
  const dimmed = (code: string, dim: string) => `${code.replace('void main(){', 'void bright_(){')}\nvoid main(){ bright_(); ${dim} }`;
  type Pass = { pass: number; corners: number; p: Paint };
  const programs = Programs(gl);
  let x: EvolutionsModule | null = null, asked = false, at: At<Float32Array>, textAt: At<Uint8Array>, wrap: [string, string] = ['', ''], now: Evolving | null = null, m = new Float32Array(MOMENT), struck = false, made = false, warmed = 0, latest = 0;
  const passes: Pass[][] = [];
  const text = (id: number) => { const n = x!.evolutions_shader(id, textAt, 65536); return new TextDecoder().decode(new Uint8Array(x!.memory.buffer, textAt, n)); };
  const see = (step: number, t: number) => { if (!x!.evolutions_see(step, t, at, MOMENT)) throw Error('no such moment'); m = new Float32Array(x!.memory.buffer, at, MOMENT).slice(); };
  const smooth = (v: number) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
  /** How high his middle is above his soles there, in metres. */
  const middle = (step: number) => step >= STANDS ? stands() : step === 0 ? m[108] - m[3] : .71;
  /** Draws what is around him: 0 is solid, 1 lies over the picture, 2 is added to it. His place is seen from the camera, `yaw` the way he faces. */
  const around = (step: number, which: number, t: number, lens: Float32Array, place: ArrayLike<number>, yaw: number, high: number, wide: number, kin: Float32Array) => {
    const all = passes[step]?.filter(p => p.pass === which); if (!all?.length) return;
    // There he stands on the height 0 and looks along +z. Here his middle stays where it is.
    const s = Math.sin(yaw), c = Math.cos(yaw), X = [-c, 0, -s], Y = [0, 1, 0], Z = [s, 0, -c], foot = [place[0], place[1] - middle(step), place[2]], own = new Float32Array(16);
    for (let r = 0; r < 4; r++) { [X, Y, Z].forEach((v, k) => { own[k * 4 + r] = lens[r] * v[0] + lens[4 + r] * v[1] + lens[8 + r] * v[2]; }); own[12 + r] = lens[r] * foot[0] + lens[4 + r] * foot[1] + lens[8 + r] * foot[2] + lens[12 + r]; }
    const eye = [X, Y, Z].map(v => -(v[0] * foot[0] + v[1] * foot[1] + v[2] * foot[2]));
    for (const { p, corners } of all) {
      gl.useProgram(p.p); gl.uniformMatrix4fv(p.u('lens'), false, own); gl.uniform3f(p.u('eye'), eye[0], eye[1], eye[2]); gl.uniform3f(p.u('now'), t, m[100], high * TAN / wide); gl.uniform4fv(p.u('kin'), kin); gl.uniform4fv(p.u('fx'), m.subarray(104, 136));
      gl.bindVertexArray(NONE); gl.drawArrays(gl.TRIANGLES, 0, corners);
    }
    gl.bindVertexArray(null);
  };
  return {
    /** Gets the step from this form ready, a little in each picture, and says whether it is. `seed` is who evolves. */
    ready(form: number, seed: number) {
      const step = stepOf(form);
      if (!asked) { asked = true; load('evolutions.wasm').then(e => { const y = e as unknown as EvolutionsModule; at = (y.blood_alloc(MOMENT * 4, 16) >>> 0) as At<Float32Array>; textAt = (y.blood_alloc(65536, 16) >>> 0) as At<Uint8Array>; x = y; wrap = [text(0), dimmed(text(1), 'o.rgb=mix(o.rgb,min(o.rgb*.55,vec3(.56)),evolve.y);')]; }).catch(e => { console.error('evolutions', e); setTimeout(() => { asked = false; }, 5000); }); }
      if (!x || !birds.has(seed, form) || !birds.has(seed, form + 1) || !birds.evolves([form, form + 1], wrap)) return false;
      if (!passes[step]) { latest = step; passes[step] = [0, 1, 2].filter(p => x!.evolutions_corners(step, p)).map(p => ({ pass: p, corners: x!.evolutions_corners(step, p), p: programs.make(text(10 + 10 * step + 2 * p), p || FROZEN.includes(step) ? dimmed(text(11 + 10 * step + 2 * p), 'o.rgb=min(o.rgb*.62,vec3(.68));') : text(11 + 10 * step + 2 * p)) })); warmed = 0; made = false; }
      made ||= passes[step].every(e => programs.made(e.p)); return warmed > 2;
    },
    begin(form: number) { const step = stepOf(form); see(step, 0); struck = false; now = { form, step, t: 0 }; },
    /** Breaks off: he has left the world, or the player wants the menu. Before the new form was there it begins anew later. */
    stop() { now = null; },
    get now() { return now; },
      /** Moves it on. Returns how far the camera is at his front, how many metres it sees up and down, how high above his middle that is, and whether more of the new one is there; and nothing once it is over. */
    step(dt: number) {
      if (!now) return null; const n = now; n.t += dt; const seconds = x!.evolutions_seconds(n.step), t = Math.min(seconds, n.t); see(n.step, t);
      const [when, what] = STRIKES[n.step] ?? [Infinity, '']; if (!struck && t >= when) { struck = true; window.Sound?.play(what, { metres: 25, wait: true }); }
      if (n.t > seconds + GOES) { now = null; return null; }
      return { k: smooth(n.t / COMES) * (1 - smooth((n.t - seconds) / GOES)), half: m[96] * TAN * 1.1, over: m[97] - middle(n.step), grown: m[STANCE] >= .5 };
    },
    /** Both bodies as they are now, for flock.ts. `body` writes the numbers of a form that is so many metres to a unit large, and so much taller. `limbs` is how somebody without wings lies there. */
    show(seed: number, body: (form: number, metre: number, tall: number) => Float32Array, limbs?: Float32Array): InFlock[] {
      if (!now) return []; const { form, t } = now, all: InFlock[] = [];
      for (const [k, tall] of [m[101], m[102]].entries()) { const o = k * STANCE, there = m[o]; if (there <= 0) continue; const numbers = body(form + k, m[o + 2], tall), lies = limbs?.slice(); lies?.set(m.subarray(o + 12, o + 48));
        // How much of Thunderhoo's storm is held back.
        if (now.step < STANDS) numbers[59] = m[o + 39];
        // The moment says how it holds itself, and how high it floats.
        else if (!snake(now.step)) { numbers.set(m.subarray(o + 12, o + 40), 32); numbers.set(m.subarray(o + 40, o + 48), 64); const up = m[o + 3] / (m[o + 2] * tall); for (let r = 0; r < 4; r++) numbers[12 + r] += numbers[4 + r] * up; numbers[17] -= up; }
        all.push({ seed, me: true, form: form + k, numbers, body: lies, charge: m[o + 4], evolve: [there, m[o + 1], k ? 0 : 1, 2 + t] }); }
      return all;
    },
    /** What is around him, while it goes on. Before the first time each is drawn once on a single pixel. */
    draw(which: number, lens: Float32Array, place: ArrayLike<number>, yaw: number, high: number, wide: number, kin: Float32Array) {
      if (now) { around(now.step, which, now.t, lens, place, yaw, high, wide, kin); return; }
      const step = latest; if (warmed > 2 || !made) return;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); if (which === warmed) { see(step, 3.3); around(step, which, 3.3, lens, place, yaw, high, wide, kin); warmed++; } gl.disable(gl.SCISSOR_TEST);
    },
    /** How bright he lights the forest around him. */
    get glow() { return now ? m[100] * .6 : 0; },
  };
};
