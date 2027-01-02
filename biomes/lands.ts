// The one world: brings the other biomes into the picture that Voltwood draws, near the borders and beyond them. Which biome lies
// where, and how much of each is felt at a place, is said by the module in biomes/border. The other biomes draw with their own
// host.ts and draw.ts into the same picture; this file only says when, and what they need to know about each other.

declare namespace Lands {
  /** What a biome that is a guest in the picture gets. */
  interface Host {
    gl: WebGL2RenderingContext;
    /** Gets a module, or throws. */
    load(url: string): Promise<WebAssembly.Module>;
    /** For the shaders, see WORLD in biomes/border/shaders.blood. */
    look: Float32Array;
    /** The camera's numbers as Voltwood has them, after whoever is followed has changed them. */
    lens(): Float32Array;
    /** Whether a square belongs to a biome: 0 not at all, 1 wholly, 2 a border runs through it. */
    side(biome: number, x: number, z: number, size: number): number;
    /** How far a biome is to be seen from here. */
    reach(biome: number): number;
  }
  /** What a guest draws, in this order, into whatever is bound. Nothing of it changes what is bound. */
  interface Guest {
    cam: { x: number; y: number; z: number; yaw: number; pitch: number }; clock: number; instant: boolean; Q: { detail: number }; readonly growing: number;
    /** What has to be painted onto pictures of its own first. Only this one changes what is bound. */
    prepare?(w: number, h: number): void;
    /** Whatever is solid. Returns how many triangles. */
    solid(w: number, h: number): number;
    sky(): void;
    /** What one sees through without a copy of the picture, over all skies: a river, falls, beams. */
    clear?(): void;
    /** Smoke and mist, drawn small. */
    smoke?(w: number, h: number, small: { w: number; h: number }, depth: WebGLTexture): void;
    /** What is seen through: water. `scene` is the picture so far. */
    over?(scene: WebGLTexture, depth: WebGLTexture): void;
    /** Light that is added. */
    glow?(depth: WebGLTexture): void;
    /** Where the nearest thing is that sounds by itself. */
    hear?(): { metres: number; pan: number } | null;
  }
  interface World {
    look: Float32Array;
    /** Says where the camera is, before anything is drawn. */
    see(cam: Guest['cam'], lens: Float32Array, clock: number, detail: number, instant: boolean): void;
    side: Host['side']; reach: Host['reach'];
    /** How much a biome is felt at the camera, 0 to 1. Under water the forest's sky is not seen. */
    share(biome: number): number; readonly wet: boolean;
    prepare(w: number, h: number): void; solid(w: number, h: number): number; sky(): void; smoke(w: number, h: number, small: { w: number; h: number }, depth: WebGLTexture): void;
    /** Whether the picture so far has to be copied for `over`. */
    readonly flows: boolean;
    over(scene: WebGLTexture, depth: WebGLTexture): void; glow(depth: WebGLTexture): void; hear(biome: number): { metres: number; pan: number } | null;
    readonly growing: number;
  }
  /** Where the files of the biomes are. */
  interface Files { border: string; coralmere: string; cinderscar: string; rimefall: string; echospire: string; mark: string; /** A file is not there any more. */ gone(): void }
}
interface Window { Lands?: Lands.Files }

const VOLTWOOD = 1, CORALMERE = 2, CINDERSCAR = 3, RIMEFALL = 4, ECHOSPIRE = 5, BIOMES = 5;

const Lands = async (gl: WebGL2RenderingContext, files: Lands.Files): Promise<Lands.World> => {
  const load: Lands.Host['load'] = async url => { const r = await fetch(url); if (!r.ok) { if (r.status === 404) files.gone(); throw Error(`${url}: ${r.status}`); } return WebAssembly.compile(await r.arrayBuffer()); };
  const x = (await WebAssembly.instantiate(await load(files.border), {})).exports as unknown as BorderModule;
  x.__wasm_call_ctors?.();
  const at = x.blood_alloc(96 * 4, 16) as At<Float32Array>, look = new Float32Array(112);
  // A guest is sent for when its border comes this near, seen from here on, and sent home when it is far away again.
  const SOON = 700, SEEN = 560, GONE = 780, MIXED = 150;
  // Where the sun or moon of each biome stands, and how bright it is; the same as in biomes/border/shaders.blood.
  const WAYS = [[.1896, .4190, -.8880, 1], [.6188, .3593, -.6986, .9], [-.4402, .1501, -.8853, .5], [.4120, .2256, -.8828, .6], [-.6017, .6217, .5014, 1]];
  const inside = Array<number>(BIOMES).fill(0), shares = Array<number>(BIOMES).fill(0);
  let lens: Float32Array = new Float32Array(48), wet = false;
  const sides = new Map<string, number>();
  const side: Lands.Host['side'] = (biome, a, b, size) => {
    const k = `${biome}/${a}/${b}/${size}`; let s = sides.get(k);
    if (s === undefined) {
      const m = x.border_within(biome, a + size / 2, b + size / 2), r = size * .7072 * 2.2;
      // The bays of the border stretch that distance up to 2.2 times. The ground along a border is painted up to 80 metres from it.
      s = m < -r - 4 ? 0 : m > r + 85 ? 1 : 2; if (sides.size > 60000) sides.clear(); sides.set(k, s);
    }
    return s;
  };
  const reach = (biome: number) => SEEN + (1000 - SEEN) * shares[biome - 1];
  const host: Lands.Host = { gl, load, look, lens: () => lens, side, reach };
  type Place = { biome: number; guest?: Lands.Guest & { stop(): void }; coming: boolean; /** When to try again, after it could not be had. */ again?: number; bring(): Promise<Lands.Guest & { stop(): void }> };
  const places: Place[] = [
    { biome: CORALMERE, coming: false, bring: async () => (await Coralmere(gl.canvas as HTMLCanvasElement, files.coralmere, files.mark, false, host)).guest! },
    { biome: CINDERSCAR, coming: false, bring: async () => (await window.Cinderscar({ canvas: gl.canvas as HTMLCanvasElement, base: files.cinderscar, mark: files.mark, host })).guest! },
    { biome: RIMEFALL, coming: false, bring: async () => (await Rimefall(gl.canvas as HTMLCanvasElement, files.rimefall, files.mark, false, host)).guest! },
    { biome: ECHOSPIRE, coming: false, bring: async () => (await window.Echospire({ canvas: gl.canvas as HTMLCanvasElement, base: files.echospire, mark: files.mark, host })).guest! },
  ];
  const here = (p: Place) => p.guest && inside[p.biome - 1] > -SEEN ? p.guest : undefined;
  const all = (f: (g: Lands.Guest, share: number) => void) => { for (const p of places) { const g = here(p); if (g) f(g, shares[p.biome - 1]); } };
  return {
    look, side, reach, share: b => shares[b - 1],
    get wet() { return wet; }, get flows() { return places.some(p => here(p)?.over); },
    get growing() { return places.reduce((n, p) => n + (p.coming ? 1 : here(p)?.growing ?? 0), 0); },
    see(cam, U, clock, detail, instant) {
      lens = U; x.border_look(at, 96, cam.x, cam.z); look.set(new Float32Array(x.memory.buffer, at, 96));
      let sum = 0;
      for (let b = 0; b < BIOMES; b++) { inside[b] = look[74 + b * 4]; const t = Math.min(1, Math.max(0, (inside[b] + MIXED) / (2 * MIXED))); sum += shares[b] = t * t * (3 - 2 * t); }
      for (let b = 0; b < BIOMES; b++) look[96 + b] = shares[b] /= sum;
      wet = cam.y < 0 && inside[1] > 0; look[103] = wet ? 1 : 0;
      look.set(U.subarray(16, 19), 104); look[107] = U[19] * shares[0];
      const way = [0, 1, 2].map(k => WAYS.reduce((n, w, b) => n + w[k] * w[3] * shares[b], 0)), long = Math.hypot(...way);
      look.set(way.map(v => v / long), 108); look[111] = Math.max(...inside.slice(1)) > -SEEN && inside[0] < 1000 ? 1 : 0;
      for (const p of places) {
        const far = -inside[p.biome - 1];
        if (!p.guest && !p.coming && far < SOON && performance.now() > (p.again ?? 0)) { p.coming = true; p.bring().then(g => { p.guest = g; p.coming = false; }, e => { console.error(e); p.coming = false; p.again = performance.now() + 5000; }); }
        if (p.guest && far > GONE) { p.guest.stop(); p.guest = undefined; }
        if (p.guest) { Object.assign(p.guest.cam, { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch }); p.guest.clock = clock; p.guest.instant = instant; p.guest.Q.detail = detail; }
      }
    },
    prepare(w, h) { all(g => g.prepare?.(w, h)); },
    solid(w, h) { let n = 0; all(g => { n += g.solid(w, h); }); return n; },
    sky() {
      for (const p of places) if (wet ? p.biome === CORALMERE : shares[p.biome - 1] > 0) p.guest?.sky();
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); all(g => { if (g.clear) { g.clear(); gl.enable(gl.BLEND); } });
    },
    smoke(w, h, small, depth) { all(g => { if (!wet) g.smoke?.(w, h, small, depth); }); },
    over(scene, depth) { all(g => g.over?.(scene, depth)); },
    glow(depth) { all((g, s) => { if (s > 0) g.glow?.(depth); }); },
    hear(biome) { return places.find(p => p.biome === biome)?.guest?.hear?.() ?? null; },
  };
};
