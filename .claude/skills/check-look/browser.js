// Serves a built site and opens its pages without a graphics card. Used by pictures.js and film.js, and try.js takes the server.
const fs = require('fs'), http = require('http'), path = require('path');

/** Playwright is no part of the repository. PLAYWRIGHT names its folder, or NODE_PATH the node_modules it is in. */
exports.playwright = () => {
  try { return require(process.env.PLAYWRIGHT ? path.resolve(process.env.PLAYWRIGHT) : 'playwright'); }
  catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; throw Error('Playwright was not found. Say where it is: NODE_PATH=/some/folder/node_modules, or PLAYWRIGHT=/some/folder/node_modules/playwright'); }
};

/** Serves a folder on a free port of this computer. */
exports.serve = async (dist = 'dist') => {
  const root = path.resolve(dist);
  if (!fs.existsSync(root)) throw Error(`${root} does not exist, run ./build.sh first`);
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png' };
  const server = http.createServer((q, r) => {
    let file = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
    try { const data = fs.readFileSync(file); r.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream'); r.end(data); } catch { r.statusCode = 404; r.end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { root, url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
};

exports.site = async dist => {
  const { root, url, close } = await exports.serve(dist), { chromium } = exports.playwright();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (address, options = {}) => {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, ...options });
    page.on('pageerror', e => { console.error('page:', e.message); process.exitCode = 1; });
    page.on('console', m => { if (m.type() === 'error') console.error('page:', m.text().slice(0, 400)); });
    const [way, query] = address.replace(/^\/+/, '').split('?');
    const reply = await page.goto(`${url}${way && way.replace(/\/*$/, '/')}${query ? '?' + query : ''}#hold`);
    if (!reply.ok()) throw Error(`no page at /${way} in ${root}`);
    // Every page that can be held says so in its own hook.
    const ready = `(typeof Inspect !== 'undefined' && Inspect.ready) || ${JSON.stringify(['flight', ...fs.readdirSync(path.resolve(__dirname, '../../../biomes'))])}.some(k => window[k]?.ready)`;
    await page.waitForFunction(ready, null, { timeout: 120000 }).catch(async () => { throw Error(`/${way} never got ready: ${await page.evaluate(() => document.getElementById('note')?.textContent)}`); });
    return page;
  };
  return { open, close: async () => { await browser.close(); close(); } };
};

exports.save = (file, url) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); };
