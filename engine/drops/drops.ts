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
  /** How much all of it fades into the dark, 0 to 1. */
  shade: number;
  live: WebGLTexture; blood: Blood;
  /** The picture in what has torn off, and its blood. */
  old: WebGLTexture; oldBlood: Blood;
  /** Where the middle of the drop lies in the picture. */
  middle: [number, number]; oldMiddle: [number, number]; oldUnit: number;
};

const Drops = (gl: WebGL2RenderingContext, x: DropsModule) => {
  const TEXT = 65536, PIECES = 8, HEIGHTS = 64, BEADS = 24, EACH = 4 + 2 * HEIGHTS, MOST = PIECES * EACH, outAt = (x.blood_alloc(MOST * 4, 16) >>> 0) as At<Float32Array>, textAt = (x.blood_alloc(TEXT, 16) >>> 0) as At<Uint8Array>; if (!outAt || !textAt) throw Error('out of memory');
  const text = (i: number) => { const n = x.drops_shader(i, textAt, TEXT); if (!n) throw Error('no such shader of the drops'); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
  const p = gl.createProgram(), at: Record<string, WebGLUniformLocation | null> = {}, u = (n: string) => at[n] ??= gl.getUniformLocation(p, n);
  for (const [i, t] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) { const s = gl.createShader(t)!; gl.shaderSource(s, text(i)); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(`drops: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link');
  const none = gl.createVertexArray(), table = gl.createTexture(), cells = new Float32Array(PIECES * HEIGHTS * 2), heads = new Float32Array(PIECES * 4);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, table); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, HEIGHTS, PIECES); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
  const beads = new Float32Array(BEADS * 4), sizes = new Float32Array(BEADS); let many = 0, sprayed = 0;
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
      gl.uniform1i(u('live'), 0); gl.uniform1i(u('old'), 1); gl.uniform1i(u('shape'), 2); gl.uniform2f(u('size'), s.w, s.h); gl.uniform3f(u('place'), s.x, s.y, s.unit); gl.uniform1i(u('count'), many); gl.uniform4fv(u('pieces'), heads); gl.uniform1i(u('sprayed'), sprayed); gl.uniform4fv(u('beads'), beads); gl.uniform1fv(u('sizes'), sizes);
      gl.uniform1f(u('time'), s.time % 1000); gl.uniform1f(u('murk'), s.murk); gl.uniform1f(u('chosen'), s.chosen); gl.uniform2fv(u('slash'), s.slash); gl.uniform1f(u('shade'), s.shade); gl.uniform1f(u('out_'), s.out);
      const lens = (n: string, [a, b]: [number, number], unit: number) => gl.uniform4f(u(n), a / s.w, 1 - b / s.h, unit / s.w, -unit / s.h); lens('lens', s.middle, s.unit); lens('oldLens', s.oldMiddle, s.oldUnit);
      gl.uniform3fv(u('clears'), s.blood.clears); gl.uniform3fv(u('body'), s.blood.body); gl.uniform1f(u('metal'), s.blood.metal); gl.uniform3fv(u('oldClears'), s.oldBlood.clears); gl.uniform3fv(u('oldBody'), s.oldBlood.body);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    },
  };
};
