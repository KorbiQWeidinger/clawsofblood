// The creatures that are plugged into the game, on the side of the browser. A plugged creature has one folder,
// play/creatures/<name>/: `game.blood` is its side of the rules (see play/kin.blood) and `plug.ts` says here what the page has to
// know of it. Nothing else on the page names it: forms.ts, attacks.ts, birth.ts, evolve.ts, host.ts and the sounds of attacks ask this list.
// play/build.sh finds every such folder by itself, builds the creature's module and puts its `plug.ts` into plugs.js, with the
// scripts it names in a `/// <reference path>` line before it.

/** How a species appears: the shaders of its particles and of its ribbons (`play_shader`), how many of each, and its call.
 *  `sky: false` is for one who comes without lightning from the sky, `strike` what is heard at that moment instead of thunder,
 *  `lead: 0` when that sound begins with its blow. `gone` is the shader of its departure when it is beaten and `dust` how many
 *  particles that has: 300 is the Hoozap's, its own would be one of `Plugs.shader`. */
type Way = { sparks: number; count: number; threads: number; many: number; call: string; sky?: false; strike?: string; lead?: 0; gone: number; dust: number };
/** What the page gives a plugged creature to draw with: `shader` is the text of one of its own, by its own count, `scene`
 *  makes a fragment shader whose colours are painted fit the game's picture (`SCENE_F` in play/flames.blood; its uniform `scene` is 1),
 *  `room` memory in the game's module, and `dye` the numbers of somebody's colours in one of the forms. */
type PlugTools = { gl: WebGL2RenderingContext; x: PlayModule; program(vertex: string, fragment: string): Paint; shader(n: number): string; scene(fragment: string): string; room<A>(bytes: number): At<A>; dye(seed: number, form: number): Float32Array };
/** One picture: the flight, the wild ones and the other players to ask the game about, the player's number, the lens from
 *  the camera on, where the camera is in the world, the clock and the height of the picture in points. */
type PlugFrame = { id: bigint; flock: bigint; others: bigint; me: number; lens: Float32Array; cam: { x: number; y: number; z: number }; clock: number; high: number };
type Plug = {
  /** Its number in play/families.blood. */
  family: number;
  /** Its forms, the first one first, as `GameForm` in forms.ts tells. */
  forms: [GameForm, GameForm?, GameForm?];
  /** The names of its looks and how rare each is, and its type. */
  looks: SpeciesLooks; element: number;
  way: Way;
  /** Its own attacks as the menu lists them, see `AttackMove` in attacks.ts, and the numbers of those it has from the book of another family. */
  moves: AttackMove[]; borrows?: number[];
  /** What each of its attacks sounds like, by its number in its book, and what is heard when one of it is beaten. */
  cries: Record<number, string>; breaks: string;
  /** For each of its forms that evolves, by the form's number: the step in creatures/evolutions that shows it, and when in it what is heard. */
  evolves?: Record<number, { step: number; strike: readonly [number, string] }>;
  /** Gets ready what its own attacks are drawn with, once, and returns what draws them in every picture. Blending is on and adds light when it is called, and has to be so again afterwards. */
  attacks?(tools: PlugTools): (frame: PlugFrame) => void;
  /** When that is drawn among those of the other creatures: the lowest first, so a higher one lies over it. 0 if nothing is said; the same ones in the order of their families. */
  layer?: number;
};

const Plugs = (() => {
  const all: Plug[] = [];
  return {
    /** In the order of their numbers, whatever their folders are called. What they draw has an order of its own, see `layer`. */
    all,
    /** The number `play_shader` knows one of a family's own shaders by, see `PLUGGED` in play/look.blood. */
    shader: (family: number, n: number) => { if (n < 0 || n > 15) throw Error('a plug has sixteen shaders'); return 1000 + 16 * family + n; },
    add(p: Plug) { all.push(p); all.sort((a, b) => a.family - b.family); Object.assign(CRIES, p.cries); },
  };
})();
