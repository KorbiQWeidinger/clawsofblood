// The page of Hoozap's moves: his own page, ../host.ts, with a list of moves in place of the different birds. How he moves
// is calculated in show.blood; this file starts the move that is picked and hands over what to draw.
// The address keeps the move: ?move=dive.

/** The module of the moves, in base64, put into the page by ../bundle.blood. */
declare const MOVER: string;

/** What the moves add to a scene of ../host.ts. */
type Moved = {
  body: Float32Array; rig: Float32Array; feet: Float32Array; head: Vec3; fold: number;
  /** An attack: how far he has come apart and the way he goes, how far he is ahead of the camera, and what to draw around him. */
  burst?: Float32Array; ahead?: Vec3; strike?: Pick<Strike, 'shown' | 'targets'>;
};
interface Mover {
  /** Lets time pass and says how he looks then. */
  scene(dt: number): Moved;
  controls(): void;
  stats(): Line[];
  /** Whether the address asks for an attack. */
  attacks(): boolean;
  /** The two halves of the program that draws attacks. */
  shaders: [string, string];
  /** For pictures and tests: how he looks `seconds` into a move. */
  at(key: string, seconds: number): Moved;
}

interface Window { Moves?: Promise<Mover> }

window.Moves = (async () => {
  const x = (await WebAssembly.instantiate(Uint8Array.from(atob(MOVER), c => c.charCodeAt(0)), {})).instance.exports as unknown as HoozapMovesModule;
  x.__wasm_call_ctors?.();
  // `id` is the number in show.blood. Without one he is shown as he was modelled. The numbers of attacks begin at 20.
  const LIST: { key: string; name: string; id?: number }[] = [
    { key: 'rest', name: 'Rest pose' }, { key: 'glide', name: 'Glide', id: 0 }, { key: 'flap', name: 'Flap', id: 1 }, { key: 'climb', name: 'Climb', id: 2 },
    { key: 'turn', name: 'Turn', id: 3 }, { key: 'dive', name: 'Dive', id: 4 }, { key: 'stall', name: 'Too slow', id: 5 }, { key: 'wind', name: 'Rising air', id: 6 },
    { key: 'land', name: 'Land', id: 7 }, { key: 'stand', name: 'Stand', id: 8 }, { key: 'walk', name: 'Walk', id: 9 }, { key: 'run', name: 'Run', id: 10 }, { key: 'leap', name: 'Leap', id: 11 }, { key: 'tired', name: 'Out of stamina', id: 12 },
    { key: 'thunder-jump', name: 'Thunder Jump', id: 20 }, { key: 'thunder-jump-moving', name: 'Jump at a moving target', id: 21 }, { key: 'thunder-jump-aside', name: 'Jump aside', id: 22 },
    { key: 'feather-volley', name: 'Feather Volley', id: 23 }, { key: 'thunder-shock', name: 'Thunder Shock', id: 24 }, { key: 'lightning-strike', name: 'Lightning Strike', id: 25 },
    { key: 'static-feather', name: 'Static Feather', id: 26 }, { key: 'storm-dive', name: 'Storm Dive', id: 27 }, { key: 'static-shield', name: 'Static Shield', id: 28 }, { key: 'chain-lightning', name: 'Chain Lightning', id: 29 },
  ];
  const SEEN = 172, TEXT = 65536, at = (x.blood_alloc(SEEN * 4, 16) >>> 0) as At<Float32Array>; if (!at) throw Error('out of memory');
  let now = LIST[1], id = 0n, slow = false, seen = new Float32Array(SEEN);
  const textAt = (x.blood_alloc(TEXT, 16) >>> 0) as At<Uint8Array>; if (!textAt) throw Error('out of memory');
  const text = (half: number) => { const n = x.hoozap_moves_shader(half, textAt, TEXT); return new TextDecoder().decode(new Uint8Array(x.memory.buffer, textAt, n)); };
  const start = (key: string) => {
    now = LIST.find(m => m.key === key) ?? LIST[1];
    if (id) x.hoozap_moves_end(id);
    id = now.id === undefined ? 0n : x.hoozap_moves_start(now.id);
  };
  // Standing he looks the way he would fly: along -z.
  const STANDS: Moved = { body: new Float32Array([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0]), rig: new Float32Array(28), feet: new Float32Array(8), head: [0, 0, 0], fold: 0 };
  const scene = (dt: number): Moved => {
    if (!id) return STANDS;
    // The module takes a tenth of a second at once at most.
    for (let left = dt * (slow ? .25 : 1); left > 0; left -= .1) x.hoozap_moves_go(id, Math.min(left, .1));
    if (!x.hoozap_moves_see(id, at, SEEN)) throw Error('the move is gone');
    seen = new Float32Array(x.memory.buffer, at, SEEN).slice();
    return { body: seen.subarray(0, 12), rig: seen.subarray(12, 40), feet: seen.subarray(90, 98), head: [seen[40], seen[41], seen[42]], fold: 0,
      burst: new Float32Array([seen[59], seen[76], seen[77], seen[78]]), ahead: [seen[61], seen[62], seen[63]], strike: (now.id ?? 0) < 20 ? undefined : { shown: new Float32Array([...seen.subarray(48, 76), ...seen.subarray(98, 98 + 28 * (seen[79] - 1))]), targets: new Float32Array([...seen.subarray(81, seen[80] ? 90 : 81), ...seen.subarray(154, 154 + 9 * Math.max(0, seen[80] - 1))]) } };
  };
  const controls = () => {
    const box = document.createElement('div'); box.className = 'glass tabs moves'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Moves'); document.getElementById('bar')!.prepend(box);
    const button = (text: string, on: boolean, act: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => act(b)); return b; };
    start(new URLSearchParams(location.search).get('move') ?? 'glide');
    const all = LIST.map(m => button(m.name, m === now, () => {
      start(m.key); all.forEach((b, i) => b.setAttribute('aria-pressed', String(LIST[i] === now)));
      history.replaceState(null, '', `${location.pathname}?move=${m.key}${location.hash}`);
    }));
    box.append(...all); Look.one(box);
    document.getElementById('bar')!.lastElementChild!.append(button('Slow motion', false, b => { slow = !slow; b.setAttribute('aria-pressed', String(slow)); }));
  };
  const stats = (): Line[] => id ? [['km/h', Math.round(seen[44] * 3.6)], [seen[45] < 0 ? 'm/s down' : 'm/s up', Math.abs(seen[45]).toFixed(1)], ...(seen[80] && Math.min(seen[86], seen[87]) < 2 ? [[seen[86] < seen[87] ? 'hit' : 'missed', `${Math.round(seen[85] * 100)} health left`] as Line] : [])] : [];
  const attacks = () => (LIST.find(m => m.key === new URLSearchParams(location.search).get('move'))?.id ?? 0) >= 20;
  return { scene, controls, stats, attacks, shaders: [text(0), text(1)], at: (key, seconds) => { start(key); return scene(seconds); } };
})();
