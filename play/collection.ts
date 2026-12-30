// The Hoozaps you have. A placeholder until collecting is built: only the one you start as, `?hoozap=` in the address.
const Collection = (() => {
  const own = Math.max(0, Math.floor(Number(new URLSearchParams(location.search).get('hoozap')) || 0));
  return { own: () => own, list: (): number[] => [], worn: () => own, wear: (seed: number) => seed === own, changed: (_tell: () => void) => {} };
})();
