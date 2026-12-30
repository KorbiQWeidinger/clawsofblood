// Who you are for good: a pair of keys made on this device from 128 random bits. The public one names you to the players you
// are connected to, with the private one you sign. It is the base for accounts: 128 bits are twelve words, which can later
// carry the same player to another device. Neither the bits nor the private key ever leave the device.
const Player = (() => {
  const KEEP = 'wildbeat.player', ED = 'Ed25519';
  const text = (b: Uint8Array) => btoa(String.fromCharCode(...b)), bytes = (t: string) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const bits = () => {
    try { const had = bytes(localStorage.getItem(KEEP) ?? ''); if (had.length === 16) return had; } catch { /* Made anew. */ }
    const made = crypto.getRandomValues(new Uint8Array(16)); try { localStorage.setItem(KEEP, text(made)); } catch { /* Without storage he is somebody new next time. */ }
    return made;
  };
  // A private key in the form browsers read: these 16 bytes say "Ed25519", 32 bytes of key follow.
  const HEAD = Uint8Array.of(0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x70, 4, 0x22, 4, 0x20);
  type Keys = { open: Uint8Array<ArrayBuffer>; secret: CryptoKey };
  let made: Promise<Keys | null> | null = null;
  const make = async (): Promise<Keys | null> => {
    try {
      const label = new TextEncoder().encode('wildbeat player 1'), all = new Uint8Array(label.length + 16); all.set(label); all.set(bits(), label.length);
      const seed = new Uint8Array(await crypto.subtle.digest('SHA-256', all)), file = new Uint8Array(48); file.set(HEAD); file.set(seed, 16);
      const whole = await crypto.subtle.importKey('pkcs8', file, ED, true, ['sign']), { x } = await crypto.subtle.exportKey('jwk', whole);
      return { open: bytes(x!.replace(/-/g, '+').replace(/_/g, '/')), secret: await crypto.subtle.importKey('pkcs8', file, ED, false, ['sign']) };
    } catch { return null; } // An old browser without Ed25519 plays without a name.
  };
  const keys = () => made ??= make();
  return {
    /** The public key, 32 bytes, or null in a browser that is too old for it. */
    async open() { return (await keys())?.open ?? null; },
    async sign(what: Uint8Array<ArrayBuffer>) { const k = await keys(); return k && new Uint8Array(await crypto.subtle.sign(ED, k.secret, what)); },
    async signed(open: Uint8Array<ArrayBuffer>, what: Uint8Array<ArrayBuffer>, by: Uint8Array<ArrayBuffer>) {
      try { return await crypto.subtle.verify(ED, await crypto.subtle.importKey('raw', open, ED, false, ['verify']), by, what); } catch { return false; }
    },
  };
})();
