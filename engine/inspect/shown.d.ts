// What a page hands to `Inspect`. The top of inspect.ts says what each part does.

type Vec3 = [x: number, y: number, z: number];

interface View {
  yaw: number;
  pitch: number;
  far: number;
  focus: Vec3;
  part: number;
  time: number;
  /** Set by the toggle with `key: 'charge'`, from 0 to 1. */
  charge?: number;
}

interface Joint { x: number; y: number; name: string; parent: number }

interface Shown {
  title: string;
  inspiration?: string;
  home: Pick<View, 'yaw' | 'far'> & Partial<Pick<View, 'pitch' | 'focus'>>;
  near?: number;
  distant?: number;
  parts?: { name: string; id: number }[];
  draw(view: View, w: number, h: number): void;
  bones?(view: View, w: number, h: number): Joint[];
  toggles?: { name: string; key: 'charge' }[];
  tidy?: boolean;
  stats?(): [name: string, value: string | number][];
}

interface Inspector {
  (it: Shown): void;
  /** Shows a message instead of the page. */
  fail(message: string): void;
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
  counts: Record<string, number>;
}
