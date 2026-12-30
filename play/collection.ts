// The Hoozaps you have. A placeholder until collecting is built: only the one you come as. That is the one asked for in the
// address, `?hoozap=`, otherwise the one flown last, on a first visit any one. How rare a look is follows from the number, so
// any number is a fair draw. Held pages, for pictures, always show the same one.
const Collection = (() => {
  const KEY = 'wildbeat.hoozap', draw = () => 1 + Math.floor(Math.random() * 999999);
  const find = () => {
    const asked = new URLSearchParams(location.search).get('hoozap');
    if (asked !== null || location.hash === '#hold') return Math.max(0, Math.floor(Number(asked) || 0));
    try {
      const kept = Number(localStorage.getItem(KEY) ?? NaN); if (Number.isSafeInteger(kept) && kept >= 0) return kept;
      const drawn = draw(); localStorage.setItem(KEY, String(drawn)); return drawn;
    } catch { return draw(); } // the browser keeps nothing
  };
  const own = find();
  return { own: () => own, list: (): number[] => [], worn: () => own, wear: (seed: number) => seed === own, changed: (_tell: () => void) => {} };
})();
