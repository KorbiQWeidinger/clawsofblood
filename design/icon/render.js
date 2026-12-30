const { chromium } = require('playwright');
(async () => {
  const jobs = JSON.parse(process.argv[2]);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 700, height: 700 } });
  await p.goto('file://' + process.argv[3] + '#hold');
  await p.waitForFunction(() => window.owl && window.owl.ready, null, { timeout: 80000 });
  console.log(await p.evaluate(()=>JSON.stringify(Object.keys(window.owl.names))));
  for (const j of jobs) { const u = await p.evaluate(j => window.owl.shot(j.o, j.w, j.w), j);
    require('fs').writeFileSync('shots/' + j.name + '.png', Buffer.from(u.split(',')[1], 'base64')); }
  await b.close();
})();
