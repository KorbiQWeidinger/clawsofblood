// What a page hands to `Inspect`. The top of inspect.ts says what each part does.

type Vec3 = [x: number, y: number, z: number];

interface View {
  yaw: number;
  pitch: number;
  far: number;
  focus: Vec3;
  part: number;
  time: number;
  // Set by the toggles with these keys, from 0 to 1.
  charge?: number;
  pose?: number;
  fold?: number;
}

type Toggle = 'charge' | 'pose' | 'fold';

interface Joint { x: number; y: number; name: string; parent: number }

type Line = [name: string, value: string | number];

interface Shown {
  title: string;
  inspiration?: string;
  home: Pick<View, 'yaw' | 'far'> & Partial<Pick<View, 'pitch' | 'focus'>>;
  near?: number;
  distant?: number;
  parts?: { name: string; id: number }[];
  draw(view: View, w: number, h: number): void;
  bones?(view: View, w: number, h: number): Joint[];
  toggles?: { name: string; key: Toggle; aside?: boolean }[];
  angles?: boolean;
  panel?: HTMLElement[];
  acts?: { name: string; go: () => string }[];
  fits?: { tan(aspect: number): number; wide: number; tall: number };
  whole?(): boolean;
  one?(): void;
  stats?(): Line[];
}

interface Inspector {
  (it: Shown): void;
  /** Shows a message instead of the page. */
  fail(message: string): void;
  /** Puts the list of moves above the buttons. `pick` is called with the key of the one pressed; call what comes back with the key of the one shown. */
  moves(list: { key: string; name: string; attack?: boolean }[], pick: (key: string) => void): (key: string) => void;
  /** Shows the tools in place of the panel, or the panel again. */
  tools?(on: boolean): void;
  /** Set to stop drawing on every frame. */
  held?: boolean;
  /** Set once the first picture is drawn. */
  ready?: boolean;
  /** Call it when much more or much less is shown than before: the resolution starts again at full. */
  renew?(): void;
}

interface Window {
  /** Draws one view at any size and hands it back as a picture. For pictures and tests. */
  shot(view: Partial<View>, w: number, h: number): string;
  counts: Record<string, unknown>;
  /** Milliseconds for one finished picture, or for one of each kind. */
  measure(view: Partial<View>, w: number, h: number, rounds?: number): Promise<number | Record<string, number>>;
}
