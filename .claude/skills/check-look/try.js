// Tries the built game by hand, on the graphics card of a Mac: some pages side by side in one Chrome that nobody sees.
//
//   node try.js FOLDER puddrake        one family, while working on it
//   node try.js FOLDER                 all, once before a merge
//   node try.js FOLDER [CASE...] [--side=2] [--at=ADDRESS] [--list]
//   node try.js --speed=1,2,3,4
//
// Pictures go to FOLDER/CASE, outside the repository. A CASE is a name or its beginning; without one all run.
// What is tried is in cases.js. DIST names another built site than ./dist, --at the address of one that is served elsewhere, such as a preview. --side is how many pages run at once; each takes about 1.2 GB of memory.
// --speed measures how fast that many pages run side by side.
// It ends with 0 when all is ok, 1 when something is wrong, and 2 when the computer was too slow to judge some of it.
// No page can reach anything but the site itself, so nobody joins real players.
const { playwright, serve } = require('./browser.js'), { cases, still } = require('./cases.js');
const fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process');

/** Seconds a case may take, pictures in a second below which nothing can be judged, and the memory above which fewer pages run at once if --side is not given. */
const LONGEST = 120, SLOW = 15, FULL = 3e9;
const load = () => os.loadavg().map(n => n.toFixed(0)).join(' '), seconds = since => ((performance.now() - since) / 1000).toFixed(1);

const out = (command, words) => new Promise(done => execFile(command, words, { encoding: 'utf8', maxBuffer: 1e8 }, (_, said) => done(said ?? '')));

/** What comes of a promise, or null when it fails or takes too long, as with a page that hangs. */
const soon = promise => Promise.race([promise, new Promise(done => setTimeout(done, 10000, null).unref())]).catch(() => null);

/** One page of its own, and what a case needs to use it. */
const open = async (browser, url, device, folder) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...device, serviceWorkers: 'block' }), wrong = [], home = new URL(url).origin;
  // What the page asks for elsewhere is stopped and told. Chrome itself knows no other address either, see `start`.
  await context.route(u => u.origin !== home && !/^(data|blob):$/.test(u.protocol), r => { wrong.push(`it asked for ${r.request().url()}`); return r.abort(); });
  await context.routeWebSocket(/.*/, w => { wrong.push(`it wanted to connect to ${w.url()}`); return w.close(); });
  // The clock of the tests goes with the pictures, as that of the game does: it also counts no more than a tenth of a second for one.
  await context.addInitScript(() => {
    // Fewer helpers that grow the world: the Mac is not ours alone, and a page needs a little less memory.
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 });
    const beat = window.beat = { time: 0, gaps: [], fps(n = Infinity) { const g = this.gaps.slice(-n), all = g.reduce((a, b) => a + b, 0); return all ? 1000 * g.length / all : 0; } }; let last = 0;
    const tick = now => { requestAnimationFrame(tick); if (last) { beat.gaps.push(now - last); beat.time += Math.min(.1, (now - last) / 1000); } last = now; }; requestAnimationFrame(tick);
  });
  const page = await context.newPage(); let step = 'opening', shots = 0, asked = 0, said = '';
  page.on('pageerror', e => wrong.push(`page error: ${e.message}`)); page.on('console', m => { if (m.type() === 'error') wrong.push(`console: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) wrong.push(`${r.status()} for ${r.url()}`); }); page.on('crash', () => wrong.push('the page crashed'));
  /** Whether `test` holds within that many seconds of the game. It is asked in every picture, so a slow computer only takes longer. */
  const seen = async (test, arg, most) => {
    const all = await page.waitForFunction(([test, arg, key, most]) => {
      const mine = window.asked?.key === key ? window.asked : (window.asked = { key, test: (0, eval)(`(${test})`), until: (window.beat?.time ?? 0) + most });
      return mine.test(arg) ? 'yes' : beat.time > mine.until ? 'no' : '';
    }, [String(test), arg, ++asked, most], { polling: 'raf', timeout: LONGEST * 1000 }); return await all.jsonValue() === 'yes';
  };
  const t = {
    page, url, wrong, seen, at(what) { step = what; }, note(what) { said += `${said && '; '}${what}`; }, get step() { return step; }, get said() { return said; },
    /** Waits until `test` holds in the page, looking in every picture it draws. */
    async until(what, test, arg, most) { if (!await seen(test, arg, most)) throw Error(`waited ${most} s of the game for ${what}`); },
    async picture(name) { if (folder) await page.screenshot({ path: path.join(folder, `${String(++shots).padStart(2, '0')}-${name}.jpg`), type: 'jpeg', quality: 85 }); },
    /** Pictures in a second: all along, and in the last hundred. Null when the page does not answer any more. */
    fps: () => soon(page.evaluate(() => [beat.fps(), beat.fps(100)])),
    close: () => context.close(),
  };
  return t;
};

const start = url => playwright().chromium.launch({
  channel: 'chrome', headless: true, args: [
    '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
    // Pages in the background would be slowed down.
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    `--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE ${new URL(url).hostname}`,
  ],
});

/** The memory of this Chrome and all its processes together, in bytes, as macOS counts it: what they share counts once. */
const memory = async () => {
  const all = (await out('ps', ['-Ao', 'pid=,ppid=,comm='])).trim().split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)), ours = new Set();
  for (let more = true; more;) { more = false; for (const [, pid, from, name] of all) if (!ours.has(pid) && name.includes('Chrome') && (ours.has(from) || from === String(process.pid))) { ours.add(pid); more = true; } }
  const said = ours.size ? await out('footprint', ['-f', 'bytes', ...[...ours].flatMap(p => ['-p', p])]) : '', sums = [...said.matchAll(/(?:Total footprint|Footprint): (\d+)/gi)].map(m => Number(m[1])); return Math.max(0, ...sums);
};

/** Tries one case and says so in a line: 'ok', 'wrong', or 'slow' when it went wrong but the pictures came too slowly to judge. */
const run = async (browser, url, one, root) => {
  const folder = path.join(root, one.name), since = performance.now(); let t, error = '', timer;
  fs.rmSync(folder, { recursive: true, force: true }); fs.mkdirSync(folder, { recursive: true });
  try {
    t = await open(browser, url, one.device, folder);
    await Promise.race([one.run(t), new Promise((_, no) => { timer = setTimeout(() => no(Error(`not done after ${LONGEST} s`)), LONGEST * 1000); })]);
  } catch (e) { error = `${t?.step ?? 'opening'}: ${e.message.split('\n')[0]}`; }
  clearTimeout(timer); const rate = await t?.fps(), [fps, lately] = rate ?? [0, 0]; if (!rate) error ||= 'the page does not answer'; if (error && t) await soon(t.picture('wrong')); if (t) await soon(t.close());
  // What the page itself complains of is wrong at any speed.
  const told = [...new Set(t?.wrong ?? [])], result = told.length ? 'wrong' : !error ? 'ok' : rate && Math.min(fps, lately) < SLOW ? 'slow' : 'wrong', all = [...error ? [error] : [], ...told].slice(0, 4).join(' | ').slice(0, 600);
  console.log(`${one.name.padEnd(20)} ${seconds(since).padStart(5)} s  ${fps.toFixed(0).padStart(2)} fps  ${result === 'ok' ? `ok  ${t.said}` : result === 'slow' ? `TOO SLOW TO JUDGE, at last ${lately.toFixed(0)} fps  ${all}` : `WRONG  ${all}`}`); return { result, fps };
};

/** How fast pages run side by side: pictures in a second, the slowest twentieth of them, and a clock that should tick 50 times a second. */
const speed = async (browser, url, many) => {
  const before = load(), pages = await Promise.all(Array.from({ length: many }, () => open(browser, url)));
  try {
    const since = performance.now(); await Promise.all(pages.map((t, i) => still(t, i % 4))); const ready = seconds(since);
    const all = await Promise.all(pages.map(t => t.page.evaluate(() => new Promise(done => {
      let ticks = 0; const began = performance.now(), from = beat.gaps.length, clock = setInterval(() => ticks++, 20);
      setTimeout(() => { clearInterval(clock); const all = beat.gaps.slice(from).sort((a, b) => a - b), s = (performance.now() - began) / 1000; done({ fps: all.length / s, slow: all[Math.floor(all.length * .95)], ticks: ticks / s }); }, 5000);
    }))));
    const list = k => all.map(a => a[k].toFixed(0)).join(' '); console.log(`${many} side by side: fps ${list('fps')} | slowest 5 % of pictures, ms ${list('slow')} | ticks of 50 ${list('ticks')} | in the game after ${ready} s | ${(await memory() / 1e9).toFixed(1)} GB | load ${before}`);
    for (const w of new Set(pages.flatMap(t => t.wrong))) console.log(`  WRONG ${w}`);
  } finally { await Promise.all(pages.map(t => t.close())); }
};

(async () => {
  const words = process.argv.slice(2), flags = Object.fromEntries(words.filter(w => w.startsWith('--')).map(w => { const [k, v = ''] = w.slice(2).split(/=(.*)/s); return [k, v]; })), [folder, ...wanted] = words.filter(w => !w.startsWith('--'));
  const odd = Object.keys(flags).find(k => !['side', 'at', 'list', 'speed'].includes(k)); if (odd) throw Error(`there is no --${odd}`);
  const all = cases(playwright()); if ('list' in flags) { for (const c of all) console.log(c.name); return; }
  if (process.platform !== 'darwin') throw Error('this runs on the graphics card of a Mac. Elsewhere use pictures.js');
  const measure = flags.speed?.split(',').map(Number), side = Number(flags.side || 2); if (!(side >= 1) || measure?.some(n => !(n >= 1))) throw Error('--side and --speed want numbers from 1 on');
  const unknown = wanted.find(w => !all.some(c => c.name.startsWith(w))); if (unknown) throw Error(`there is no case "${unknown}", see --list`);
  if (!measure) {
    if (!folder) throw Error('usage: try.js FOLDER [CASE...] [--side=2] [--at=ADDRESS] [--list], or --speed=1,2,4');
    const repository = path.resolve(__dirname, '../../..'), to = path.relative(repository, path.resolve(folder)); if (!to.startsWith('..')) throw Error('FOLDER has to lie outside the repository');
  }
  const server = flags.at ? null : await serve(process.env.DIST), url = (flags.at || server.url).replace(/[?#].*$/, '').replace(/\/?$/, '/'); let browser;
  try {
    browser = await start(url); const since = performance.now();
    if (measure) { for (const n of measure) await speed(browser, url, n); return; }
    const todo = all.filter(c => !wanted.length || wanted.some(w => c.name.startsWith(w))).sort((a, b) => b.long - a.long), count = todo.length, before = load(), again = [], results = []; let most = 0, held = 0, slow = false;
    const watch = setInterval(async () => { most = Math.max(most, held = await memory()); }, 3000);
    await Promise.all(Array.from({ length: Math.min(side, count) }, async (_, i) => {
      for (let c; (c = todo.shift());) {
        const { result, fps } = await run(browser, url, c, path.resolve(folder)); if (result === 'slow') again.push(c); else results.push(result); slow ||= fps < 2 * SLOW;
        // The first one always goes on, the others stop when it gets too much for the computer.
        if (i && todo.length && (slow || !flags.side && held > FULL)) { console.log(`one page less from here on: ${slow ? 'the pictures come slowly' : 'the memory is full'}`); slow = false; return; }
      }
    }));
    // What could not be judged gets a second chance, alone.
    for (const c of again) results.push((await run(browser, url, c, path.resolve(folder))).result);
    clearInterval(watch); const n = k => results.filter(r => r === k).length;
    console.log(`${n('ok')} of ${count} ok, ${n('wrong')} wrong, ${n('slow')} too slow to judge, in ${seconds(since)} s, ${side} side by side, at most ${(most / 1e9).toFixed(1)} GB, load ${before} before and ${load()} after`);
    process.exitCode = n('wrong') ? 1 : n('slow') ? 2 : 0;
  } finally { await browser?.close(); server?.close(); }
})().catch(e => { console.error(e.message); process.exit(1); });
