// One simulation, two renderers. Only the camera and the scissor rectangle change between views.
declare const SCALE_TILE: string;

(async () => {
  const ui = showcaseUI, state = ui.state, canvas = document.querySelector<HTMLCanvasElement>('#view')!;
  const gl = contextOf(canvas);
  if (!gl) return ui.error('This comparison requires WebGL 2.');
  const moves = (await WebAssembly.instantiate(bytesOf(MOVES_MODULE), {})).instance.exports as unknown as PuddrakeMovesModule;
  moves.__wasm_call_ctors?.();
  const read = reader(moves), water = Water(gl, i => read((p, n) => moves.puddrake_moves_shader(i, p, n)));
  const at = moves.blood_alloc(80 * 4, 16) as At<Float32Array>;
  const moveIds = { stand: 0, run: 2, swim: 4, 'drop-shot': 16, 'wave-dash': 17 };
  let handle = 0n, move = '', clock = 0, last = 0, seed = -1;
  const tile = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, tile);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from(bytesOf(SCALE_TILE)));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(gl.TEXTURE0);

  // Same studio floor on both sides. A level surface lets all four feet meet their shadows.
  const floor = programOf(gl, `#version 300 es
    uniform mat4 lens;
    out vec2 ground;
    void main() {
      ground=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1)*8.;
      gl_Position=lens*vec4(ground.x,0.,ground.y,1.);
    }`, `#version 300 es
    precision highp float;
    uniform float unit;
    in vec2 ground;
    out vec4 o;
    float shadow(vec2 p) { return exp(-dot(p,p)); }
    void main() {
      vec2 p=ground/unit;
      float radius=length(p);
      vec3 color=mix(vec3(.115,.23,.30),vec3(.043,.091,.146),smoothstep(.4,4.,radius));
      color+=vec3(.07,.135,.18)*shadow((p-vec2(-1.,-2.))*.65);
      vec2 foot=vec2(abs(p.x),p.y);
      float fore=shadow((foot-vec2(.55,.41))*vec2(4.,2.8));
      float hind=shadow((foot-vec2(.6,-.72))*vec2(3.9,2.7));
      color*=1.-.7*shadow((p+vec2(.0,.32))*vec2(1.12,.78));
      color*=1.-.85*max(fore,hind);
      float alpha=1.-smoothstep(3.,10.,radius);
      o=vec4(color*alpha,alpha);
    }`);
  const floorVA = gl.createVertexArray();

  // The actual joint pivots and transforms, with dormant adult wing chains omitted.
  const body = (await WebAssembly.instantiate(bytesOf(FORMS.puddrake), {})).instance.exports as unknown as PuddrakeModule;
  body.__wasm_call_ctors?.();
  const rest = body.blood_alloc(111 * 4, 16) as At<Float32Array>;
  if (body.puddrake_pivots(rest, 111) !== 37) throw Error('Could not load the skeleton.');
  const skeleton = programOf(gl, `#version 300 es
    uniform vec3 pivot[37]; uniform vec4 bones[74]; uniform mat4 view; uniform float size;
    void main() {
      int i=gl_VertexID; vec4 q=bones[i*2]; vec3 v=pivot[i];
      vec3 p=v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v)+bones[i*2+1].xyz;
      gl_Position=view*vec4(p*size,1.); gl_PointSize=7.;
    }`, `#version 300 es
    precision mediump float; uniform bool point; out vec4 o;
    void main(){ if(point && distance(gl_PointCoord,vec2(.5))>.5) discard;
      o=point?vec4(1.,.68,.16,1.):vec4(.7,1.,1.,1.); }`);
  gl.useProgram(skeleton.p);
  gl.uniform3fv(skeleton.u('pivot'), new Float32Array(body.memory.buffer, rest, 111));
  const links = [0,1,1,2,2,3,3,4,4,5,4,35,4,36,0,6,6,7,7,8,8,9,9,10];
  for (const i of [11,14,17,20]) links.push(i < 17 ? 1 : 0, i, i, i+1, i+1, i+2);
  const bonesVA = gl.createVertexArray();
  gl.bindVertexArray(bonesVA); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(links), gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  // A debug-only edge buffer per mesh, constructed on the first wireframe request.
  const lines = new Map<Shape, WebGLBuffer>();
  function wire(g: WebGL2RenderingContext, mesh: Shape) {
    const index = g.getParameter(g.ELEMENT_ARRAY_BUFFER_BINDING);
    let edges = lines.get(mesh);
    if (!edges) {
      const corners = mesh.indexBytes === 2 ? new Uint16Array(mesh.ni) : new Uint32Array(mesh.ni), pairs = new Uint32Array(mesh.ni * 2);
      g.getBufferSubData(g.ELEMENT_ARRAY_BUFFER, 0, corners);
      for (let i = 0; i < corners.length; i += 3) {
        const a = corners[i], b = corners[i+1], c = corners[i+2];
        pairs.set([a,b,b,c,c,a], 2*i);
      }
      edges = g.createBuffer(); lines.set(mesh, edges);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, edges); g.bufferData(g.ELEMENT_ARRAY_BUFFER, pairs, g.STATIC_DRAW);
    }
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, edges); g.drawElements(g.LINES, mesh.ni*2, g.UNSIGNED_INT, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
  }

  // Read completed queries asynchronously. Never turn CPU time into a purported GPU measurement.
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const pending: { q: WebGLQuery; stats: ShowcaseStats }[] = [];
  const variant = async (experimental: boolean) => {
    let stats: ShowcaseStats = { calls: 0, triangles: 0, submitted: 0, bytes: 0, gpu: null };
    const transform = new Float32Array(16), joints = new Float32Array(296);
    const inspect: FormInspection = {
      compactIndices: experimental, meshSeed: 0, shaderOffset: experimental ? 100 : 0, formOffset: experimental ? 100 : 0,
      get prepass() { return !experimental && state.display !== 'wireframe'; },
      prepare(p, u, bones) {
        if (experimental) gl.uniform1i(p.u('scaleTile'), 1);
        if (state.display === 'skeleton' && bones) { transform.set(u.subarray(0,16)); joints.set(bones); }
      },
      edges(mesh) {
        if (state.display !== 'wireframe') return false;
        wire(gl, mesh); stats.calls++; return true;
      },
      submitted(n) { stats.calls++; stats.submitted += n / 3; }
    };
    const form = await Form(gl, 'puddrake', undefined, inspect);
    return {
      form,
      reset() { stats = { ...stats, gpu: null }; },
      draw(lens: Lens, stance: Stance, scene: Shore) {
        // Puddrake's seed changes the palette and scale only. Reuse identical mesh buffers.
        const mesh = form.grow(0, state.detail);
        stats.triangles = mesh.ni / 3; stats.bytes = mesh.nv * 32 + mesh.ni * mesh.indexBytes;
        stats.calls = stats.submitted = 0;
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        const q = ext && pending.length < 8 && state.mode !== 'wipe' && state.display === 'material' ? gl.createQuery() : null;
        if (q) gl.beginQuery(ext!.TIME_ELAPSED_EXT, q);
        form.draw(lens, stance, state.seed, clock, false, { detail: state.detail });
        if (q) { gl.endQuery(ext!.TIME_ELAPSED_EXT); pending.push({ q, stats }); }
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        if (state.display !== 'wireframe') {
          water.solid(scene);
          if (water.deep(scene)) water.under(scene, lens); else form.sky(lens);
          gl.enable(gl.BLEND);
          if (move === 'stand') {
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(floor.p); gl.bindVertexArray(floorVA);
            gl.uniformMatrix4fv(floor.u('lens'), false, lens.lens);
            gl.uniform1f(floor.u('unit'), scene.unit * scene.kin[0]);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          } else water.clear(scene);
          gl.disable(gl.BLEND);
        }
        if (state.display === 'skeleton') {
          gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(bonesVA); gl.useProgram(skeleton.p);
          gl.uniform1f(skeleton.u('size'), scene.kin[0]); gl.uniformMatrix4fv(skeleton.u('view'), false, transform);
          gl.uniform4fv(skeleton.u('bones'), joints);
          gl.uniform1i(skeleton.u('point'), 0); gl.drawElements(gl.LINES, links.length, gl.UNSIGNED_BYTE, 0);
          gl.uniform1i(skeleton.u('point'), 1); gl.drawElements(gl.POINTS, links.length, gl.UNSIGNED_BYTE, 0);
        }
        return stats;
      }
    };
  };
  const [current, experiment] = await Promise.all([variant(false), variant(true)]);
  let previous = '', frozen = '';
  gl.clearColor(.014,.032,.06,1);
  const frame = (now: number) => {
    const dt = last ? Math.min(.1, (now-last)/1000) : 0;
    last = now;
    const dpr = Math.min(2, window.devicePixelRatio), w = Math.max(2, Math.round(canvas.clientWidth*dpr)), h = Math.max(2, Math.round(canvas.clientHeight*dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const snapshot = state.paused ? JSON.stringify([state,w,h]) : '';
    if (snapshot && snapshot === frozen) return;
    frozen = snapshot;
    const key = [w,h,state.mode,state.detail,state.display,state.move,state.far,state.seed,state.yaw,state.pitch].join('/');
    const disjoint = ext && gl.getParameter(ext.GPU_DISJOINT_EXT);
    if (disjoint || previous !== key) { current.reset(); experiment.reset(); previous = key; }
    while (pending.length && (disjoint || gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE))) {
      const { q, stats } = pending.shift()!;
      if (!disjoint) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        stats.gpu = stats.gpu === null ? ms : stats.gpu * .9 + ms * .1;
      }
      gl.deleteQuery(q);
    }
    if (move !== state.move) {
      if (handle) moves.puddrake_moves_end(handle);
      move = state.move; clock = 0; handle = moves.puddrake_moves_start(0, moveIds[state.move]);
      if (!handle) throw Error('Could not start this move.');
    } else if (!state.paused) { clock += dt; moves.puddrake_moves_go(handle, dt); }
    if (!moves.puddrake_moves_see(handle, at, 80)) throw Error('Could not sample the pose.');
    const seen = new Float32Array(moves.memory.buffer, at, 80), s = standing(seen[0]);
    s[Stance.lift] = seen[2]; s[Stance.yaw] = seen[1]; s[Stance.blink] = seen[3]; s[Stance.charge] = seen[4];
    s.set(seen.subarray(16, 52), Stance.rig);
    const kin = current.form.kin(state.seed);
    if (seed !== state.seed) { seed = state.seed; Look.wear(kin); }
    const side = state.mode === 'side', stacked = ui.stacked(), wipe = state.mode === 'wipe';
    const width = side && !stacked ? Math.floor(w/2) : w, height = stacked ? Math.floor(h/2) : h;
    const split = Math.round(state.split*w);
    const focus: Vec3 = [...state.focus]; focus[1] += seen[2]*.5;
    const wide = move === 'drop-shot' ? 2.6 : move === 'wave-dash' ? 1.7 : 1;
    if (move === 'drop-shot') focus[2] += 2.3;
    const l = lensAt(state.yaw, Math.max(seen[13] < -900 ? .02 : -1.5, state.pitch),
      state.far * wide * Math.min(1, width/height/1.5) * Math.max(1, .95*height/width), focus, width, height);
    const scene: Shore = { lens: l.lens, eye: l.eye, kin, clock, ground: seen[12], sea: seen[13], at: [seen[9], seen[10], seen[11]], swims: seen[8] === 1 ? seen[5] : 0, unit: seen[0], attack: seen.subarray(52,68), gem: seen.subarray(68,77) };
    gl.enable(gl.SCISSOR_TEST);
    const render = (right: boolean) => {
      const x = right ? w-width : 0, y = right ? 0 : h-height;
      gl.viewport(x, y, width, height);
      gl.scissor(wipe && right ? split : x, y, wipe ? (right ? w-split : split) : width, height);
      return (right ? experiment : current).draw(l,s,scene);
    };
    ui.metrics(state.mode === 'experimental' ? null : render(false), state.mode === 'current' ? null : render(true));
    gl.disable(gl.SCISSOR_TEST);
  };
  const tick = (now: number) => {
    try { frame(now); requestAnimationFrame(tick); }
    catch (e) { ui.error(String(e)); console.error(e); }
  };
  frame(performance.now()); ui.ready(); requestAnimationFrame(tick);
})().catch(e => { showcaseUI.error(String(e)); console.error(e); });
