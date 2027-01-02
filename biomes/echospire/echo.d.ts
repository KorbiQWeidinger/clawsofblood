// What the scripts on a page of Echospire know of each other. draw.ts draws, world.ts and parts/ say what.

declare namespace Echo {
  /** Where the picture is taken from, in metres and in radians; at yaw 0 it looks along -z. */
  interface Camera { x: number; y: number; z: number; yaw: number; pitch: number }

  /** Something standing somewhere; `c` and `s` are the cosine and sine of its turn. A beat below 0 marks a piece of ground;
   * that of a beam is its length. */
  interface Standing {
    shape: number; x: number; y: number; z: number; c: number; s: number; size: number; beat: number;
    /** The form it is in, the one it is leaving, how far that change is, and the last picture it was in. */
    lod?: number; old?: number; mix?: number; seen?: number;
  }

  /** Something carved or to be carved. */
  interface Form {
    k: string;
    /** Which door of the module makes it, and with what. */
    door: 'tile' | 'shape' | 'gallery'; ask: number[];
    /** 0 is ordered, 1 is being carved, 2 is ready to be drawn, 3 is gone or too large. */
    state: number;
    /** The lowest is carved first. */
    rank: number;
    /** Metres from the camera, how much of it is shown from 0 to 1, and the last picture it was in. */
    d: number; shown: number; seen: number;
    /** How far it reaches up, down and sideways, and its triangles, once carved. */
    lo: number; hi: number; far: number; triangles: number;
  }

  interface Options {
    canvas: HTMLCanvasElement;
    /** Where the module lies, and what changes with its contents. */
    base: string; mark: string;
    /** Things alone, without land or air. With `clear` also without a sky: the picture is see-through there. */
    alone?: boolean; clear?: boolean;
    /** Says what stands in a picture instead of the endless land. */
    plan?: (stand: (p: Standing) => void) => void;
    /** Whose picture this is a part of, see biomes/lands.ts. */
    host?: Lands.Host;
  }

  interface World {
    x: EchospireModule; cam: Camera; clock: number; small: boolean; ready: boolean;
    /** `scale` is the share of the screen's pixels, `detail` how far fine forms reach. */
    Q: { scale: number; detail: number };
    /** What is drawn, for measuring; the triangles of the sun's picture are counted apart. */
    parts: Record<'solid' | 'leaves' | 'clear' | 'sky' | 'shadow' | 'spray' | 'motes' | 'bloom', boolean>;
    drawn: { triangles: number; shadow: number; puffs: number; calls: number; bytes: number };
    /** The forms of each shared shape, for four distances, and how far one reaches sideways and up at size 1. */
    shapes: Form[][]; reach: number[][];
    alloc<A>(bytes: number): At<A>;
    order(k: string, door: Form['door'], ask: number[], rank: number): Form;
    drop(form: Form): void;
    /** The numbers of the last picture's camera, see `look28` in biomes/kit/view28.blood. */
    uni(): Float32Array;
    draw(w: number, h: number): void;
    /** How far away the closest large crystals or the closest spring are, and on which side, or null when none is near. */
    closest(what: 'crystals' | 'spring'): { metres: number; pan: number } | null;
    /** How much is still being carved, and how much of it there is already, 0 to 1. */
    readonly growing: number; readonly grown: number;
    /** For pictures: carves everything the camera needs, then draws it and returns it. */
    settle(w: number, h: number): Promise<void>; shot(w: number, h: number): Promise<string>;
    guest?: Lands.Guest & { stop(): void };
  }
}

interface Window {
  Echospire: (o: Echo.Options) => Promise<Echo.World>;
  /** The world of this page, for pictures and measurements. */
  echospire?: Echo.World;
}
