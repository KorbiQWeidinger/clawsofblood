// Draws the scene of a drop of blood: the dark, the claw, the drop that hangs from it with a living picture inside, and what
// has torn off. How the blood flows is calculated in flow.blood, how it looks in look.blood.

/** One kind of blood: what it lets through, its own colour, and how much of a metal it is, 0 to 1. See `Look.blood`. */
type Blood = { clears: Rgb; body: Rgb; metal: number };
/** What a picture of the drop needs. Lengths are in points of the picture, counted from the upper left. */
type DropScene = {
  w: number; h: number; time: number;
  /** The tip of the claw, and how long one unit of flow.blood is. A full drop is about 1.8 units wide and 2.5 high. */
  x: number; y: number; unit: number;
  /** How murky the hanging blood is, and how far one is outside of the drop: at 0 it is not there yet. */
  murk: number; out: number;
  /** How much it is selected, 0 to 1: then its rim glows. */
  chosen: number;
  /** Where it is being cut, in units below the tip, and how slanted. */
  slash: [number, number];
  live: WebGLTexture; blood: Blood;
  /** The picture in what has torn off, and its blood. */
  old: WebGLTexture; oldBlood: Blood;
  /** Which place of the living picture is seen through the middle of the drop, and how long one unit is there. */
  middle: [number, number]; seen: number; oldMiddle: [number, number]; oldUnit: number;
};
/** Blood that lies in a shape, such as a name. Lengths are in points of the picture, counted from the upper left. */
type FilmScene = Pick<DropScene, 'w' | 'h' | 'time' | 'murk' | 'live' | 'blood' | 'middle' | 'seen'> & {
  /** Where the shape begins, how long one unit of it is, and how large it is in units, without the `margin` in its field. */
  x: number; y: number; unit: number; span: [number, number]; margin: number;
  /** Its distances to the edge, in units. */
  shape: WebGLTexture; rows: [number, number]; shown: number;
  /** What drips from it, and how low that reaches. */
  drips: Float32Array; low: number;
};

/** A drop that shows how much there is of something, see vessel.blood. Lengths are in points of the picture, counted from the upper left. */
type VesselScene = {
  w: number; h: number; time: number;
  /** The middle of its belly and the radius of that. It is 1.8 of these high above it, and what falls from it needs 2.4 below. */
  x: number; y: number; unit: number;
  blood: Blood; shown: number;
  /** Something was asked for that there is too little left for; and whether it is used up. */
  alarm: number; worn: number;
  /** Whether it is selected, 0 to 1. */
  chosen: number;
};

const Drops = (gl: WebGL2RenderingContext, x: DropsModule) => {
  const TEXT = 65536, PIECES = 8, HEIGHTS = 64, BEADS = 24, EACH = 4 + 2 * HEIGHTS, MOST = PIECES * EACH, outAt = (x.blood_alloc(MOST * 4, 16) >>> 0) as At<Float32Array>, textAt = (x.blood_alloc(TEXT, 16) >>> 0) as At<Uint8Array>; if (!outAt || !textAt) throw Error('out of memory');
  const text = (i: number) => { const n = x.drops_shader(i, textAt, TEXT); if (!n) throw Error('no such shader of the drops'); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
  const program = (first: number) => {
    const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {};
    for (const [i, t] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) { const s = gl.createShader(t)!; gl.shaderSource(s, text(first + i)); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`drops: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link');
    return { p, u: (n: string) => at[n] ??= gl.getUniformLocation(p, n) };
  };
  const { p, u } = program(0), film = program(2), sweep = program(4), glass = program(6), dark = program(8);
  const none = gl.createVertexArray(), table = gl.createTexture(), cells = new Float32Array(PIECES * HEIGHTS * 2), heads = new Float32Array(PIECES * 4);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, table); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, HEIGHTS, PIECES); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
  const beads = new Float32Array(BEADS * 4), sizes = new Float32Array(BEADS); let many = 0, sprayed = 0;
  const shared = (u: (n: string) => WebGLUniformLocation | null, s: Pick<DropScene, 'w' | 'h' | 'time' | 'murk' | 'blood' | 'middle' | 'seen'>) => {
    gl.uniform1i(u('live'), 0); gl.uniform2f(u('size'), s.w, s.h); gl.uniform1f(u('time'), s.time % 1000); gl.uniform1f(u('murk'), s.murk); gl.uniform4f(u('lens'), s.middle[0] / s.w, 1 - s.middle[1] / s.h, s.seen / s.w, -s.seen / s.h);
    gl.uniform3fv(u('clears'), s.blood.clears); gl.uniform3fv(u('body'), s.blood.body); gl.uniform1f(u('metal'), s.blood.metal);
  };
  return {
    /** Reads how the blood of drop `id` lies now. */
    see(id: bigint) {
      many = x.drops_write(id, outAt, MOST); const all = new Float32Array(x.memory.buffer as ArrayBuffer, outAt, many * EACH);
      for (let i = 0; i < many; i++) { heads.set(all.subarray(i * EACH, i * EACH + 4), i * 4); cells.set(all.subarray(i * EACH + 4, (i + 1) * EACH), i * HEIGHTS * 2); }
      sprayed = x.drops_spray(id, outAt, MOST); const rain = new Float32Array(x.memory.buffer as ArrayBuffer, outAt, sprayed * 5);
      for (let i = 0; i < sprayed; i++) { beads.set(rain.subarray(i * 5, i * 5 + 4), i * 4); sizes[i] = rain[i * 5 + 4]; }
    },
    /** Whether there is hanging blood at a place, given in units from the tip of the claw. */
    touches(a: number, b: number) {
      const [top, end] = heads; if (b < Math.max(0, top) || b > end) return false;
      const k = Math.min(HEIGHTS - 1, Math.round((b - top) / (end - top) * (HEIGHTS - 1))); return (a - cells[k * 2 + 1]) ** 2 <= cells[k * 2];
    },
    /** How low the hanging drop reaches. */
    get end() { return heads[1]; },
    /** Draws it into whatever is bound, over all of it. */
    draw(s: DropScene) {
      gl.useProgram(p); gl.bindVertexArray(none); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, table); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HEIGHTS, PIECES, gl.RG, gl.FLOAT, cells);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.old); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.live);
      shared(u, s); gl.uniform1i(u('old'), 1); gl.uniform1i(u('shape'), 2); gl.uniform3f(u('place'), s.x, s.y, s.unit); gl.uniform1i(u('count'), many); gl.uniform4fv(u('pieces'), heads); gl.uniform1i(u('sprayed'), sprayed); gl.uniform4fv(u('beads'), beads); gl.uniform1fv(u('sizes'), sizes);
      gl.uniform1f(u('chosen'), s.chosen); gl.uniform2fv(u('slash'), s.slash); gl.uniform1f(u('out_'), s.out);
      gl.uniform4f(u('oldLens'), s.oldMiddle[0] / s.w, 1 - s.oldMiddle[1] / s.h, s.oldUnit / s.w, -s.oldUnit / s.h); gl.uniform3fv(u('oldClears'), s.oldBlood.clears); gl.uniform3fv(u('oldBody'), s.oldBlood.body);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    },
    /** Three claws on their way over the picture, given by its beginning, a point that draws it aside and its end. They are `far` on it, from 0 to 1 and beyond. */
    sweep(w: number, h: number, way: number[], far: number, large: number, blood: Blood) {
      const { p, u } = sweep; gl.useProgram(p); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(u('size'), w, h); gl.uniform2fv(u('way'), way); gl.uniform1f(u('far'), far); gl.uniform1f(u('large'), large); gl.uniform3fv(u('clears'), blood.clears); gl.uniform3fv(u('body'), blood.body);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 96, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
    /** The dark behind a menu, over whatever is bound. It begins `left` or `top` of the way across the picture, the other one is 0. */
    dark(w: number, h: number, time: number, blood: Blood, left: number, top: number, shown: number) {
      const { p, u } = dark; gl.useProgram(p); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(u('size'), w, h); gl.uniform1f(u('time'), time % 1000); gl.uniform3fv(u('clears'), blood.clears); gl.uniform3fv(u('body'), blood.body); gl.uniform2f(u('from'), left, top); gl.uniform1f(u('shown'), shown);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
    /** A drop that is `full` at first. */
    vessel(full: number) {
      const id = x.drops_vessel(full), now = new Float32Array(24); if (!id) throw Error('no room for a drop'); let there = false;
      return {
        /** Lets time pass: how full it is now, and how much the player turns. */
        step(dt: number, part: number, push: number) { there = !!x.drops_vessel_step(id, dt, part, push, outAt, 24); if (there) now.set(new Float32Array(x.memory.buffer as ArrayBuffer, outAt, 24)); },
        /** Draws it over whatever is bound. */
        draw(s: VesselScene) {
          if (!there || s.shown <= 0) return; const { p, u } = glass; gl.useProgram(p); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.uniform2f(u('size'), s.w, s.h); gl.uniform1f(u('time'), s.time % 1000); gl.uniform3f(u('place'), s.x, s.y, s.unit); gl.uniform3fv(u('clears'), s.blood.clears); gl.uniform3fv(u('body'), s.blood.body); gl.uniform1f(u('metal'), s.blood.metal);
          gl.uniform4fv(u('inside'), now.subarray(0, 4)); gl.uniform2fv(u('hangs'), now.subarray(4, 6)); gl.uniform4fv(u('falls'), now.subarray(8)); gl.uniform1f(u('shown'), s.shown); gl.uniform1f(u('alarm'), s.alarm); gl.uniform1f(u('worn'), s.worn); gl.uniform1f(u('chosen'), s.chosen);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.bindVertexArray(null);
        },
        close() { x.drops_vessel_close(id); there = false; },
      };
    },
    /** Blood in a shape of this size, in its own units. */
    film(wide: number, high: number) {
      const id = x.drops_film(wide, high), CELL = .04, BEYOND = .2, line = Math.trunc((wide + 2 * BEYOND) / CELL) + 1, lines = Math.trunc((high + 2 * BEYOND) / CELL) + 1, size = line * lines * 4, to = (x.blood_alloc(size * 4, 16) >>> 0) as At<Float32Array>; if (!id || !to) throw Error('out of memory');
      const cloth = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, cloth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, line, lines);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0);
      return {
        /** A finger that goes from `a` to `b` in `dt` seconds. Says whether it parted the blood. */
        stroke: (a: [number, number], b: [number, number], dt: number, force: number) => !!x.drops_film_stroke(id, a[0], a[1], b[0], b[1], dt, force),
        tap: (a: [number, number]) => { x.drops_film_tap(id, a[0], a[1]); },
        step(dt: number) { x.drops_film_step(id, dt, to, size); },
        /** Draws it over whatever is bound. */
        draw(s: FilmScene) {
          const { p, u } = film; gl.useProgram(p); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, cloth); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, line, lines, gl.RGBA, gl.FLOAT, new Float32Array(x.memory.buffer as ArrayBuffer, to, size));
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.shape); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.live);
          shared(u, s); gl.uniform1i(u('shape'), 1); gl.uniform1i(u('film'), 2); gl.uniform3f(u('place'), s.x, s.y, s.unit); gl.uniform2fv(u('span'), s.span); gl.uniform2fv(u('rows'), s.rows); gl.uniform1f(u('margin'), s.margin); gl.uniform1f(u('shown'), s.shown); gl.uniform1f(u('low'), s.low);
          gl.uniform1i(u('count'), s.drips.length / 12); if (s.drips.length) gl.uniform4fv(u('drips'), s.drips);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); for (const i of [gl.TEXTURE1, gl.TEXTURE2, gl.TEXTURE0]) { gl.activeTexture(i); gl.bindTexture(gl.TEXTURE_2D, null); } gl.disable(gl.BLEND); gl.bindVertexArray(null);
        },
      };
    },
  };
};

/** What a drop at the place of an element is like right now: whether it is there (`now`: at once), alarmed, worn, selected. */
type PoolState = { on: boolean; now?: boolean; alarm?: boolean; worn?: boolean; chosen?: boolean };
/**
 * Drops that stand at the places of elements of a page, for the game and for every other page: `fill` gives an element a
 * drop of some blood, `step` lets time pass, `draw` draws each one where its element stands, as wide as the element. A drop
 * goes when its element leaves the page. `vessel` makes one, see `Drops`; `state` says what each is like.
 */
const Pools = (vessel: (full: number) => ReturnType<ReturnType<typeof Drops>['vessel']>, state: (e: HTMLElement) => PoolState = () => ({ on: true })) => {
  type Pool = { e: HTMLElement; blood: Blood | (() => Blood); part: number; shown: number; alarm: number; worn: number; chosen: number; anew: boolean; drop?: ReturnType<typeof vessel> };
  const pools = new Map<HTMLElement, Pool>(); let time = 0;
  return {
    /** How full the drop at the place of `e` is, 0 to 1. With `anew` it is that at once, and nothing drips. */
    fill(e: HTMLElement, blood: Blood | (() => Blood), part: number, anew = false) { let p = pools.get(e); if (!p) pools.set(e, p = { e, blood, part, shown: 0, alarm: 0, worn: 0, chosen: 0, anew }); p.blood = blood; p.part = part; p.anew ||= anew || !p.shown; },
    /** Lets time pass. `push` swings the blood to the side. */
    step(dt: number, push = 0) {
      if (!dt) return; time += dt; const near = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, dt * k);
      for (const p of pools.values()) {
        if (!p.e.isConnected) { p.drop?.close(); pools.delete(p.e); continue; }
        const s = state(p.e); p.shown = s.now ? +s.on : Math.max(0, Math.min(1, p.shown + (s.on ? dt : -dt) / .3)); p.alarm = near(p.alarm, +!!s.alarm, 14); p.worn = near(p.worn, +!!s.worn, 6); p.chosen = near(p.chosen, +!!s.chosen, 16);
        // What is not seen holds no drop.
        if (!p.shown) { p.drop?.close(); p.drop = undefined; continue; } if (p.anew) { p.drop?.close(); p.drop = undefined; p.anew = false; } (p.drop ??= vessel(p.part)).step(dt, p.part, push);
      }
    },
    /** Draws them into a picture of `w` by `h` that covers the window. `seen` can leave some out. */
    draw(w: number, h: number, seen?: (e: HTMLElement, at: DOMRect) => boolean) {
      const k = w / innerWidth;
      for (const p of pools.values()) if (p.drop && p.shown) {
        const r = p.e.getBoundingClientRect(), unit = r.width / 2 * k; if (!unit || seen && !seen(p.e, r)) continue;
        p.drop.draw({ w, h, time, x: (r.left + r.width / 2) * k, y: r.top * k + 1.8 * unit, unit, blood: typeof p.blood === 'function' ? p.blood() : p.blood, shown: p.shown, alarm: p.alarm, worn: p.worn, chosen: p.chosen });
      }
    },
  };
};
