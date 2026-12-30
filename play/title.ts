// The title screen: the forest at night, its heart, and the name. What there is to see is calculated in title.blood; this
// file draws the vessels and the stroke, keeps the time, and shows the name.

/** Where one watches from. */
type Watch = { x: number; y: number; z: number; yaw: number; pitch: number; wide: number };

const Title = (() => {
  const PIECES = 6000, BAR = 3.63636;
  /** What the forest gets, see HEART in biomes/voltwood/shaders.blood. */
  const heart = new Float32Array(8), at = { x: 2.6, y: 0, z: -.6 };
  let draw = (_lens: Float32Array, _high: number, _cam: { x: number; y: number; z: number }) => {}, time = 0, night = 1, red = 1, stroke = 1, struck = -1, move = () => {};

  const open = (gl: WebGL2RenderingContext, x: PlayModule, program: { p: WebGLProgram; u(n: string): WebGLUniformLocation | null }, room: <A>(bytes: number) => At<A>) => {
    const bed = room<Float32Array>(PIECES * 32);
    const ribbons = () => {
      const va = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
      gl.bindVertexArray(null);
      return { va, n: 0, fill(n: number) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer as ArrayBuffer, bed, n * 8), gl.STATIC_DRAW); this.n = n; } };
    };
    const vessels = ribbons(), bolt = ribbons();
    const settle = () => { at.y = x.play_ground(at.x, 9, at.z); vessels.fill(x.play_vessels(bed, PIECES * 8, at.x, at.y, at.z, 7)); };
    settle(); move = settle;
    draw = (lens, high, cam) => {
      if (night <= 0) return;
      const bar = Math.floor(time / BAR); if (bar !== struck) { struck = bar; bolt.fill(x.play_stroke(bed, PIECES * 8, bar)); }
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.useProgram(program.p); gl.uniform1i(program.u('uDepth'), 4); gl.uniformMatrix4fv(program.u('lens'), false, lens);
      gl.uniform4f(program.u('heart'), at.x - cam.x, at.y - cam.y, at.z - cam.z, high); gl.uniform4f(program.u('beats'), time - bar * BAR, night, stroke, 0);
      for (const r of [vessels, bolt]) { gl.bindVertexArray(r.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.n); }
      gl.blendEquation(gl.FUNC_ADD); gl.bindVertexArray(null);
    };
  };
  return {
    heart, at, open,
    light: (lens: Float32Array, high: number, cam: { x: number; y: number; z: number }) => draw(lens, high, cam),
    /** Sets the forest's numbers for a camera. */
    feel(cam: { x: number; y: number; z: number }) { heart.set([at.x - cam.x, at.y - cam.y, at.z - cam.z, night, time % BAR, night, red, stroke]); },
    set(o: { time?: number; night?: number; red?: number; stroke?: number; at?: [number, number] }) { if (o.at) { [at.x, at.z] = o.at; move(); } time = o.time ?? time; night = o.night ?? night; red = o.red ?? red; stroke = o.stroke ?? stroke; },
  };
})();
