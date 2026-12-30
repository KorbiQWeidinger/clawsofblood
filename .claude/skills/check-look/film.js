// Flies through far-apart places of a biome and makes a film of it, with a sheet of single pictures to look at.
//
//   node film.js ADDRESS FOLDER [SEEDS [SECONDS]]
//
// SEEDS is a list such as 0,1,2: each number is a place of its own, 0 is the start. A place can also be given as x/z/yaw,
// for a spot somebody complained about. SECONDS is how long to fly at each, 2 if not given; three places take about a
// minute. The camera steers round rock and trunks by itself, so before you call something a fault, make sure it is not the pilot.
// Look at sheet.jpg first, then at single pictures in the folder of a place.
// DIST names another built site than ./dist. TALL is the height of the pictures, 270 if not given.
const { site, save } = require('./browser.js');
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os');

const FPS = 8;

/** Moves the camera on by `dt`, away from whatever stands in the way. Runs in the page. */
const fly = async ([w, h, dt, place]) => {
  const V = window.voltwood, c = V.cam; V.clock += dt;
  if (place?.includes('/')) {
    [c.x, c.z, c.yaw] = place.split('/').map(Number); c.y = Math.max(c.floor(c.x, 14, c.z), -20) + 3;
    c.pitch = -.08; window.turning = 0; V.instant = true;
  } else if (place) {
    // A place that follows from the number alone. Open air is no place to start.
    const seed = +place; let s = seed * 48271 + 11; const roll = () => (s = s * 48271 % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) {
      c.x = seed ? (roll() - .5) * 12000 : 0; c.z = seed ? (roll() - .5) * 12000 : 6; c.yaw = seed ? roll() * 6.28 : .3;
      const ground = c.floor(c.x, 14, c.z); c.y = ground + 3;
      if (ground > -20 && !c.solid(c.x, c.y, c.z)) break;
    }
    c.pitch = -.08; window.turning = 0; V.instant = true;
  } else {
    const trunks = V.stands.filter(s => s.d < 30).map(s => [s.p.x, s.p.z, 2.6 * s.p.size]);
    const free = yaw => {
      for (const d of [2, 5, 9, 14, 20]) {
        const x = c.x + Math.sin(yaw) * d, z = c.z - Math.cos(yaw) * d;
        if ([-1, 1].some(s => c.solid(x + Math.cos(yaw) * s, c.y, z + Math.sin(yaw) * s)) || trunks.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 1)) return d;
      }
      return 99;
    };
    let best = 0, far = -1; for (const o of [0, .2, -.2, .45, -.45, .8, -.8, 1.3, -1.3, 2, -2]) { const f = free(c.yaw + o); if (f > far) { far = f; best = o; } if (f === 99) break; }
    window.turning += (Math.max(-1.1, Math.min(1.1, best * 1.6)) - window.turning) * Math.min(1, dt * 4); c.yaw += window.turning * dt;
    const pace = Math.min(9, far * 1.2), x = c.x + Math.sin(c.yaw) * pace * dt, z = c.z - Math.cos(c.yaw) * pace * dt;
    if (!c.solid(x, c.y, z)) { c.x = x; c.z = z; }
    const ground = Math.max(...[0, 4, 8].map(d => c.floor(c.x + Math.sin(c.yaw) * d, c.y + .5, c.z - Math.cos(c.yaw) * d))), y = ground < -20 ? Math.max(1, c.y - .3) : ground + 3;
    c.y += Math.max(-3, Math.min(4, (y - c.y) * 1.5)) * dt;
  }
  await V.settle(w, h);
  return { url: V.shot(w, h), at: [c.x, c.y, c.z].map(Math.round), triangles: V.stats().triangles };
};

(async () => {
  const [address, folder, seeds = '0,1,2', seconds = '2'] = process.argv.slice(2);
  if (!folder) throw Error('usage: film.js ADDRESS FOLDER [SEEDS [SECONDS]]');
  const tall = +(process.env.TALL || 270), wide = Math.round(tall * 16 / 9 / 2) * 2, todo = seeds.split(','), all = [...todo], name = place => place.replaceAll('/', '_');
  const { open, close } = await site(process.env.DIST);
  try {
    const visit = async place => {
      const page = await open(address); let most = 0, from;
      for (let i = 0; i < seconds * FPS; i++) {
        const r = await page.evaluate(fly, [wide, tall, 1 / FPS, i ? null : place]);
        from ??= r.at; most = Math.max(most, r.triangles); save(`${folder}/${name(place)}/${String(i).padStart(4, '0')}.png`, r.url);
      }
      console.log(`place ${place}: from ${from.join(', ')}, at most ${most.toLocaleString('en')} triangles`); await page.close();
    };
    // A few places at once; each page carves its own forest.
    await Promise.all(Array.from({ length: Math.min(todo.length, Math.max(1, os.cpus().length >> 1), 4) }, async () => { while (todo.length) await visit(todo.shift()); }));
  } finally { await close(); }
  const list = `${folder}/list.txt`, films = all.map(name).map(seed => { const out = `${folder}/${seed}.mp4`; execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${folder}/${seed}/%04d.png`, '-pix_fmt', 'yuv420p', '-crf', '20', out]); return out; });
  fs.writeFileSync(list, all.map(name).map(seed => `file '${seed}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-i', list, '-c', 'copy', `${folder}/film.mp4`]);
  // One row a place, four pictures of each.
  const step = Math.max(1, Math.floor(seconds * FPS / 4));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${folder}/film.mp4`, '-vf', `select=not(mod(n\\,${step})),tile=4x${all.length}`, '-frames:v', '1', `${folder}/sheet.jpg`]);
  fs.rmSync(list); for (const f of films) fs.rmSync(f);
  console.log(`${folder}/film.mp4 and ${folder}/sheet.jpg`);
})().catch(e => { console.error(e.message); process.exit(1); });
