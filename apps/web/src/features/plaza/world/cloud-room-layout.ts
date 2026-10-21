export type CloudRoomProp =
  | 'dream-jar'
  | 'dream-elixir'
  | 'dream-crane'
  | 'dream-box'
  | 'dream-hook'
  | 'dream-glass';
export const isCloudRoomProp = (kind: string): kind is CloudRoomProp =>
  kind.startsWith('dream-');
export const cloudRoomIds = {
  cloud: 'dream-cloud-center',
  hook: 'dream-empty-hook',
  bottle: 'dream-elixir',
  cord: 'dream-center-cord',
} as const;
export const cloudRoomTiming = {
  notice: 12800,
  lift: 14900,
  hang: 19000,
  lightStep: 260,
  celebrate: 3200,
} as const;

/** Short hanging lanes frame the open central performance space; side clouds extend downwards. */
export function cloudRoomLayout(height: number) {
  const s = Math.max(0.65, Math.min(1.08, height / 600));
  const clouds = [
    {
      id: cloudRoomIds.cloud,
      x: 500,
      y: height * 0.22,
      w: 274 * s,
      h: 112 * s,
      variant: 3,
    },
    {
      id: 'dream-cloud-left',
      x: 130,
      y: height * 0.105,
      w: 186 * s,
      h: 94 * s,
      variant: 0,
    },
    {
      id: 'dream-cloud-right',
      x: 862,
      y: height * 0.11,
      w: 188 * s,
      h: 96 * s,
      variant: 2,
    },
    {
      id: 'dream-cloud-upper-left',
      x: 306,
      y: height * 0.12,
      w: 129 * s,
      h: 72 * s,
      variant: 1,
    },
    {
      id: 'dream-cloud-upper-right',
      x: 683,
      y: height * 0.1,
      w: 128 * s,
      h: 74 * s,
      variant: 3,
    },
    {
      id: 'dream-cloud-mid-left',
      x: 235,
      y: height * 0.4,
      w: 178 * s,
      h: 90 * s,
      variant: 2,
    },
    {
      id: 'dream-cloud-mid-right',
      x: 804,
      y: height * 0.4,
      w: 171 * s,
      h: 88 * s,
      variant: 0,
    },
    {
      id: 'dream-cloud-edge-left',
      x: 73,
      y: height * 0.36,
      w: 117 * s,
      h: 66 * s,
      variant: 3,
    },
    {
      id: 'dream-cloud-edge-right',
      x: 947,
      y: height * 0.305,
      w: 87 * s,
      h: 54 * s,
      variant: 2,
    },
    {
      id: 'dream-cloud-low-left',
      x: 79,
      y: height * 0.565,
      w: 134 * s,
      h: 72 * s,
      variant: 0,
    },
    {
      id: 'dream-cloud-low-right',
      x: 931,
      y: height * 0.585,
      w: 119 * s,
      h: 68 * s,
      variant: 1,
    },
    {
      id: 'dream-cloud-inner-left',
      x: 323,
      y: height * 0.64,
      w: 143 * s,
      h: 77 * s,
      variant: 3,
    },
    {
      id: 'dream-cloud-inner-right',
      x: 679,
      y: height * 0.645,
      w: 151 * s,
      h: 82 * s,
      variant: 2,
    },
    {
      id: 'dream-cloud-bottom-right',
      x: 826,
      y: height * 0.735,
      w: 135 * s,
      h: 73 * s,
      variant: 0,
    },
  ];
  const pendants: {
    id: string;
    cloud: string;
    offset: number;
    y: number;
    kind: CloudRoomProp | 'sky-charm' | 'sprout';
    w: number;
    h: number;
    color: string;
    variant: number;
  }[] = [];
  const add = (
    cloud: number,
    offset: number,
    length: number,
    kind: (typeof pendants)[number]['kind'],
    color: string,
    variant = 0,
    size = 46,
  ) => {
    const w = size * s,
      h =
        w *
        (kind === 'sky-charm' && !variant
          ? 1.25
          : kind === 'dream-crane'
            ? 0.72
            : 1.08);
    pendants.push({
      id: `dream-pendant-${pendants.length}`,
      cloud: clouds[cloud]!.id,
      offset: offset * s,
      y:
        clouds[cloud]!.y +
        clouds[cloud]!.h * 0.27 +
        length * s +
        h * (kind === 'sprout' ? 0.36 : 0.43),
      kind,
      w,
      h,
      color,
      variant,
    });
  };
  add(0, -104, 54, 'sky-charm', '#f2cebb', 1, 51);
  add(0, -52, 88, 'dream-jar', '#a5f6ed', 0, 47);
  add(0, 0, 143, 'dream-hook', '#fff2cc', 0, 18);
  pendants[2]!.id = cloudRoomIds.hook;
  add(0, 52, 39, 'dream-crane', '#dfc7ff', 0, 55);
  add(0, 104, 101, 'dream-jar', '#ffd6a0', 1, 47);
  add(1, -55, 42, 'sprout', '#8ce8bc', 0, 65);
  add(1, 3, 38, 'dream-crane', '#c3f4ef', 1, 49);
  add(1, 59, 81, 'sky-charm', '#9cdbac', 0, 43);
  add(2, -57, 34, 'dream-jar', '#cfc1ff', 2, 49);
  add(2, 0, 20, 'sky-charm', '#f5d3b1', 1, 47);
  add(2, 56, 12, 'dream-box', '#bcded3', 0, 44);
  add(3, -37, 27, 'dream-box', '#efd5ba', 1, 41);
  add(3, 15, 67, 'dream-jar', '#b4e3ff', 3, 43);
  add(4, 0, 57, 'dream-crane', '#ffdfae', 2, 46);
  add(4, 53, 29, 'dream-jar', '#efc3ed', 4, 44);
  add(5, -48, 61, 'sky-charm', '#b4dfaf', 0, 45);
  add(5, 0, 78, 'dream-jar', '#ffd0e2', 4, 48);
  add(5, 58, 29, 'dream-crane', '#e4d5f8', 0, 49);
  add(6, -54, 45, 'dream-jar', '#b1efdc', 5, 47);
  add(6, 0, 95, 'dream-box', '#d9c9ef', 1, 44);
  add(6, 54, 29, 'dream-crane', '#ffdfb6', 2, 47);
  add(7, 0, 39, 'dream-jar', '#c8e7ff', 6, 42);
  add(8, 0, 35, 'dream-crane', '#e6cfff', 0, 45);
  add(9, -32, 45, 'sky-charm', '#f2d4bc', 1, 43);
  add(9, 31, 47, 'dream-jar', '#d4f8b3', 5, 44);
  add(10, 0, 63, 'dream-jar', '#b9f0f7', 6, 47);
  add(11, -34, 39, 'dream-box', '#a9ddd5', 0, 43);
  add(11, 31, 82, 'dream-jar', '#ffd2b2', 1, 46);
  add(12, -36, 66, 'sky-charm', '#99d8b3', 0, 43);
  add(12, 33, 30, 'dream-jar', '#cfc0ff', 2, 46);
  add(13, -31, 28, 'dream-jar', '#f6badb', 4, 43);
  add(13, 31, 18, 'dream-box', '#e8d3b6', 1, 41);
  return {
    s,
    clouds,
    pendants,
    floor: height - 16,
    hookY: pendants[2]!.y,
  };
}
