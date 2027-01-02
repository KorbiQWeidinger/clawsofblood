// What the scripts on a page of Voltwood know of each other. host.ts draws the forest. A page may bring a `Flyer`, such as
// play/, or a `Stage` of its own, such as parts/; the forest gives them what they need when it calls their `open`.

/** Where the page's files are: next to it, or next to the page that shares them. MARK changes with their contents. */
declare const BASE: string;
declare const MARK: string;
/** The number of the rules online, from net/words.blood. Pages with another one do not meet. */
declare const NET: number;
/** The number of the rules a step in progress is judged by, `RULES` in play/kept.blood. */
declare const RULES: number;
/** `world`, or the one thing the page shows. */
declare const SHOW: string;

declare namespace Forest {
  /** Where the picture is taken from. `step` moves it on by `dt` seconds. */
  /** While it is `still` the world stands still: its time does not go on. */
  interface Camera { x: number; y: number; z: number; yaw: number; pitch: number; still?: boolean; step(dt: number, now: number): unknown }

  /** Something standing somewhere; `c` and `s` are the cosine and sine of its turn. */
  interface Standing { shape: number; x: number; y: number; z: number; c: number; s: number; size: number; beat: number }
  /** What stands in the forest by itself. */
  interface Upright extends Standing { turn: number }

  /** Something carved or to be carved: a shape made for one distance, a square of land, or whatever a stage orders. */
  interface Form {
    k: string;
    /** 0 is ordered, 1 is being carved, 2 is ready to be drawn. */
    state: number;
    /** The lowest is carved first. */
    rank: number;
    shape?: number; lod: number; glass?: Float32Array;
    /** What a stage orders, as voltwood_gallery takes it. */
    gallery?: number[];
    /** The square of land: its level and place, and how far it is moved from there. */
    l: number; tx: number; tz: number; dx?: number; dy?: number; dz?: number;
    /** Metres from the camera, how much of it is shown from 0 to 1, and the last picture it was in. */
    d: number; shown: number; seen?: number;
    /** Triangles times three of each kind, once carved. */
    solid?: number; leaves?: number; water?: number; sheets?: number;
  }
  /** What comes back from carving. When it `failed`, only what names the form is there. */
  interface Carved {
    key: string; gallery?: number[]; shape?: number; lod?: number; failed?: number;
    n: number[]; lo: number; hi: number; out: ArrayBuffer; index: ArrayBuffer; loose: ArrayBuffer; /** Crystals of a square: x, y, z from its corner, and size. */ glass?: Float32Array;
  }

  interface Quality { scale: number; detail: number; keep: number }
  type Push = (x: number, y: number, z: number, power: number) => void;
  /** The nearest waterfall: how far and on which side it is heard. */
  interface Fall { metres: number; pan: number; width: number; drop: number; pool: boolean }

  /** Somebody who flies: brings the camera that follows them and draws them into the picture. */
  interface Flyer {
    cam: Camera;
    /** Where they are, from the camera, and how wide the leaves in between make room. */
    seen: Float32Array;
    /** The light of somebody being born: eight numbers, see ARRIVAL in shaders.blood. Without them, or all 0, there is none. */
    arrival?: Float32Array;
    /** How the waterfalls run dry: how much thinner they are, 0 to 1, and the seconds since no more water came over their edge. Without them they run. */
    dry?: Float32Array;
    open(ground: Ground): Promise<void>;
    /** May change the camera's numbers after voltwood_view has written them. */
    view(numbers: Float32Array, w: number, h: number): void;
    /** For who knows where the camera goes: whether the other biomes shall grow at a place further on, in this picture. The next `view`
     * is then the one there, and the one after it the real one again. `growing` is how many pieces the last such place still lacked. */
    ahead?(growing: number): boolean;
    /** Draws into the multisampled picture before the sky and returns how many triangles. Leaves gl as it was, as `light` does. */
    solid(clock: number): number;
    /** Adds light after the sky. */
    light(clock: number): void;
    /** Adds light after water and mist. The depth of the picture is texture 4; what lies behind something has to be left out by its shader. */
    glow?(): void;
    /** Where the finished picture goes instead of the screen, or null. `over` draws the screen with it. */
    into?(w: number, h: number): WebGLFramebuffer | null;
    /** Draws over the finished picture, on the screen. */
    over?(w: number, h: number): void;
    /** What to add to the readout. */
    lines(): string[];
    /** Called once the forest has grown. */
    ready(): void;
  }
  /** What a flyer may use. `near` lists what stands around a place, `sprung` changes when crystals have been added to that, `push` is a gust of air there. */
  interface Ground { gl: WebGL2RenderingContext; near(x: number, z: number, reach: number): Upright[]; sprung(): number; Q: Quality; small: boolean; push: Push }

  /** A page that says itself what is carved and where it stands. */
  interface Stage {
    cam: Camera;
    /** Nothing is drawn until the page asks `window.voltwood` for a picture, in up to three sizes in turn. Where nothing stands,
        the picture is see-through. */
    asked?: boolean;
    open(workshop: Workshop): void;
    /** Something from `gallery` is carved. */
    arrive(m: Carved): void;
    /** Called for each picture: `stand` puts something up, `chosen` takes squares of land. */
    plan(stand: (p: Standing) => void, chosen: Set<Form>): void;
  }
  interface Workshop {
    x: VoltwoodModule; alloc<A>(bytes: number): At<A>; uni(): Float32Array; errands: Form[]; shapes: Form[][];
    /** For each shape how far it reaches sideways and up, and where its first simpler form takes over. */
    reach: number[][];
    settle(form: Form, m: Carved): void; discard(form: Form): void;
  }

  /** `window.voltwood`: for tests, pictures and the page's other scripts. */
  interface World {
    /** How many pieces in sight are still being carved. */
    readonly growing: number;
    /** How much of what was wanted so far is there, 0 to 1. */
    readonly grown: number;
    ready?: boolean; clock: number; instant: boolean; cam: Camera; Q: Quality;
    /** Set one to 0 to leave it out of the picture. */
    parts: Record<'solid' | 'leaves' | 'veins' | 'sky' | 'mist' | 'water' | 'sparks' | 'bloom' | 'lands', number>;
    drawn: { triangles: number; particles: number; calls: number };
    tiles: Map<string, Form>; shapes: Form[][]; live: Set<Form>; list: Form[]; stands: { p: Standing; d: number }[];
    fall(): Fall | null; wind(): number; push: Push; stats(): Record<string, number>;
    /** Waits until everything in sight is carved. */
    settle(w: number, h: number): Promise<number | undefined>;
    draw(w: number, h: number): void;
    shot(w: number, h: number): string;
  }
}

interface Window { Flyer?: Forest.Flyer; Stage?: Forest.Stage; voltwood?: Forest.World }
