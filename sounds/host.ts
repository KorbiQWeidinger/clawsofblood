// The sound page: asks Blood for sounds and hands them to the speakers. How a sound is made is all in the module.
(() => {
  type Dial = { name: string; from: number; to: number; start: number; curve: number; unit: (v: number) => string };
  type Group = { title: string; about?: string; first: number; loop?: boolean; dials?: [Dial, Dial]; options: [string, string][] };
  const percent = (v: number) => `${Math.round(v * 100)} %`;
  const metres = (v: number) => v < 1000 ? `${Math.round(v)} m` : `${(v / 1000).toFixed(1)} km`;
  const strength: Dial = { name: 'Strength', from: 0, to: 1, start: .7, curve: 1, unit: percent };
  // `first` is the number of the group's first sound in root.blood.
  const groups: Group[] = [
    {
      title: 'Lightning', first: 0, about: 'Every tap is a new strike.', dials: [strength, { name: 'Distance', from: 10, to: 3000, start: 60, curve: 3, unit: metres }],
      options: [
        ['A. Real storm', 'A sharp crack, then thunder that rolls away over the land.'],
        ['B. Electric arc', 'A zap that falls, buzzes and crackles, with a magical glow at the end.'],
        ['C. Film strike', 'The air is drawn in, silence, then a huge blow with a deep horn.'],
      ],
    },
    {
      title: 'Background music', first: 3, loop: true,
      options: [
        ['A. Breathing forest', 'Calm and wide: slow chords, wind and drops of glass. No beat.'],
        ['B. Heartbeat', 'A harp over a slow heartbeat. A flute joins in the second half.'],
        ['C. The hunt', 'Drums and low strings on the move. Horns rise in the second half.'],
      ],
    },
    {
      title: 'Hoozap’s hoot', first: 6, about: 'Every tap is a slightly different call.', dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [
        ['A. Forest owl', 'Five soft hoots, like a real owl at night.'],
        ['B. Hoo-zap', 'He says his name: a round hoot that leaps up and bursts into sparks.'],
        ['C. Storm spirit', 'One long, deep call with thunder in the chest and an echo.'],
      ],
    },
  ];

  type Order = { id: number; strength: number; metres: number; seed: number; rate: number };
  type Made = { wave: Float32Array<ArrayBuffer>; n: number; ms: number };
  const note = document.getElementById('note')!;
  const fail = (e: unknown) => { console.error(e); note.textContent = `The sound could not be played: ${(e as Error).message}`; };

  // Calculating happens in workers, so the page never stalls. Each group has its own, so that nothing waits for music.
  const craft = async (text: string) => {
    const x = (await WebAssembly.instantiate(Uint8Array.from(atob(text), c => c.charCodeAt(0)), {})).instance.exports as unknown as SoundsModule;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    let at = 0 as At<Float32Array>, held = 0;
    return (o: Order): Made => {
      const start = performance.now(), size = x.sounds_room(o.id, o.rate) * 2;
      if (size > held) { at = (x.blood_alloc(size * 4, 16) >>> 0) as At<Float32Array>; held = size; }
      if (!at) throw Error('out of memory');
      const n = x.sounds_render(o.id, o.strength, o.metres, o.seed, o.rate, at, size);
      if (!n) throw Error(`sound ${o.id} was refused`);
      return { wave: new Float32Array(x.memory.buffer as ArrayBuffer, at, n * 2).slice(), n, ms: performance.now() - start };
    };
  };
  const workshop = () => {
    const code = `const ready=(${craft})(${JSON.stringify(WASM)});onmessage=async e=>{try{const r=(await ready)(e.data);postMessage(r,[r.wave.buffer])}catch(e){postMessage({error:e.message})}}`;
    const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const waiting: { done: (m: Made) => void; no: (e: Error) => void }[] = [];
    w.onmessage = e => { const f = waiting.shift()!; if (e.data.error) f.no(Error(e.data.error)); else f.done(e.data); };
    w.onerror = e => { e.preventDefault(); for (const f of waiting.splice(0)) f.no(Error(e.message || 'the worker stopped')); };
    return (o: Order) => new Promise<Made>((done, no) => { waiting.push({ done, no }); w.postMessage(o); });
  };

  const audio = new AudioContext();
  // Without this, an iPhone with its silent switch on plays nothing. Safari 17 and later.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';

  const picture = { play: 'M6 3.5v17l14-8.5z', stop: 'M5 5h14v14H5z' };
  type Voice = { source: AudioBufferSourceNode; gain: GainNode; start: number; long: number; loop: boolean };

  const option = (group: Group, at: number, make: (o: Order) => Promise<Made>, dialled: () => [number, number], quiet: Set<() => void>) => {
    const [name, about] = group.options[at], box = document.createElement('div');
    box.className = 'option';
    box.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button><h3></h3><p></p><canvas aria-hidden="true"></canvas><small></small>';
    const button = box.querySelector('button')!, path = box.querySelector('path')!, canvas = box.querySelector('canvas')!, small = box.querySelector('small')!;
    box.querySelector('h3')!.textContent = name; box.querySelector('p')!.textContent = about;
    let voice: Voice | null = null, shape: number[] = [], ask = 0, kept: Promise<AudioBuffer> | null = null;

    const show = () => {
      path.setAttribute('d', voice ? picture.stop : picture.play);
      button.setAttribute('aria-pressed', String(!!voice)); button.setAttribute('aria-label', `${voice ? 'Stop' : 'Play'} ${name}`);
    };
    const draw = () => {
      const w = canvas.width = Math.round(canvas.clientWidth * devicePixelRatio), h = canvas.height = Math.round(canvas.clientHeight * devicePixelRatio), g = canvas.getContext('2d')!;
      let done = 0;
      if (voice) { const t = Math.max(0, audio.currentTime - voice.start); done = voice.loop ? t % voice.long / voice.long : t / voice.long; }
      const bars = shape.length || 120, step = w / bars;
      for (let i = 0; i < bars; i++) {
        const tall = Math.max((shape[i] ?? 0) * h, devicePixelRatio);
        g.fillStyle = voice && i / bars < done ? '#e5b45c' : '#4d7780';
        g.fillRect(i * step, (h - tall) / 2, step * .66, tall);
      }
      if (voice) requestAnimationFrame(draw);
    };
    const stop = () => {
      ask++; button.removeAttribute('aria-busy');
      if (voice) { voice.source.onended = null; voice.gain.gain.setTargetAtTime(0, audio.currentTime, .02); voice.source.stop(audio.currentTime + .15); voice = null; }
      show(); draw();
    };
    quiet.add(stop);
    const calculate = async () => {
      const [strength, metres] = dialled();
      const m = await make({ id: group.first + at, strength, metres, seed: 1 + Math.floor(Math.random() * 65000), rate: audio.sampleRate });
      const buffer = audio.createBuffer(2, m.n, audio.sampleRate);
      buffer.copyToChannel(m.wave.subarray(0, m.n), 0); buffer.copyToChannel(m.wave.subarray(m.n), 1);
      shape = Array.from({ length: 120 }, (_, i) => { let top = 0; for (let k = Math.floor(i * m.n / 120); k < Math.floor((i + 1) * m.n / 120); k += 5) top = Math.max(top, Math.abs(m.wave[k])); return top; });
      small.textContent = `${buffer.duration.toFixed(1)} s${group.loop ? ' loop' : ''}, calculated in ${(m.ms / 1000).toFixed(2)} s`;
      return buffer;
    };
    // Music is always the same, so it is calculated once, ahead of the first tap.
    const ready = () => kept ??= calculate().catch(e => { kept = null; throw e; });
    button.onclick = async () => {
      // An iPhone only allows sound that is asked for during a tap, so this comes before any waiting.
      if (audio.state !== 'running') audio.resume().catch(fail);
      if (voice || button.hasAttribute('aria-busy')) return stop();
      for (const other of quiet) other();
      const mine = ++ask;
      button.setAttribute('aria-busy', 'true');
      try {
        const buffer = await (group.loop ? ready() : calculate());
        if (mine !== ask) return;
        const source = audio.createBufferSource(), gain = audio.createGain();
        source.buffer = buffer; source.loop = !!group.loop; source.connect(gain).connect(limit);
        source.onended = () => { voice = null; show(); draw(); };
        source.start();
        voice = { source, gain, start: audio.currentTime, long: buffer.duration, loop: !!group.loop };
        note.textContent = '';
      } catch (e) { if (mine === ask) fail(e); }
      if (mine === ask) { button.removeAttribute('aria-busy'); show(); draw(); }
    };
    show();
    addEventListener('resize', draw);
    return { box, ready: () => ready().then(draw), draw };
  };

  // Each sound stays below the limit alone. This only acts when music and a strike together would go over it.
  const limit = audio.createDynamicsCompressor();
  limit.threshold.value = -3; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = .002; limit.release.value = .15;
  // The browser's limiter raises everything a little by itself; this takes it back.
  const level = audio.createGain(); level.gain.value = 10 ** (-1.71 / 20);
  limit.connect(level).connect(audio.destination);

  const page = document.getElementById('groups')!;
  for (const group of groups) {
    const section = document.createElement('section'), title = document.createElement('h2');
    title.textContent = group.title; section.append(title);
    if (group.about) { const p = document.createElement('p'); p.textContent = group.about; section.append(p); }
    const values: [number, number] = [0, 0];
    if (group.dials) {
      const dials = document.createElement('div'); dials.className = 'dials';
      group.dials.forEach((d, i) => {
        const label = document.createElement('label'), out = document.createElement('output'), input = document.createElement('input');
        input.type = 'range'; input.min = '0'; input.max = '1'; input.step = 'any';
        input.value = String(((d.start - d.from) / (d.to - d.from)) ** (1 / d.curve));
        const read = () => { values[i] = d.from + (d.to - d.from) * Number(input.value) ** d.curve; out.textContent = d.unit(values[i]); input.setAttribute('aria-valuetext', d.unit(values[i])); };
        input.oninput = read; read();
        label.append(d.name, out, input); dials.append(label);
      });
      section.append(dials);
    }
    const make = workshop(), quiet = new Set<() => void>();
    const options = group.options.map((_, i) => option(group, i, make, () => values, quiet));
    section.append(...options.map(o => o.box)); page.append(section);
    for (const o of options) { o.draw(); if (group.loop) o.ready().catch(fail); }
  }
})();
