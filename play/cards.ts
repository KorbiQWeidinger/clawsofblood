// The four attacks as cards at the bottom of the picture (Korbi, 2 January 2027): the sign of each, its name, and a drop with what it
// costs, which is as full as there is stamina for it. A finger presses a card to attack and swipes over it for the next attack of that
// type. With keys or a controller each card says what to press. A switch in the settings puts them away.
const Cards = (() => {
  const OFF = 'wildbeat.nocards', SWIPE = 14, WAIT = 150, box = document.getElementById('cards')!;
  let on = (() => { try { return localStorage.getItem(OFF) !== '1'; } catch { return true; } })(), controls: ReturnType<typeof Controls> | null = null, device: Device | null = null;
  const cards = Attacks.TYPES.map((type, place) => {
    const e = document.createElement('button'); e.type = 'button'; e.className = 'card'; e.tabIndex = -1;
    e.innerHTML = '<span class="under"></span><span class="front"><svg viewBox="0 0 64 64" aria-hidden="true"></svg><b></b><span class="keys"></span></span><span class="more"><i></i><span class="keys"></span></span><span class="ring"><b></b></span>';
    const part = (s: string) => e.querySelector(s) as HTMLElement, c = { e, type, place, front: part('.front'), sign: part('svg'), name: part('.front>b'), press: part('.front .keys'), dots: part('.more i'), next: part('.more .keys'), drop: part('.ring'), cost: part('.ring b'), kind: -1, shown: '' };
    /** What one finger or the mouse does on it: a press attacks, at the latest after a moment of holding still, and a swipe changes the attack. */
    let from: { x: number; y: number; id: number; since: number; frames: number } | null = null;
    const done = () => { from = null; e.classList.remove('down'); }, strike = () => { done(); controls?.strike(place); };
    for (const no of ['mousedown', 'contextmenu']) e.addEventListener(no, v => v.preventDefault());
    e.addEventListener('pointerdown', v => { if (from || v.button || !controls || controls.held) return; if (v.pointerType === 'mouse') controls.used('keys'); e.setPointerCapture(v.pointerId); e.classList.add('down'); from = { x: v.clientX, y: v.clientY, id: v.pointerId, since: performance.now(), frames: 0 }; });
    e.addEventListener('pointermove', v => { if (from?.id !== v.pointerId) return; const x = v.clientX - from.x, y = v.clientY - from.y; if (Math.hypot(x, y) < SWIPE) return; done(); turn(place, (Math.abs(x) > Math.abs(y) ? x : y) < 0 ? 1 : -1); });
    e.addEventListener('pointerup', v => { if (from?.id === v.pointerId) strike(); });
    e.addEventListener('pointercancel', v => { if (from?.id === v.pointerId) done(); });
    // Pressed by something that is no pointer, such as a screen reader.
    e.addEventListener('click', v => { if (!v.detail && !controls?.held) strike(); });
    // Counted in pictures too: after a slow one a swipe arrives late and would count as holding still.
    box.append(e); return Object.assign(c, { wait() { if (from && ++from.frames > 3 && performance.now() - from.since > WAIT) strike(); } });
  });
  const again = (e: HTMLElement, what: string) => { e.classList.remove(what); void e.offsetWidth; e.classList.add(what); };
  /** To the next attack of a type, or the one before it. Where there is no other the card shakes its head. */
  const turn = (place: number, by = 1) => { const { e, front } = cards[place]; if (!Attacks.turn(place, by)) return again(e, 'no'); front.style.setProperty('--from', String(by)); again(front, 'dealt'); };
  /** What stands on the cards. It only changes with him, with his level and with the device in his hand. */
  const write = () => {
    for (const c of cards) {
      const now = Attacks.now(c.place), open = Attacks.opened(c.place), how = COMBOS[c.place], d = device === 'touch' ? null : device;
      if (c.kind !== now.kind) { c.kind = now.kind; c.sign.innerHTML = now.sign ?? Sign.plain[c.place]; c.name.textContent = now.name; }
      c.e.classList.toggle('several', open.length > 1); c.dots.replaceChildren(...open.length > 1 ? open.map(m => { const u = document.createElement('u'); if (m === now) u.className = 'on'; return u; }) : []);
      // Only the keys themselves, without the words the list in the menu has beside them.
      c.press.replaceChildren(...d ? Menu.how((how[d].match(/\{\w+\}/g) ?? []).join(''), d) : []); c.next.replaceChildren(...d && open.length > 1 ? Menu.how(how.next[d], d) : []);
      c.e.setAttribute('aria-label', `${c.type}: ${now.name}`);
    }
  };
  const show = () => { const hide = !(on && !document.getElementById('hud')!.hidden); if (box.hidden !== hide) box.hidden = hide; if (controls) controls.taps = hide; };
  Attacks.changed(write); Collection.changed(write);
  return {
    turn,
    get on() { return on; },
    want(yes: boolean) { on = yes; try { localStorage.setItem(OFF, yes ? '' : '1'); } catch { /* For this visit only. */ } show(); },
    begin(c: typeof controls) { controls = c; },
    /** Once in every picture: what each attack costs now, below 0 when he is too tired for it, and the stamina he has, both by the measure of the drop at the top right. */
    step(price: (place: number) => number, stamina: number) {
      show(); if (box.hidden) return; if (device !== controls!.now()) { device = controls!.now(); write(); }
      for (const c of cards) {
        c.wait(); const p = price(c.place), cost = Math.abs(p), n = String(Math.round(cost)); Rings.cost(c.drop, cost ? Math.min(1, stamina / cost) : 1);
        const key = `${n} ${p < 0}`; if (c.shown === key) continue; c.shown = key; c.cost.textContent = n; c.e.classList.toggle('tired', p < 0);
      }
    },
    /** He begins attack `kind`: its card lights up, also when it was a key. */
    cast(kind: number) { const c = cards.find(c => c.kind === kind); if (c && !box.hidden) again(c.e, 'cast'); },
  };
})();
