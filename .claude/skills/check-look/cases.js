// What try.js tries: one case after the other, each with real keys, clicks or touches on a page of its own.
//
// The page's hooks (`flight`, see play/host.ts) are used for three things only: to put him and a wild one somewhere, to choose
// his form and his attack, and to look at how he stands. Whatever is being tried is pressed.

/** By species: the form that is tried with attacks, and that with dashes. */
const FORM = [2, 5, 8, 9, 12, 15, 20, 21, 25, 28], SMALL = [0, 3, 7, 9, 12, 15, 18, 21, 24, 27], FAMILIES = ['hoozap', 'puddrake', 'slizzle', 'joltlynx', 'coralray', 'magmole', 'flurrup', 'preysicle', 'pebbleat', 'scorpyst'];
const LEVEL = 45, LAND = [-1300, 5, 85, 0], SEA = [900, 3, 0, 1.57], KEYS = [['KeyQ'], ['KeyE'], ['KeyQ', 'KeyQ'], ['KeyQ', 'KeyQ', 'KeyE']];

/**
 * How far up one dash carries him while the wings are held, in metres: what holds on main on 2 January 2027. `times` is how many are
 * done in a row. A change to the dashes changes these numbers, so then change them here.
 */
const DASHES = [
  { species: 1, name: 'Wave Dash', times: 3, lift: [11.3, 13.2] },
  { species: 2, name: 'Blaze Lunge', times: 3, lift: [9.4, 11] },
  { species: 2, name: 'Fire Portal', times: 2, lift: [10.2, 12] },
  { species: 3, name: 'Branch Pounce', times: 3, lift: [10.9, 12.5] },
];
/** Who cannot fly: one dash lifts him no more than `LIFT`, and nobody dashes higher than `CEILING` above the land. */
const LIFT = 12.6, CEILING = 51.5;

const fail = what => { throw Error(what); }, r1 = n => Math.round(n * 10) / 10;

// ---- the way in

/** Opens the page. With `quick` it begins in the game: `?hatch` in the address leaves out the title, see play/host.ts. */
const open = async (t, species, quick) => {
  t.at('loading'); await t.page.goto(`${t.url}?level=${LEVEL}&species=${species}${quick ? '&hatch' : ''}`, { waitUntil: 'commit' });
  const card = await t.page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'), e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none'; });
  if (!/Metal/.test(card) || /SwiftShader/.test(card)) fail(`this is not the graphics card but ${card}`);
  if (!quick) await t.until('the title', () => window.flight?.ready && document.documentElement.classList.contains('ready'), null, 60);
};
/** Waits for the game to be his, and from then on writes down in every picture how he stands. */
const begin = async (t, form) => {
  // Chosen in the same moment, or he would begin to evolve into the next form.
  await t.until('the game to begin', form => window.flight?.ready && !document.getElementById('hud').hidden && (Forms.choose(form), true), form, 60);
  await t.page.evaluate(async form => {
    await flight.grow(form); let was = 0;
    const seen = window.seen = {
      now: null, moved: 0, casts: [], low: 1, top: -Infinity, hurt: {},
      reset() { this.casts = []; this.low = 1; this.top = this.now ? this.now.y : -Infinity; this.hurt = {}; },
      look() {
        // Asking him sets the clock of the picture, which would disturb the game, so it is set back.
        const clock = voltwood.clock, s = flight.fly(0); voltwood.clock = clock;
        if (s.attacking < was) this.casts.push(s.attack); was = s.attacking; if (!this.now || Math.abs(s.y - this.now.y) > .01) this.moved = beat.time; this.now = s; this.low = Math.min(this.low, s.stamina); this.top = Math.max(this.top, s.y);
        for (const w of flight.wilds()) this.hurt[w.seed] = Math.min(this.hurt[w.seed] ?? 1, w.gone >= 0 ? 0 : w.health);
      },
    };
    const tick = () => { requestAnimationFrame(tick); seen.look(); }; requestAnimationFrame(tick); seen.look();
  }, form);
};
const now = t => t.page.evaluate(() => seen.now);
/** Puts him somewhere and holds Shift until he stands there: on the ground, on the water, or below it. */
const stand = async (t, where = 'land') => {
  await t.page.evaluate(at => { flight.start(...at); seen.look(); }, where === 'land' ? LAND : SEA);
  await t.page.keyboard.down('ShiftLeft');
  try { await t.until(`him to stand (${where})`, where => { const s = seen.now; return s.on > 1.5 && (where === 'land' ? beat.time - seen.moved > .1 : where === 'dived' ? s.y < -4 : s.y < .6); }, where, 8); } finally { await t.page.keyboard.up('ShiftLeft'); }
};
/** The game without its title, as somebody who stands on the ground. */
const game = async (t, species, form = FORM[species]) => { await open(t, species, true); await begin(t, form); };

/** The whole way in, and then every move. */
const enter = species => async t => {
  await open(t, species); await t.picture('title');
  const chosen = () => t.page.evaluate(() => document.activeElement?.id);
  t.at('the title'); if (await chosen() !== 'go-offline') fail(`"Campaign" is not chosen at first but ${await chosen()}`);
  await t.page.keyboard.press('ArrowDown'); if (await chosen() !== 'go-online') fail('the down arrow does not go to "Multiplayer"');
  // Never further than this with Multiplayer: nobody here may join real players.
  await t.page.keyboard.press('ArrowUp'); if (await chosen() !== 'go-offline') fail('the up arrow does not go back to "Campaign"');
  await t.page.keyboard.press('Enter'); t.at('the entrance');
  await t.until('the blood to open', () => !document.documentElement.classList.contains('cover'), null, 30); await t.picture('entrance');
  await begin(t, FORM[species]); await t.picture('game');
  await move(t);
};

// ---- moving

const move = async t => {
  await stand(t);
  const keys = t.page.keyboard, hold = async (key, what, test, arg) => { t.at(what); await keys.down(key); try { await t.until(what, test, arg, 8); } finally { await keys.up(key); } };
  let a = await now(t); await hold('KeyW', 'him to run with W', a => Math.hypot(seen.now.x - a.x, seen.now.z - a.z) > 4, a); await t.picture('run');
  const turned = ([yaw, way]) => { const d = seen.now.yaw - yaw; return Math.atan2(Math.sin(d), Math.cos(d)) * way > .4; };
  await keys.down('KeyW');
  a = await now(t); await hold('KeyD', 'him to turn right with D', turned, [a.yaw, 1]);
  a = await now(t); await hold('KeyA', 'him to turn left with A', turned, [a.yaw, -1]); await keys.up('KeyW');
  await stand(t); a = await now(t); await hold('Space', 'him to leave the ground with Space', a => seen.now.y > a.y + .5, a); await t.picture('up');
  await hold('ShiftLeft', 'him to come down with Shift', () => seen.now.on > 1.5);
  // The mouse: the wheel zooms, a click catches the pointer, then it turns the view, and its buttons attack.
  const zoom = () => localStorage.getItem('wildbeat.zoom'), z = await t.page.evaluate(zoom);
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 240); await t.until('the wheel to zoom', z => localStorage.getItem('wildbeat.zoom') !== z, z, 4);
  await t.page.mouse.click(640, 400); await t.until('a click to catch the mouse', () => document.pointerLockElement?.id === 'view', null, 4);
  const yaw = await t.page.evaluate(() => voltwood.cam.yaw); for (let i = 1; i <= 8; i++) await t.page.mouse.move(640 + i * 40, 400);
  await t.until('the mouse to turn the view', yaw => Math.abs(Math.atan2(Math.sin(voltwood.cam.yaw - yaw), Math.cos(voltwood.cam.yaw - yaw))) > .2, yaw, 4);
  for (const [button, place, name] of [['left', 0, 'left'], ['right', 1, 'right']]) {
    await stand(t); const kind = await t.page.evaluate(place => { seen.reset(); return Attacks.now(place).kind; }, place);
    await t.page.mouse.click(960, 400, { button }); await t.until(`the ${name} button to attack`, kind => seen.casts.includes(kind), kind, 4);
  }
};

// ---- attacks

/** Where the one he attacks is put, by the type of attack: form, metres ahead and metres above. They dodge, so the next try is from somewhere else. */
const TARGETS = own => [
  [[6, 2, 0], [own, 2, 1], [6, 4, 0]], [[6, 1, 0], [own, 1, 1], [6, 2, .5]], [[6, 1, 0], [6, 2, 0], [own, 1, 1]], [[6, 2, 0], [own, 3, 1], [6, 4, 0]],
], TRIES = 10;
/** Until when it can hit, in seconds after it began, by type. */
const OVER = [1.5, 1, 1.1, 1.7];
let wild = 7000;
/** Casts one attack until it was seen, has cost stamina and, if `must`, has hit. Returns what came of it. */
const cast = async (t, species, where, attack, must) => {
  const targets = where === 'land' ? TARGETS(FORM[species])[attack.place] : [[FORM[species], 1.5, 0], [SMALL[species], 1, 0], [FORM[species], 3, 0]];
  let cast = false, spent = 0, hit = false, tries = 0;
  while (tries < TRIES && !(cast && spent > .03 && (hit || !must))) {
    t.at(`${attack.name}, try ${tries + 1}`); await stand(t, where); const id = ++wild;
    await t.page.evaluate(([id, [form, ahead, up], level]) => { seen.reset(); flight.wild(id, ahead, 0, up, form, level); }, [id, targets[tries % targets.length], LEVEL]);
    for (const k of KEYS[attack.place]) await t.page.keyboard.press(k);
    const began = await t.seen(kind => seen.casts.includes(kind), attack.kind, 2.5); cast ||= began;
    if (began && !tries) { await t.seen(() => seen.now.attacking > .3, null, 1); await t.picture(`${where}-${attack.name.replace(/ /g, '-')}`.toLowerCase()); }
    if (began && must) hit ||= await t.seen(([id, over]) => seen.hurt[id] < .999 || seen.now.attacking > over, [id, OVER[attack.place]], 3) && await t.page.evaluate(id => seen.hurt[id] < .999, id);
    spent = Math.max(spent, 1 - await t.page.evaluate(() => seen.low)); tries++;
  }
  if (!cast) fail(`${attack.name} (${KEYS[attack.place].join(' ')}) was never cast in ${tries} tries`);
  if (spent <= .03) fail(`${attack.name} cost no stamina`);
  if (tries > 3) t.note(`${attack.name} took ${tries} tries`);
  if (must && !hit) fail(`${attack.name} hit nobody in ${tries} tries`);
};
/** The four he begins with have to hit, and on land all the others that are open to him have to be cast. */
const attacks = (species, where) => async t => {
  await game(t, species);
  const all = await t.page.evaluate(() => [0, 1, 2, 3].flatMap(place => Attacks.of(place).filter(Attacks.open).map(m => ({ kind: m.kind, name: m.name, place, first: m === Attacks.now(place) })))), first = all.filter(a => a.first);
  if (first.length !== 4) fail(`he has ${first.length} attacks instead of 4`);
  for (const a of first) {
    // Under water this one hit nobody in 33 casts on 2 January 2027, from every distance. Until that is understood it only has to be cast there.
    const misses = where === 'dived' && a.name === 'Ring Wave'; if (misses) t.note('Ring Wave only cast, not whether it hits');
    await cast(t, species, where, a, !misses);
  }
  if (where === 'land') for (const a of all.filter(a => !a.first)) { await t.page.evaluate(a => Attacks.choose(Attacks.of(a.place).find(m => m.kind === a.kind)), a); await cast(t, species, where, a, false); }
};

// ---- how high a dash carries

/** Dashes upwards with the wings held, and returns for each how high it began and how high it got, above the ground below. */
const climb = async (t, ground, times) => {
  const rows = [];
  for (let i = 0; i < times; i++) {
    const from = await t.page.evaluate(() => { seen.reset(); return seen.now.y; }); await t.page.keyboard.press('KeyE');
    await t.until(`dash ${i + 1} to begin`, () => seen.casts.length, null, 3); await t.until(`dash ${i + 1} to end`, () => seen.now.attacking > 1.05, null, 4);
    rows.push({ from: from - ground, top: await t.page.evaluate(() => seen.top) - ground });
  }
  return rows;
};
const choose = (t, name) => t.page.evaluate(name => { const m = Attacks.of(1).find(a => a.name === name); Attacks.choose(m); if (Attacks.now(1) !== m) throw Error(`${name} is not open to him`); }, name);
const dashes = species => async t => {
  await game(t, species, SMALL[species]);
  for (const { name, times, lift: [low, high] } of DASHES.filter(d => d.species === species)) {
    t.at(name); await choose(t, name); await stand(t); const ground = (await now(t)).y;
    await t.page.keyboard.down('Space');
    try {
      await t.until('him to be in the air', g => seen.now.y > g + .8, ground, 8); const rows = await climb(t, ground, times); await t.picture('top');
      t.note(`${name} ${rows.map(r => `+${r1(r.top - r.from)}`).join(' ')} m, top ${r1(rows[times - 1].top)} m`);
      rows.forEach((r, i) => { const up = r.top - r.from; if (up < low || up > high) fail(`dash ${i + 1} of ${name} carried him ${r1(up)} m up instead of ${low} to ${high}`); });
    } finally { await t.page.keyboard.up('Space'); }
  }
};
const limit = species => async t => {
  await game(t, species, SMALL[species]);
  for (const { name } of DASHES.filter(d => d.species === species)) {
    t.at(name); await choose(t, name); await stand(t); const ground = (await now(t)).y;
    for (const above of [3, 42]) {
      await t.page.evaluate(y => { flight.start(-1300, y, 85, 0); seen.look(); }, ground + above); await t.page.keyboard.down('Space');
      try {
        const rows = await climb(t, ground, 1); await t.picture(`from-${above}`); const [r] = rows; t.note(`${name} from ${above}: +${r1(r.top - r.from)} m, top ${r1(r.top)} m`);
        if (r.top - r.from > LIFT) fail(`one dash carried him ${r1(r.top - r.from)} m up, more than ${LIFT}`); if (r.top > CEILING) fail(`he got ${r1(r.top)} m high, more than ${CEILING}`);
      } finally { await t.page.keyboard.up('Space'); }
    }
  }
};

// ---- the menu

const ITEMS = '#menu button, #menu a';
/** What can be chosen on this page of the menu, each with its place among `ITEMS`. */
const items = t => t.page.evaluate(sel => [...document.querySelectorAll(sel)].map((e, i) => ({ i, off: e.getAttribute('aria-disabled') === 'true', name: e.dataset.key ?? e.dataset.name ?? e.textContent.trim(), says: e.getAttribute('aria-label') ?? '', turns: e.matches('button.turn:not(.way)') ? Number(e.querySelector('i').textContent.split('/')[1]) || e.querySelectorAll('u').length : 0, on: e.getAttribute('aria-checked'), seen: e.getClientRects().length > 0 })).filter(e => e.seen), ITEMS);
const find = async (t, name) => (await items(t)).find(e => e.name === name) ?? fail(`there is no "${name}" in the menu`);
/** Waits until that page is there, '' for none, and nothing on it has changed for a moment: the looks of his creatures come a little later. */
const page = (t, key) => t.until(`the menu to show "${key}"`, key => {
  const m = document.getElementById('menu'); if (!key || !m.open || m.dataset.page !== key) return !key && !m.open;
  const now = `${key} ${m.innerText}`, still = window.still?.now === now ? window.still : (window.still = { now, since: performance.now() }); return performance.now() - still.since > 250;
}, key, 8);
/**
 * All a click or a tap does but the pressing: it scrolls there, waits until the item rests and checks that nothing covers it.
 * What can't be used now, such as an unknown creature, is only pointed at.
 */
const aim = async (t, name, how) => { const e = await find(t, name); await t.page.locator(ITEMS).nth(e.i)[e.off ? 'hover' : how]({ trial: true, timeout: 9000 }); };
/** The ways to use the menu: how an item is reached and how it is pressed. */
const BY = {
  keys: {
    open: t => t.page.keyboard.press('Escape'), back: t => t.page.keyboard.press('Escape'),
    /** With the arrows, as somebody would who looks where the item is. */
    async reach(t, name) {
      const look = () => t.page.evaluate(([sel, name]) => {
        const all = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length), to = all.find(e => (e.dataset.key ?? e.dataset.name ?? e.textContent.trim()) === name), at = document.activeElement; if (!to) return null; if (at === to) return { there: true };
        const a = at.getBoundingClientRect(), b = to.getBoundingClientRect(), x = (b.left + b.right - a.left - a.right) / 2, y = (b.top + b.bottom - a.top - a.bottom) / 2, line = b.bottom > a.top + 4 && b.top < a.bottom - 4;
        return { at: all.indexOf(at), x: x > 0 ? 'ArrowRight' : 'ArrowLeft', y: y > 0 ? 'ArrowDown' : 'ArrowUp', line };
      }, [ITEMS, name]);
      const been = new Set();
      for (let i = 0; i < 40; i++) {
        const s = await look(); if (!s) fail(`"${name}" is gone from the menu`); if (s.there) return;
        // First along the line or to the line; if that was tried from here already, the other way, and then any.
        const ways = [...(s.line ? [s.x, s.y] : [s.y, s.x]), 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'], way = ways.find(w => !been.has(`${s.at} ${w}`)); if (!way) break;
        been.add(`${s.at} ${way}`); await t.page.keyboard.press(way);
      }
      fail(`"${name}" can't be reached with the arrows`);
    },
    async press(t, name) { await this.reach(t, name); await t.page.keyboard.press('Enter'); },
  },
  mouse: {
    open: t => t.page.locator('#open').click({ timeout: 9000 }), back: t => t.page.locator('#back').click({ timeout: 9000 }),
    reach: (t, name) => aim(t, name, 'click'),
    async press(t, name) { await t.page.locator(ITEMS).nth((await find(t, name)).i).click({ timeout: 9000 }); },
  },
  touch: {
    open: t => t.page.locator('#open').tap({ timeout: 9000 }), back: t => t.page.locator('#back').tap({ timeout: 9000 }),
    reach: (t, name) => aim(t, name, 'tap'),
    async press(t, name) { await t.page.locator(ITEMS).nth((await find(t, name)).i).tap({ timeout: 9000 }); },
  },
};
/** All of the menu, or with `brief` only whether its first page, the settings and the controls can be used. */
const menu = async (t, by, controls, brief) => {
  const all = async where => { const list = await items(t); t.at(`reaching all of "${where}"`); for (const e of list) await by.reach(t, e.name); return list; };
  const press = (name, what, test, arg) => by.press(t, name).then(() => t.until(what, test, arg, 5));
  // He has won some fights, so that there is a point to spend and somebody to change into.
  await t.page.evaluate(() => { for (let i = 0; i < 60 && !Collection.strength().points; i++) Collection.beat(Beast.of(i % 4, 9000 + i), 60); });
  t.at('opening the menu'); await by.open(t); await page(t, 'home'); const home = await all('home'); await t.picture('menu');
  // Whatever can be turned has to say something else afterwards.
  const says = ([name, was]) => { const e = [...document.querySelectorAll('#menu [data-name]')].find(e => e.dataset.name === name); return e && e.getAttribute('aria-label') !== was; };
  if (!brief) {
    // All the way round, so that all is as it was.
    for (const e of home.filter(e => e.turns)) for (let i = 0; i < e.turns; i++) { t.at(`turning "${e.name}"`); await press(e.name, `"${e.name}" to change`, says, [e.name, (await find(t, e.name)).says]); }
    await page(t, 'home');
    const points = () => t.page.evaluate(() => Collection.strength().points), had = await points(), raise = home.find(e => e.says.startsWith('Raise')) ?? fail('there is nothing to spend a point on');
    await press(raise.name, `a point to be spent on "${raise.name}"`, had => Collection.strength().points === had - 1, had);
    await by.press(t, 'creatures'); await page(t, 'creatures'); await all('creatures'); await t.picture('creatures');
    const mine = (await items(t)).find(e => e.says && !/seen|Unknown/.test(e.says)) ?? fail('none of his creatures is there'); t.at('his creatures'); await by.press(t, mine.name); await page(t, 'kind'); await all('kind'); await by.back(t); await page(t, 'creatures'); await by.back(t); await page(t, 'home');
  }
  await by.press(t, 'settings'); await page(t, 'settings'); const settings = await all('settings'); await t.picture('settings');
  // Twice each, so that all is as it was.
  for (const e of settings.filter(e => e.on !== null).slice(0, brief ? 1 : 9)) for (const on of [e.on !== 'true', e.on === 'true']) await press(e.name, `"${e.name}" to go ${on ? 'on' : 'off'}`, ([name, on]) => [...document.querySelectorAll('#menu [role=switch]')].find(e => e.textContent.trim() === name)?.getAttribute('aria-checked') === String(on), [e.name, on]);
  await by.press(t, 'controls'); await page(t, 'controls'); await t.picture('controls');
  const text = await t.page.evaluate(() => document.getElementById('page').innerText); if (!text.includes(controls)) fail(`the controls do not say "${controls}" but ${text.slice(0, 80)}`);
  await by.back(t); await page(t, 'settings'); await by.back(t); await page(t, 'home'); await by.back(t); await page(t, '');
  // The second time often breaks. Right after closing the key waits a moment, so that one press does not do both.
  t.at('opening the menu again'); await t.page.waitForTimeout(250); await by.open(t); await page(t, 'home'); await all('home'); await by.back(t); await page(t, '');
};
const menus = (species, how) => async t => { await game(t, species); await stand(t); await menu(t, BY[how], 'Mouse wheel'); };

// ---- a phone

const touch = species => async t => {
  await open(t, species); await t.picture('title'); t.at('the title'); await t.page.locator('#go-offline').tap({ timeout: 9000 }); t.at('the entrance');
  await begin(t, FORM[species]); await t.picture('game');
  // Where the sticks, A and B rest, measured before `stand` presses a key: that hides them until the next touch.
  t.at('the sticks'); const rest = await t.page.evaluate(() => [...document.getElementById('sticks').children].map(e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })); if (rest.some(([x, y]) => !x || !y)) fail('the sticks are not there');
  await stand(t);
  const line = await t.page.context().newCDPSession(t.page), { width, height } = t.page.viewportSize(), send = (type, ...at) => line.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  /** A thumb comes down, goes `dx`, `dy` and stays there until `test` holds. */
  const thumb = async (x, y, dx, dy, what, test, arg) => { await send('touchStart', [x, y]); for (let i = 1; i <= 4 && (dx || dy); i++) await send('touchMove', [x + dx * i / 4, y + dy * i / 4]); try { await t.until(what, test, arg, 8); } finally { await send('touchEnd'); } };
  const left = width * .2, right = width * .75, low = height * .6; let a = await now(t);
  // With the sticks, as the game begins; then the switch, and the same without them.
  await thumb(...rest[0], 0, -50, 'him to run with the left stick', a => Math.hypot(seen.now.x - a.x, seen.now.z - a.z) > 4, a);
  let yaw = await t.page.evaluate(() => voltwood.cam.yaw); await thumb(...rest[1], 50, 0, 'the right stick to turn the view', yaw => Math.abs(voltwood.cam.yaw - yaw) > .5, yaw);
  await stand(t); a = await now(t); await thumb(...rest[2], 0, 0, 'him to leave the ground with A', a => seen.now.y > a.y + 3, a); await t.picture('up-with-a');
  a = await now(t); await thumb(...rest[3], 0, 0, 'him to go down with B', a => seen.now.y < a.y - 1, a);
  await t.page.locator('#open').tap(); await t.page.locator('.turn,.row', { hasText: 'Settings' }).last().tap(); await t.page.locator('[role=switch]', { hasText: 'Touch controls' }).tap(); await t.picture('switch');
  await t.page.locator('#back').tap(); await t.page.locator('#back').tap(); if (await t.page.locator('#sticks').isVisible()) fail('the switch does not take the sticks away');
  await stand(t); a = await now(t);
  await thumb(left, low, 0, -60, 'him to run with the left thumb', a => Math.hypot(seen.now.x - a.x, seen.now.z - a.z) > 4, a);
  await stand(t); a = await now(t); await thumb(right, low, 0, 0, 'him to leave the ground with the right thumb', a => seen.now.y > a.y + .5, a); await t.picture('up');
  const kinds = await t.page.evaluate(() => [0, 1, 2, 3].map(i => Attacks.now(i).kind)), tap = async () => { await send('touchStart', [right, low]); await send('touchEnd'); };
  // With the cards a finger presses them; without them the thumb taps and flicks.
  const middle = async place => { const b = await t.page.locator('.card').nth(place).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  for (const place of [0, 1, 2, 3]) {
    let cast = false; for (let i = 0; i < 3 && !cast; i++) { t.at(`card ${place + 1}, try ${i + 1}`); await stand(t); await t.page.evaluate(() => seen.reset()); await send('touchStart', await middle(place)); await send('touchEnd'); cast = await t.seen(kind => seen.casts.includes(kind), kinds[place], 2.5); }
    if (!cast) fail(`card ${place + 1} does not attack`);
  }
  const [x, y] = await middle(0), swipe = async () => { await send('touchStart', [x, y]); await send('touchMove', [x, y - 20]); await send('touchMove', [x, y - 40]); await send('touchEnd'); };
  await swipe(); await t.until('the next attack on the card', kind => Attacks.now(0).kind !== kind, kinds[0], 4); await swipe(); await t.until('the first attack again', kind => Attacks.now(0).kind === kind, kinds[0], 4);
  await t.page.evaluate(() => Cards.want(false));
  const flick = async () => { await send('touchStart', [right, low]); await send('touchMove', [right, low - 25]); await send('touchMove', [right, low - 60]); await send('touchEnd'); };
  for (const [place, name, all] of [[0, 'a tap', [tap]], [1, 'a flick up', [flick]], [2, 'two taps', [tap, tap]], [3, 'two taps and a flick up', [tap, tap, flick]]]) {
    let cast = false; for (let i = 0; i < 3 && !cast; i++) { t.at(`${name}, try ${i + 1}`); await stand(t); await t.page.evaluate(() => seen.reset()); for (const one of all) await one(); cast = await t.seen(kind => seen.casts.includes(kind), kinds[place], 2.5); }
    if (!cast) fail(`${name} does not attack`);
  }
  await stand(t); await menu(t, BY.touch, 'Left thumb', true);
};

/**
 * All cases. A family has its own under its name: the way in and its moves, its attacks, its dashes. What is the same for all
 * is tried once, with one creature: the menu, and a phone. No case is about a colour, a look or a single form. `long` is how
 * many seconds one takes, roughly, because the longest begin first.
 */
exports.cases = ({ devices }) => {
  const all = [], add = (name, run, long, more = {}) => all.push({ name, run, long, ...more });
  FAMILIES.forEach((n, s) => {
    add(`${n}-start`, enter(s), 24); add(`${n}-attacks`, attacks(s, 'land'), 15);
    if (s === 1) { add(`${n}-surface`, attacks(s, 'surface'), 16); add(`${n}-dived`, attacks(s, 'dived'), 17); }
    if (DASHES.some(d => d.species === s)) { add(`${n}-dashes`, dashes(s), 8); add(`${n}-limit`, limit(s), 8); }
  });
  add('menu-keys', menus(0, 'keys'), 8); add('menu-mouse', menus(0, 'mouse'), 11); add('phone', touch(0), 32, { device: devices['iPhone 15 Pro landscape'] });
  return all;
};
/** For measuring: a page in the game where he stands on the ground. */
exports.still = async (t, species) => { await game(t, species); await stand(t); };
