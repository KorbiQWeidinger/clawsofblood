// Runs the Blood module, draws a frame at every screen refresh and shows how that is going.
(async () => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, readout = document.getElementById('stats')!;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { readout.textContent = 'This game needs WebGL 2, which this browser does not offer.'; return; }

  const bytes = Uint8Array.from(atob(WASM), c => c.charCodeAt(0));
  const x = (await WebAssembly.instantiate(bytes, {})).instance.exports as unknown as WildbeatModule;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();

  // What the frame being drawn contains. Whatever draws adds to these.
  const drawn = { particles: 0, calls: 0 };

  const draw = () => {
    drawn.particles = drawn.calls = 0;
    const w = Math.round(canvas.clientWidth * devicePixelRatio), h = Math.round(canvas.clientHeight * devicePixelRatio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.039, 0.071, 0.086, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  // The readout: always on while the game is in development, renewed twice a second.
  const MOST = 1024, room = (bytes: number) => (x.blood_alloc(bytes, 16) >>> 0) as At<Float32Array>;
  const gapsAt = room(MOST * 4), paceAt = room(12);
  let gaps: number[] = [], work = 0, last = 0, renewed = 0;
  const show = () => {
    new Float32Array(x.memory.buffer, gapsAt, gaps.length).set(gaps);
    if (!x.wildbeat_pace(gapsAt, gaps.length, paceAt, 3)) return;
    const [fps, average, longest] = new Float32Array(x.memory.buffer, paceAt, 3);
    readout.textContent = [
      `${fps.toFixed(0)} fps`,
      `frame      ${average.toFixed(1)} ms, longest ${longest.toFixed(1)} ms`,
      `cpu work   ${(work / gaps.length).toFixed(2)} ms`,
      `particles  ${drawn.particles.toLocaleString('en')}`,
      `draw calls ${drawn.calls}`,
      `resolution ${canvas.width} x ${canvas.height}`,
      `memory     ${(x.memory.buffer.byteLength / 1048576).toFixed(1)} MB`,
    ].join('\n');
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const start = performance.now();
    draw();
    work += performance.now() - start;
    if (last) gaps.push(now - last);
    last = now;
    if (gaps.length && (now - renewed > 500 || gaps.length === MOST)) { show(); gaps = []; work = 0; renewed = now; }
  };
  // Time spent in a hidden tab is not a slow frame.
  document.addEventListener('visibilitychange', () => { gaps = []; work = 0; last = 0; });
  requestAnimationFrame(frame);
})();
