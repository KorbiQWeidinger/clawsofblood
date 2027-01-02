// Plays sounds by the name of what happens. Pages load it with one line, `<script src="../../sounds/sound.js"></script>`, and call:
//
//   Sound.scene('forest')                 starts a place: its music, and what is heard there now and then
//   Sound.play('forest.thunder', { ... }) something happens
//       strength   0 to 1
//       metres     how far away it is; far things are quieter, duller and echo more
//       pan        -1 for left to 1 for right
//       wait       true: when sound is not allowed yet, play it at the first tap instead of dropping it
//
//   Sound.prepare('hoozap.jump')          has the next one ready, for sounds that may not come a moment late
//
//   Sound.keep('forest.fall', { ... })    something that sounds on and on; call it every frame
//       strength   0 to 1, how much of it there is right now, such as how hard the wind blows
//       metres, pan as above
//       null instead of { ... } when there is none near
//
//   Sound.film('trailer', 3.2)            the sound of a film: call it for every picture, with the second it shows, or null while
//                                         there is none. Returns the second that is heard, or null while nothing is. The first
//                                         call may bring what a narrator says over it, see `SoundSaid`.
//
//   Sound.mute(true)                      silence, as the button and the M key do it
//
// Which sound belongs to what is decided in one place, `Sound.events`, `Sound.lasting`, `Sound.scenes` and `Sound.films` below.
// Browsers allow sound only after a tap, a click or a key. Until then only a film's sound is calculated. All calculating happens in
// workers, so a page only pays for starting a sound. The mute button and the M key belong to this script.
/** What a narrator says over a sound: the address of Spitblood's module (sounds/spitblood), how he sounds as `spit_style` takes it, and the lines with the second each begins at. */
type SoundSaid = { voice: string; style: readonly number[]; lines: readonly (readonly [at: number, text: string])[] };
/** The doors of Spitblood's module that are used here. */
type SpitbloodModule = BloodModule & { spit_open(): number; spit_style(id: number, numbers: number, n: number): number; spit_push(id: number, text: number, n: number, last: number): number; spit_next(id: number): number; spit_samples(id: number, out: number, n: number): number };
type SoundOrder = { id: number; strength: number; metres: number; seed: number; rate: number; said?: SoundSaid };
type SoundMade = { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; ms: number };
type SoundHow = { strength?: number; metres?: number; pan?: number; wait?: boolean };
type SoundEvent = {
  /** The sound's number in root.blood. */
  id: number;
  /** When it is heard, in words. The sound page shows this. */
  when: string;
  level: number; strength: number; metres: number;
  /** Seconds that have to pass before it is heard again. */
  gap: number;
  /** Not used by any page yet. */
  later?: boolean;
};
type SoundLasting = {
  id: number; when: string; level: number;
  /** Not chosen yet: calls are welcome, but it stays silent. */
  later?: boolean;
  /** What the loop itself is calculated with. For a wind, 0 leaves the gusts to whoever calls. */
  strength: number;
  /** From how many metres on it is silent. */
  reach: number;
};
type SoundScene = {
  id?: number; when?: string; level?: number; later?: boolean;
  /** An event that happens by itself, after a pause of between `from` and `to` seconds. */
  often?: { event: string; from: number; to: number; metres?: [number, number] };
};

// Declared with var, so that it is also `window.Sound`.
var Sound = (() => {
  const events: Record<string, SoundEvent> = {
    'forest.thunder': { id: 0, when: 'Lightning in the forest sky', level: .8, strength: .7, metres: 500, gap: 11 },
    'forest.vein': { id: 1, when: 'Lightning in a tree trunk close to you', level: .22, strength: .15, metres: 12, gap: 7 },
    'forest.owl': { id: 6, when: 'A far owl in the forest', level: .8, strength: .8, metres: 60, gap: 10 },
    'hoozap.idle': { id: 6, when: 'Hoozap, now and then, while nothing happens', level: .6, strength: .35, metres: 6, gap: 10 },
    'hoozap.hello': { id: 7, when: 'Hoozap appears, or you tap him', level: .8, strength: .65, metres: 4, gap: 1.2 },
    'hoozap.charge': { id: 9, when: 'Hoozap charges up', level: .7, strength: .7, metres: 5, gap: 2 },
    'hoozap.chest': { id: 1, when: 'Hoozap’s chest mark flickers', level: .12, strength: .1, metres: 6, gap: 9 },
    'hoozap.jump': { id: 12, when: 'The Thunder Jump', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.feather': { id: 14, when: 'The Static Feather', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.dive': { id: 15, when: 'The Storm Dive', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.shield': { id: 16, when: 'The Static Shield', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.chain': { id: 17, when: 'The Chain Lightning', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.volley': { id: 18, when: 'The Feather Volley', level: .8, strength: .8, metres: 5, gap: .2 },
    'hoozap.burst': { id: 19, when: 'The Storm Burst', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.bolt': { id: 20, when: 'The Lightning Strike', level: 1, strength: .8, metres: 5, gap: .3 },
    'dragon.drop-shot': { id: 25, when: 'The Drop Shot', level: .9, strength: .8, metres: 5, gap: .3 },
    'dragon.wave-dash': { id: 26, when: 'The Wave Dash', level: .9, strength: .8, metres: 5, gap: .3 },
    'dragon.ring-wave': { id: 27, when: 'The Ring Wave', level: .9, strength: .8, metres: 5, gap: .3 },
    'dragon.tide-jet': { id: 28, when: 'The Tide Jet', level: .9, strength: .8, metres: 5, gap: .3 },
    'dragon.whirlpool': { id: 29, when: 'The Whirlpool', level: .9, strength: .8, metres: 5, gap: .3 },
    'dragon.tsunami': { id: 30, when: 'The Tsunami', level: .9, strength: .8, metres: 5, gap: .3 },
    'coralray.breach': { id: 35, when: 'The Breach', level: .9, strength: .8, metres: 5, gap: .3 },
    'coralray.undertow': { id: 36, when: 'The Undertow', level: .9, strength: .8, metres: 5, gap: .3 },
    'coralray.disc': { id: 37, when: 'The Skip Disc', level: .9, strength: .8, metres: 5, gap: .3 },
    'lynx.claws': { id: 38, when: 'The Spark Claws', level: .9, strength: .8, metres: 5, gap: .3 },
    'lynx.pounce': { id: 39, when: 'The Branch Pounce', level: .9, strength: .8, metres: 5, gap: .3 },
    'lynx.landing': { id: 40, when: 'It lands after the Branch Pounce', level: .9, strength: .8, metres: 5, gap: .3 },
    'lynx.orb': { id: 41, when: 'The Tail Orb', level: .9, strength: .8, metres: 5, gap: .3 },
    'lynx.orb-burst': { id: 42, when: 'The ball of the Tail Orb goes off', level: .9, strength: .8, metres: 5, gap: .3 },
    'hit.strong': { id: 43, when: 'An attack that is strong against the other one’s type', level: .9, strength: .8, metres: 5, gap: .3 },
    'hit.weak': { id: 44, when: 'An attack that is weak against the other one’s type', level: .8, strength: .8, metres: 5, gap: .3 },
    'attack.fails': { id: 52, when: 'An attack that can’t work where somebody is, such as a wave under water', level: .9, strength: 1, metres: 5, gap: .3 },
    'mantis.sickle': { id: 45, when: 'The Flying Sickle', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.decoy': { id: 46, when: 'The Decoy Step', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.decoy-breaks': { id: 47, when: 'The copy of the Decoy Step breaks', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.fan': { id: 48, when: 'The Frost Fan', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.scythes': { id: 49, when: 'The Twin Scythes', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.grip': { id: 50, when: 'The Cold Grip', level: .9, strength: .8, metres: 5, gap: .3 },
    'mantis.clear': { id: 51, when: 'The Clear Ice', level: .6, strength: .8, metres: 5, gap: .3 },
    'wolf.shard-volley': { id: 58, when: 'The Shard Volley', level: .9, strength: .8, metres: 5, gap: .3 },
    'wolf.frost-lunge': { id: 59, when: 'The Frost Lunge', level: .9, strength: .8, metres: 5, gap: .3 },
    'wolf.frost-howl': { id: 60, when: 'The Frost Howl', level: .9, strength: .8, metres: 5, gap: .3 },
    'wolf.glacier-bite': { id: 61, when: 'The Glacier Bite', level: .9, strength: .8, metres: 5, gap: .3 },
    'wolf.shard-ring': { id: 62, when: 'The Shard Ring', level: .9, strength: .8, metres: 5, gap: .3 },
    'wolf.whiteout': { id: 63, when: 'The Whiteout', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.tired': { id: 13, when: 'He is too tired for a move', level: .7, strength: .8, metres: 5, gap: .25 },
    'snake.spit': { id: 21, when: 'The Ember Spit', level: .9, strength: .8, metres: 5, gap: .3 },
    'snake.lunge': { id: 22, when: 'The Blaze Lunge', level: .9, strength: .1, metres: 5, gap: .3 },
    'snake.breath': { id: 22, when: 'The Flame Breath', level: .9, strength: .8, metres: 5, gap: .3 },
    'snake.wave': { id: 23, when: 'The Heat Wave', level: .9, strength: .15, metres: 5, gap: .3 },
    'snake.eruption': { id: 23, when: 'The Eruption', level: .9, strength: .5, metres: 5, gap: .3 },
    'snake.meteor': { id: 23, when: 'The Meteor', level: .9, strength: 1, metres: 5, gap: .3 },
    'snake.portal': { id: 24, when: 'The Fire Portal', level: .9, strength: .8, metres: 5, gap: .3 },
    'magmole.toss': { id: 31, when: 'The Rock Toss', level: .9, strength: .8, metres: 5, gap: .3 },
    'magmole.burrow': { id: 32, when: 'The Burrow', level: .9, strength: .8, metres: 5, gap: .3 },
    'magmole.shell': { id: 33, when: 'The Basalt Shell', level: .9, strength: .8, metres: 5, gap: .3 },
    'magmole.quake': { id: 34, when: 'The Quake', level: .9, strength: .8, metres: 5, gap: .3 },
    'ram.charge': { id: 53, when: 'The Canyon Charge', level: .9, strength: .8, metres: 5, gap: .3 },
    'ram.ring': { id: 54, when: 'The Stone Ring', level: .9, strength: .8, metres: 5, gap: .3 },
    'ram.hammer': { id: 55, when: 'The Horn Hammer', level: .9, strength: .8, metres: 5, gap: .3 },
    'ram.step': { id: 56, when: 'The Rock Step', level: .9, strength: .8, metres: 5, gap: .3 },
    'ram.fall': { id: 57, when: 'The Mountainfall', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.beam': { id: 68, when: 'The Prism Beam', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.dart': { id: 69, when: 'The Wall Dart', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.land': { id: 70, when: 'The Wall Dart lands', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.burst': { id: 71, when: 'The Geode Burst', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.spike': { id: 72, when: 'The Tail Spike', level: .9, strength: .8, metres: 5, gap: .3 },
    'scorpyst.guard': { id: 73, when: 'The Geode Guard', level: .9, strength: .8, metres: 5, gap: .3 },
    'hoozap.gather': { id: 8, when: 'Hoozap gathers his power before the big strike', level: .8, strength: .9, metres: 5, gap: 4, later: true },
    'hoozap.strike': { id: 2, when: 'The big lightning strike attack', level: 1, strength: 1, metres: 20, gap: 1, later: true },
    'fjord.ice': { id: 67, when: 'The ice of the fjord cracks, somewhere far out', level: .7, strength: .6, metres: 120, gap: 8 },
  };
  const lasting: Record<string, SoundLasting> = {
    'forest.fall': { id: 10, when: 'Near a waterfall', level: .8, strength: 1, reach: 70 },
    'forest.wind': { id: 11, when: 'Wind in the leaves, louder in a gust', level: .55, strength: 0, reach: 70 },
    'reef.surf': { id: 74, when: 'In Coralmere', level: .5, strength: 1, reach: 70 },
    'cinder.lava': { id: 75, when: 'In Cinderscar', level: .5, strength: 1, reach: 70 },
    'fjord.wind': { id: 66, when: 'The wind over the ice of Rimefall', level: .5, strength: 0, reach: 70 },
    'canyon.wind': { id: 64, when: 'Wind in the canyons, louder in a gust', level: .6, strength: 0, reach: 70 },
    'canyon.crystals': { id: 65, when: 'Near large crystals', level: .5, strength: 1, reach: 45 },
  };
  /** One piece for a whole film, see `film`. */
  const films: Record<string, { id: number; when: string; level: number; later?: boolean }> = { trailer: { id: 76, when: 'The trailer', level: 1 } };
  const scenes: Record<string, SoundScene> = {
    film: {},
    forest: { id: 3, when: 'Exploring the forest', level: .6, often: { event: 'forest.owl', from: 35, to: 90, metres: [50, 160] } },
    fjord: { often: { event: 'fjord.ice', from: 12, to: 40, metres: [50, 260] } },
    hoozap: { often: { event: 'hoozap.idle', from: 18, to: 45 } },
    start: { id: 4, when: 'Start screen', level: .7, later: true },
    fight: { id: 5, when: 'Fights', level: .65, later: true },
  };

  const WASM = '@@SOUNDS@@';
  // Runs in a worker, so it can only use what is inside it.
  const craft = async (text: string) => {
    const x = (await WebAssembly.instantiate(Uint8Array.from(atob(text), c => c.charCodeAt(0)), {})).instance.exports as unknown as SoundsModule;
    if (x.__wasm_call_ctors) x.__wasm_call_ctors();
    let at = 0 as At<Float32Array>, held = 0;
    /** Each line, spoken by Spitblood, without the silence around it. */
    const spoken = async ({ voice, style, lines }: SoundSaid) => {
      const answer = await fetch(voice, { signal: AbortSignal.timeout(15000) }); if (!answer.ok) throw Error(`the narrator is gone: ${answer.status}`);
      const s = (await WebAssembly.instantiate(await answer.arrayBuffer(), {})).instance.exports as unknown as SpitbloodModule; s.__wasm_call_ctors?.();
      const put = (b: Uint8Array) => { const p = s.blood_alloc(b.length, 16) >>> 0; new Uint8Array(s.memory.buffer, p, b.length).set(b); return p; };
      return lines.map(([second, text]) => {
        const id = s.spit_open(), t = new TextEncoder().encode(text), all: number[] = []; s.spit_style(id, put(new Uint8Array(new Float32Array(style).buffer)), style.length); s.spit_push(id, put(t), t.length, 1);
        for (let n; n = s.spit_next(id);) { const p = s.blood_alloc(n * 4, 16) >>> 0; s.spit_samples(id, p, n); for (const v of new Float32Array(s.memory.buffer, p, n)) all.push(v); }
        const loud = (v: number) => Math.abs(v) > .01, last = all.findLastIndex(loud); return [second, new Float32Array(all.slice(Math.max(0, all.findIndex(loud) - 480), last + 2400))] as const;
      });
    };
    return async (o: SoundOrder): Promise<SoundMade> => {
      const start = performance.now(), size = x.sounds_room(o.id, o.rate) * 2;
      if (size > held) { at = (x.blood_alloc(size * 4, 16) >>> 0) as At<Float32Array>; held = size; }
      if (!at) throw Error('out of memory');
      const n = x.sounds_render(o.id, o.strength, o.metres, o.seed, o.rate, at, size);
      if (!n) throw Error(`sound ${o.id} was refused`);
      // Without the narrator the film still has its music.
      if (o.said) try {
        for (const [second, v] of await spoken(o.said)) { const p = (x.blood_alloc(v.length * 4, 16) >>> 0) as At<Float32Array>; if (!p) throw Error('out of memory'); new Float32Array(x.memory.buffer, p, v.length).set(v); x.sounds_speak(p, v.length, second, n, o.rate, at, size); }
      } catch (e) { console.error('narrator', e); }
      const side = (k: number) => new Float32Array(x.memory.buffer as ArrayBuffer, at + k * n * 4, n).slice();
      return { left: side(0), right: side(1), ms: performance.now() - start };
    };
  };
  /** A worker of its own that calculates sounds one after the other. */
  const workshop = () => {
    const code = `const ready=(${craft})(${JSON.stringify(WASM)});onmessage=async e=>{try{const r=await(await ready)(e.data);postMessage(r,[r.left.buffer,r.right.buffer])}catch(e){postMessage({error:e.message})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), w = new Worker(url);
    const waiting: { done: (m: SoundMade) => void; no: (e: Error) => void }[] = [];
    w.onmessage = e => { const f = waiting.shift()!; if (e.data.error) f.no(Error(e.data.error)); else f.done(e.data); };
    w.onerror = e => { e.preventDefault(); for (const f of waiting.splice(0)) f.no(Error(e.message || 'the worker stopped')); };
    return {
      make: (o: SoundOrder) => new Promise<SoundMade>((done, no) => { waiting.push({ done, no }); w.postMessage(o); }),
      close: () => { w.terminate(); URL.revokeObjectURL(url); },
    };
  };

  // The way to the speakers, made when it is first needed.
  let audio: AudioContext | null = null, out: DynamicsCompressorNode;
  const speakers = () => {
    if (audio) return { audio, out };
    // Without this, an iPhone with its silent switch on plays nothing. Safari 17 and later.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    audio = new AudioContext();
    // Each sound stays below the limit alone. This only acts when several together would go over it.
    out = audio.createDynamicsCompressor();
    out.threshold.value = -3; out.knee.value = 0; out.ratio.value = 20; out.attack.value = .002; out.release.value = .15;
    // The browser's limiter raises everything a little by itself; this takes it back.
    const level = audio.createGain(); level.gain.value = 10 ** (-1.71 / 20);
    out.connect(level).connect(audio.destination);
    return { audio, out };
  };
  /** Hands over a finished sound in small portions, so that even minutes of music never hold up a frame. */
  const buffer = async (m: SoundMade, rate = speakers().audio.sampleRate) => {
    const { audio } = speakers(), n = m.left.length, PORTION = 1 << 18, b = audio.createBuffer(2, n, rate);
    for (let at = 0; at < n; at += PORTION) {
      b.copyToChannel(m.left.subarray(at, at + PORTION), 0, at); b.copyToChannel(m.right.subarray(at, at + PORTION), 1, at);
      if (at + PORTION < n) await new Promise(r => setTimeout(r, 20));
    }
    return b;
  };

  // Everything below is for `play` and `scene`. The sound page only uses what is above.
  let shop: ReturnType<typeof workshop> | null = null, open = false, muted = false, place = '', turn = 0, busy = 0;
  let music: { gain: GainNode; source: AudioBufferSourceNode } | null = null, timer = 0;
  const heard: Record<string, { at: number; metres: number }> = {}, postponed = new Map<string, SoundHow>();
  const complain = (e: unknown) => console.error('sound', e);
  const allowed = () => open && !muted && !document.hidden && audio?.state === 'running';

  const play = (name: string, how: SoundHow = {}) => {
    begin();
    const it = events[name];
    if (!it) return complain(`there is no event "${name}"`);
    // All that happens in a film is in its own sound.
    if (place === 'film') return;
    if (!allowed()) { if (how.wait && !muted) postponed.set(name, how); return; }
    // Never more than a few at once: on a phone, sound must not get in the way of the picture.
    // One further away never holds back a closer one.
    const now = performance.now() / 1000, metres = how.metres ?? it.metres, last = heard[name];
    if (wanted.has(name) && metres >= REACH || last && now - last.at < it.gap && metres >= last.metres || busy > 5) return;
    heard[name] = { at: now, metres }; busy++;
    sound(name, how).catch(complain).finally(() => { busy--; });
  };
  const craftOne = async (it: SoundEvent, how: SoundHow) => {
    const { audio } = speakers();
    shop ??= workshop();
    return buffer(await shop.make({ id: it.id, strength: how.strength ?? it.strength, metres: how.metres ?? it.metres, seed: 1 + Math.floor(Math.random() * 65000), rate: audio.sampleRate }));
  };
  // Calculating takes a moment. What has to start in the same instant is calculated before, always one ahead, and so with
  // the strength and distance of its event. How far away it really is, is only known when it starts: `away` then makes it
  // quieter and duller. Up to `CLOSE` metres, which is about as far as the camera is behind him, it stays as it is; from
  // `REACH` on it is silent.
  const CLOSE = 10, REACH = 150;
  const away = (metres: number) => ({ level: Math.min(1, CLOSE / metres) * Math.min(1, Math.max(0, (REACH - metres) / (REACH - CLOSE))), hertz: 20000 * 2 ** (-Math.max(0, metres - CLOSE) / 30) });
  const wanted = new Set<string>(), stock: Record<string, Promise<AudioBuffer> | undefined> = {};
  const stockUp = () => {
    if (!open) return;
    for (const name of wanted) stock[name] ??= craftOne(events[name], {}).catch(e => { wanted.delete(name); throw e; });
  };
  const prepare = (name: string) => { begin(); if (!events[name]) return complain(`there is no event "${name}"`); wanted.add(name); stockUp(); };
  const sound = async (name: string, how: SoundHow) => {
    const it = events[name], { audio, out } = speakers(), ready = stock[name], far = wanted.has(name) ? away(how.metres ?? it.metres) : null;
    if (ready) { stock[name] = undefined; stockUp(); }
    const b = await (ready ?? craftOne(it, far ? {} : how));
    if (!allowed()) return;
    const source = audio.createBufferSource(), gain = audio.createGain(), side = audio.createStereoPanner();
    source.buffer = b; gain.gain.value = it.level * (far?.level ?? 1); side.pan.value = Math.max(-1, Math.min(1, how.pan ?? 0)) * .8;
    gain.connect(side).connect(out);
    if (far && far.hertz < 20000) {
      const dull = audio.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = far.hertz; dull.Q.value = -3;
      source.connect(dull).connect(gain);
    } else source.connect(gain);
    source.start();
    await new Promise<void>(done => { source.onended = () => { side.disconnect(); done(); }; });
  };

  type Kept = { source: AudioBufferSourceNode; gain: GainNode; dull: BiquadFilterNode; side: StereoPannerNode; set: number };
  const kept: Record<string, Kept | 'coming' | 'failed'> = {};
  const keep = (name: string, how: { strength?: number; metres?: number; pan?: number } | null) => {
    begin();
    const it = lasting[name];
    if (!it) return complain(`there is no lasting sound "${name}"`);
    if (it.later || !allowed()) return;
    if (place === 'film') how = null;
    const k = kept[name], metres = how?.metres ?? 0, near = how ? Math.max(0, 1 - metres / it.reach) : 0, strength = Math.max(0, Math.min(1, how?.strength ?? 1));
    if (!k) {
      if (!near) return;
      // It is calculated when it is first near, and then only its level, dullness and side change.
      kept[name] = 'coming';
      start(it).then(made => { kept[name] = made; }, e => { kept[name] = 'failed'; complain(e); });
      return;
    }
    // Ten times a second is enough: the changes glide.
    const { audio } = speakers(), now = audio.currentTime;
    if (typeof k === 'string' || now - k.set < .1) return;
    k.set = now;
    k.gain.gain.setTargetAtTime(it.level * strength * near ** .8 / (1 + metres / 25), now, .25);
    if (!how) return;
    k.dull.frequency.setTargetAtTime(Math.max(700, (3000 + 13000 * strength) * 2 ** (-metres / 18)), now, .25);
    k.side.pan.setTargetAtTime(Math.max(-1, Math.min(1, how.pan ?? 0)) * .8, now, .3);
  };
  const start = async (it: SoundLasting): Promise<Kept> => {
    const { audio, out } = speakers();
    shop ??= workshop();
    const b = await buffer(await shop.make({ id: it.id, strength: it.strength, metres: 0, seed: 1, rate: audio.sampleRate }));
    const source = audio.createBufferSource(), gain = audio.createGain(), dull = audio.createBiquadFilter(), side = audio.createStereoPanner();
    source.buffer = b; source.loop = true; gain.gain.value = 0; dull.type = 'lowpass'; dull.frequency.value = 2000; dull.Q.value = -3;
    source.connect(dull).connect(gain).connect(side).connect(out); source.start();
    return { source, gain, dull, side, set: 0 };
  };

  // The sound of a film is calculated as soon as it is asked for, unless it is muted. Nobody waits for it: it joins in where the film is.
  const FILM_RATE = 48000, rolls: Record<string, { whole?: AudioBuffer; source?: AudioBufferSourceNode; gain?: GainNode; from: number }> = {};
  /** Lets it fade, so that an echo is not cut off. While nothing is heard it ends at once, or it would be heard later. */
  const fade = (r: (typeof rolls)[string]) => {
    const now = audio!.currentTime; if (allowed()) { r.gain?.gain.setTargetAtTime(0, now, .35); r.source?.stop(now + 2); } else { r.source?.stop(); r.gain?.disconnect(); }
    r.source = r.gain = undefined;
  };
  const film = (name: string, at: number | null, said?: SoundSaid): number | null => {
    begin();
    const it = films[name]; if (!it) { complain(`there is no film "${name}"`); return null; }
    let roll = rolls[name];
    if (!roll) {
      if (muted) return null;
      const own = workshop(); roll = rolls[name] = { from: 0 };
      // Nothing keeps the numbers themselves once the browser has them: they are large.
      own.make({ id: it.id, strength: 1, metres: 0, seed: 1, rate: FILM_RATE, said }).finally(own.close).then(m => buffer(m, FILM_RATE)).then(b => { roll.whole = b; }, complain);
    }
    if (!allowed() || at === null) { if (roll.source) fade(roll); return null; }
    if (!roll.whole) return null;
    const { audio, out } = speakers(), heard = audio.currentTime - roll.from;
    // The picture follows it, so only somebody who goes back, or far ahead, hears it from another place.
    if (roll.source && heard > at - .3 && heard < at + 3) return heard;
    if (roll.source) fade(roll);
    const source = roll.source = audio.createBufferSource(), gain = roll.gain = audio.createGain();
    source.buffer = roll.whole; gain.gain.value = it.level; source.connect(gain).connect(out); source.onended = () => gain.disconnect();
    source.start(0, at); roll.from = audio.currentTime - at; return at;
  };

  // How much of the place is felt, 0 to 1: where another one takes over, less is heard now and then.
  let home = 1;
  const felt = (share: number) => { home = share; };
  const scene = (name: string) => {
    begin();
    if (!scenes[name]) return complain(`there is no scene "${name}"`);
    if (name === place) return;
    place = name; if (open) enter();
  };
  const enter = async () => {
    const mine = ++turn, it = scenes[place];
    clearTimeout(timer);
    if (music && audio) { const old = music; music = null; old.gain.gain.setTargetAtTime(0, audio.currentTime, .8); old.source.stop(audio.currentTime + 5); }
    if (!it) return;
    const { often } = it;
    if (often) {
      const next = () => {
        timer = window.setTimeout(() => {
          const [near, far] = often.metres ?? [events[often.event].metres, events[often.event].metres];
          if (Math.random() < home) play(often.event, { metres: near + Math.random() * (far - near), pan: often.metres ? Math.random() * 2 - 1 : 0 });
          next();
        }, 1000 * (often.from + Math.random() * (often.to - often.from)));
      };
      next();
    }
    if (it.id === undefined) return;
    // Music takes a worker of its own for a few seconds, which then gives its memory back.
    const own = workshop();
    try {
      const { audio, out } = speakers(), b = await buffer(await own.make({ id: it.id, strength: 1, metres: 0, seed: 1, rate: audio.sampleRate }));
      if (mine !== turn) return;
      const source = audio.createBufferSource(), gain = audio.createGain(), level = it.level ?? 1;
      source.buffer = b; source.loop = true; gain.gain.value = 0; gain.gain.setTargetAtTime(level, audio.currentTime, 1.5);
      source.connect(gain).connect(out); source.start(); music = { gain, source };
    } catch (e) { complain(e); } finally { own.close(); }
  };

  // The first tap opens the sound. While muted or out of sight nothing runs at all.
  const settle = async () => {
    if (!audio || !open) return;
    try { if (muted || document.hidden) await audio.suspend(); else if (audio.state !== 'running') await audio.resume(); } catch (e) { complain(e); }
    catchUp();
  };
  const catchUp = () => { if (allowed()) for (const [name, how] of [...postponed]) { postponed.delete(name); play(name, how); } };
  const tapped = () => {
    if (muted) return;
    // The browser may start the sound a moment after the tap, so what waits for it listens for that.
    speakers().audio.onstatechange = catchUp;
    if (!open) { open = true; stockUp(); if (place) enter(); }
    if (audio!.state !== 'running') settle();
  };
  const mute = (on: boolean) => {
    muted = on; postponed.clear();
    try { localStorage.setItem('wildbeat.muted', on ? '1' : ''); } catch { /* A page without storage forgets it. */ }
    show(); if (!on) tapped(); settle();
  };
  let button: HTMLButtonElement | null = null;
  const show = () => {
    if (!button) return;
    button.setAttribute('aria-pressed', String(muted)); button.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); button.title = `${muted ? 'Sound on' : 'Sound off'} (M)`;
    button.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="${muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.5a8 8 0 0 1 0 11'}"/></svg>`;
  };
  // Runs at the first call of `play`, `prepare`, `keep` or `scene`, so a page that only borrows the workshop gets no button.
  const begin = () => {
    if (button) return;
    try { muted = localStorage.getItem('wildbeat.muted') === '1'; } catch { /* See above. */ }
    button = document.createElement('button'); button.type = 'button'; button.id = 'mute';
    button.style.cssText = 'position:fixed;z-index:9;top:calc(10px + env(safe-area-inset-top));right:calc(var(--mute,12px) + env(safe-area-inset-right));width:44px;height:44px;padding:0;display:grid;place-items:center;border:0;border-radius:14px;background:var(--glass,#12292ecc);box-shadow:var(--rim,none);color:var(--ink,#dcecef);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent';
    button.addEventListener('click', () => mute(!muted));
    show(); document.body.append(button);
    // Safari counts the end of a touch as a tap, others the press of a key or a button.
    for (const kind of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) addEventListener(kind, tapped, { capture: true, passive: true });
    addEventListener('keydown', e => { if (e.code === 'KeyM' && !(e.target as Element).closest?.('input,textarea') && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) mute(!muted); });
    document.addEventListener('visibilitychange', settle);
  };

  return { events, lasting, films, scenes, film, play, prepare, keep, scene, felt, mute, workshop, speakers, buffer, get muted() { return muted; }, get music() { return !!music; } };
})();
