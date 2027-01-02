// Takes pictures of a page of the built site, all in one go.
//
//   node pictures.js ADDRESS FOLDER NAME=EXPRESSION...
//
// Each EXPRESSION runs in the page, which is opened with #hold, and gives a picture as a data URL. See SKILL.md for some.
// DIST names another built site than ./dist, TOUCH=1 opens the page as a phone does.
const { site, save, playwright } = require('./browser.js'), { devices } = playwright();

(async () => {
  const [address, folder, ...wanted] = process.argv.slice(2);
  if (!wanted.length) throw Error('usage: pictures.js ADDRESS FOLDER NAME=EXPRESSION...');
  const { open, close } = await site(process.env.DIST);
  try {
    const page = await open(address, process.env.TOUCH ? devices['iPhone 15 Pro landscape'] : {});
    for (const one of wanted) {
      const cut = one.indexOf('='), name = one.slice(0, cut), t = Date.now();
      const url = await page.evaluate(code => (0, eval)(`(async () => (${code}))()`), one.slice(cut + 1));
      if (typeof url !== 'string' || !url.startsWith('data:image/')) throw Error(`${name} gave no picture but ${JSON.stringify(url)?.slice(0, 200)}`);
      save(`${folder}/${name}.png`, url); console.log(`${folder}/${name}.png  ${Date.now() - t} ms`);
    }
  } finally { await close(); }
})().catch(e => { console.error(e.message); process.exit(1); });
