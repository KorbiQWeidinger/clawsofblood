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

/** How each biome hands out its triangles: with a buffer of loose particles or without, and by which doors. `middle` is about
 * the middle of a field of it in the one world, `stands` what its door for things that stand wants behind the place. */
const BIOMES = {
  voltwood: { loose: true, isle: 16, land: 'land', middle: [0, -45], stands: [[]], gallery: (x, b, kind, n, lod, tx = 0, tz = 0) => x.voltwood_gallery(...b, kind, n, lod, tx, tz) },
  coralmere: { land: 'square', middle: [1300, 0], stands: [[0], [1]], gallery: (x, b, kind, n, lod) => x.coralmere_shape(...b, kind * 10000 + n, lod) },
  cinderscar: { land: 'tile', middle: [0, 1300], stands: [[]], gallery: (x, b, kind, n, lod) => x.cinderscar_gallery(...b, kind, n, lod) },
  rimefall: { land: 'square', middle: [0, -1300], stands: [[0], [1]], gallery: (x, b, kind, n, lod) => x.rimefall_shape(...b, kind * 10000 + n, lod) },
  echospire: { land: 'tile', middle: [-1300, 0], stands: [[]], gallery: (x, b, kind, n, lod) => x.echospire_gallery(...b, kind, n, lod) },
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
    try { back = call(x, buffers()); } catch (e) { await open(); return `failed: ${String(e.message).slice(0, 60)}`; }
    const hash = crypto.createHash('sha1'); let total = 0;
    for (const k of kinds) {
      const words = new Uint32Array(x.memory.buffer, at[k], bytes(k).length / 4); let end = words.length;
      while (end && !words[end - 1]) end--;
      hash.update(new Uint8Array(x.memory.buffer, at[k], end * 4)); hash.update(`|${end}|`); total += end * 4;
    }
    return `${back} ${total} ${hash.digest('hex').slice(0, 16)}`;
  };
  const say = (what, line) => console.log(`${name} ${where} ${what} ${line}`);
  /** What a door writes as numbers: `call` gets the buffer and its length and returns how many it wrote. */
  const doubles = call => { const n = call(at.out, ROOM.out / 8); return Array.from(new Float64Array(x.memory.buffer, at.out, n)); };
  const summed = list => `${list.length} ${crypto.createHash('sha1').update(Buffer.from(new Float64Array(list).buffer)).digest('hex').slice(0, 16)}`;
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
    // A distance for which an asset has no form fails three times, and is left out from then on.
    const fails = [0, 0, 0, 0];
    for (const n of numbers) for (let lod = 0; lod < 4; lod++) {
      if (fails[lod] > 2) continue;
      // An island of Voltwood comes as the squares of ground it covers, with what stands on it.
      let squares = [[0, 0]];
      if (how.isle && line.split('|')[5] === 'isle') {
        // Islands are large: only the numbers their line names, close by and far away.
        if (!listed.split(',').includes(String(n)) || lod % 2) continue;
        const f = doubles((p, n_) => x.voltwood_isle(p, n_, +kind, n) && 7); if (!f.length) continue;
        squares = []; for (let tz = Math.floor(f[4] / how.isle); tz <= Math.floor(f[6] / how.isle) && squares.length < 9; tz++) for (let tx = Math.floor(f[3] / how.isle); tx <= Math.floor(f[5] / how.isle) && squares.length < 9; tx++) squares.push([tx, tz]);
        if (!lod) say(`isle ${word} ${n}`, summed(doubles((p, n_) => x.voltwood_isle_props(p, n_, +kind, n) * 7)));
      }
      for (const [tx, tz] of squares) {
        const made_ = await made((x, b) => how.gallery(x, b, +kind, n, lod, tx, tz)); fails[lod] = made_.startsWith('failed') ? fails[lod] + 1 : 0;
        say(`asset ${word} ${n} ${lod}${squares.length > 1 ? ` ${tx} ${tz}` : ''}`, made_);
      }
    }
  }
  // Squares of land: around the start, and far out in every direction, at every level of detail.
  const roll = dice(20270102), places = [[0, 0], [-1, 0], [0, -1], [1, 1], [2, -3], [-4, 2]];
  for (let i = 0; i < 18; i++) places.push([roll() % 97 - 48, roll() % 97 - 48]);
  // In the one world a biome has land only in its own fields. How wide a square is differs, so the middle of a field is asked
  // for as every width would number it.
  const widths = [16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024];
  if (where === 'world') for (const w of widths) places.push([Math.round(how.middle[0] / w), Math.round(how.middle[1] / w)]);
  // What stands where: trees, stones and whatever else a creature can bump into.
  for (const [px, pz] of [[0, 0], [-96, -180], [64, 200], how.middle, [how.middle[0] + 150, how.middle[1] - 90], [5120, -7040], [-9000, 3300]]) {
    for (const more of how.stands) {
      const door = x[`${name}_props`] ?? x[`${name}_stands`], n = door(at.out, ROOM.out / 8, px, pz, 160, ...more), words = new Float64Array(x.memory.buffer, at.out, ROOM.out / 8);
      let end = Math.min(words.length, n * 16); while (end && !words[end - 1]) end--;
      say(`stands ${px} ${pz} ${more.join('')}`, `${n} ${summed(Array.from(words.subarray(0, end)))}`);
    }
  }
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
