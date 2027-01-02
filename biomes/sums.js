// Prints one checksum for every asset, square of land and shader of every biome, as the graphics card gets them.
//
//   node biomes/sums.js [BIOME...] > sums.txt
//
// For a change that must leave every shape as it is, such as moving code into a shared place: run it before and after
// (`./build.sh` first, it reads the modules in build/ and build/world/), and compare the two files. The same number has to
// give the same thing, so "fern 4821" may not become another fern. A line is: biome, alone or in the one world, what it
// is, its numbers, then how many bytes it has and their checksum. Nothing checks these sums by itself: a look that is
// changed on purpose changes them.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOM = { out: 12 << 20, index: 6 << 20, loose: 4 << 20, counts: 256, text: 1 << 18 };
/** Numbers that follow from `seed` alone. */
const dice = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 374761393 >>> 0, (seed ^= seed >>> 13) >>> 0);

/** How each biome hands out its triangles: with a buffer of loose particles or without, and by which doors. */
const BIOMES = {
  voltwood: { loose: true, land: 'land', shape: null, gallery: (x, b, kind, n, lod) => x.voltwood_gallery(...b, kind, n, lod, 0, 0) },
  coralmere: { land: 'square', gallery: (x, b, kind, n, lod) => x.coralmere_shape(...b, kind * 10000 + n, lod) },
  cinderscar: { land: 'tile', gallery: (x, b, kind, n, lod) => x.cinderscar_gallery(...b, kind, n, lod) },
  rimefall: { land: 'square', gallery: (x, b, kind, n, lod) => x.rimefall_shape(...b, kind * 10000 + n, lod) },
  echospire: { land: 'tile', gallery: (x, b, kind, n, lod) => x.echospire_gallery(...b, kind, n, lod) },
};

const sums = async (name, file, where) => {
  const how = BIOMES[name], module = await WebAssembly.compile(fs.readFileSync(file));
  let x, at;
  const open = async () => {
    x = (await WebAssembly.instantiate(module, {})).exports; x.__wasm_call_ctors?.(); at = {};
    for (const k in ROOM) { at[k] = x.blood_alloc(ROOM[k] * (k === 'counts' ? 4 : 1), 16) >>> 0; if (!at[k]) throw Error('no room'); }
  };
  await open();
  const bytes = (k, n = ROOM[k] * (k === 'counts' ? 4 : 1)) => new Uint8Array(x.memory.buffer, at[k], n);
  const kinds = ['out', 'index', ...(how.loose ? ['loose'] : []), 'counts'];
  const buffers = () => kinds.flatMap(k => [at[k], k === 'counts' ? ROOM.counts : ROOM[k] / 4]);
  /** Runs one door and sums up whatever it wrote. A door that fails says so, and the module starts anew. */
  const made = async call => {
    for (const k of kinds) bytes(k).fill(0);
    let back;
    try { back = call(x, buffers()); } catch (e) { await open(); return 'failed'; }
    const hash = crypto.createHash('sha1'); let total = 0;
    for (const k of kinds) {
      const words = new Uint32Array(x.memory.buffer, at[k], bytes(k).length / 4); let end = words.length;
      while (end && !words[end - 1]) end--;
      hash.update(new Uint8Array(x.memory.buffer, at[k], end * 4)); hash.update(`|${end}|`); total += end * 4;
    }
    return `${back} ${total} ${hash.digest('hex').slice(0, 16)}`;
  };
  const say = (what, line) => console.log(`${name} ${where} ${what} ${line}`);
  const text = call => { const n = call(at.text, ROOM.text); return n ? Buffer.from(bytes('text', n)).toString() : ''; };

  // Shaders, with their whole text: a changed letter is a changed picture.
  for (let id = 0; id < 64; id++) {
    const s = text((p, n) => x[`${name}_shader`](id, p, n));
    if (s) say(`shader ${id}`, `${s.length} ${crypto.createHash('sha1').update(s).digest('hex').slice(0, 16)}`);
  }
  // Every asset of the index, at the numbers its line names and at twenty more, for every distance.
  for (const line of text((p, n) => x[`${name}_assets`](p, n)).split('\n')) {
    const [kind, word, , , , , listed] = line.split('|'); if (!word) continue;
    const roll = dice(+kind * 7919 + 13), numbers = [...new Set([...(listed ? listed.split(',').map(Number) : [1, 2, 3, 4]), ...Array.from({ length: 20 }, () => 1 + roll() % 9000)])];
    // A distance for which an asset has no form fails at its first number, and is left out from then on.
    const none = new Set();
    for (const n of numbers) for (let lod = 0; lod < 4; lod++) {
      if (none.has(lod)) continue;
      const line = await made((x, b) => how.gallery(x, b, +kind, n, lod)); if (line === 'failed' && n === numbers[0]) none.add(lod);
      say(`asset ${word} ${n} ${lod}`, line);
    }
  }
  // Squares of land: around the start, and far out in every direction, at every level of detail.
  const roll = dice(20270102), places = [[0, 0], [-1, 0], [0, -1], [1, 1], [2, -3], [-4, 2]];
  for (let i = 0; i < 18; i++) places.push([roll() % 97 - 48, roll() % 97 - 48]);
  for (let level = 0; level < 5; level++) for (const [tx, tz] of places) say(`land ${tx} ${tz} ${level}`, await made((x, b) => x[`${name}_${how.land}`](...b, tx, tz, level)));
};

(async () => {
  const root = path.resolve(__dirname, '..', 'build'), wanted = process.argv.slice(2);
  for (const name of wanted.length ? wanted : Object.keys(BIOMES)) {
    if (!BIOMES[name]) throw Error(`no biome ${name}`);
    for (const [where, file] of [['alone', `${root}/${name}.wasm`], ['world', `${root}/world/${name}.wasm`]]) {
      if (!fs.existsSync(file)) throw Error(`${file} is missing, run ./build.sh first`);
      await sums(name, file, where);
    }
  }
})().catch(e => { console.error(e.message); process.exit(1); });
