// A newer version of the game: how this page hears of it, and the button that loads it. The players tell each other which
// one is out, over the direct connections of together.ts. Nobody is believed: the page looks for itself, at `version.txt`
// beside it, which build.sh writes. It also looks there now and then, for whoever is alone. It never loads by itself.
const News = (() => {
  type Bytes = Uint8Array<ArrayBuffer>;
  /** First byte of the message; four more hold the number. Versions have no order, only the website knows which one is out. */
  const KIND = 34, LONG = 5, EVERY = 300, SOON = 20;
  const mine = Number(MARK), asked = new Set<number>([mine]), button = document.getElementById('news') as HTMLButtonElement;
  let out = mine, meets = true, looked = -Infinity, waits = 0, tell = (_b: Bytes) => {};
  const now = () => performance.now() / 1000;
  const say = () => { const b = new Uint8Array(LONG); b[0] = KIND; new DataView(b.buffer).setUint32(1, out, true); return b; };
  const look = async () => {
    clearTimeout(waits); waits = 0; looked = now();
    try {
      const r = await fetch(`${ROOT}version.txt`, { cache: 'no-store' }); if (!r.ok) return; const [mark, net] = (await r.text()).trim().split(' ').map(Number);
      if (!Number.isInteger(mark) || !Number.isInteger(net) || mark === out) return;
      out = mark; meets = net === NET; asked.add(out); show(); tell(say());
    } catch { /* No internet right now. */ }
  };
  /** Looks at once, but not more often than every few seconds, whatever others say. */
  const soon = () => { if (!waits) waits = window.setTimeout(() => { void look(); }, Math.max(0, SOON - now() + looked) * 1000); };
  const fresh = () => out !== mine, words = () => meets ? 'New version' : 'Update to meet others', load = () => location.reload();
  /** Not in a fight: whoever loads the page then leaves it to the computer. */
  const show = () => { const on = fresh() && !Fights.on; if (button.hidden === on) button.hidden = !on; if (on && button.textContent !== words()) button.textContent = words(); };
  button.addEventListener('click', load);
  Menu.add({ key: 'news', name: 'New version', says: () => fresh() && !Fights.on ? words() : '', go: load, build() {} });
  if (WILD && location.hash !== '#hold') {
    setInterval(() => { show(); if (!document.hidden && now() - looked > EVERY) void look(); }, 500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && now() - looked > SOON) void look(); });
  }
  return {
    KIND, say,
    /** Somebody has told which version he knows to be out. */
    heard(b: Bytes) { if (b.length !== LONG) return; const n = new DataView(b.buffer, b.byteOffset).getUint32(1, true); if (asked.has(n)) return; if (asked.size < 200) asked.add(n); soon(); },
    /** How everybody this page is connected to is told. */
    on(f: typeof tell) { tell = f; },
  };
})();
