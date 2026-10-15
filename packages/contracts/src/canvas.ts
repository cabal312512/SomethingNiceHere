import { z } from 'zod';

export const canvasWidth = 12000,
  canvasHeight = 8000,
  canvasObjectLimit = 6000;
export const canvasColors = [
  '#397fc5',
  '#36a7b5',
  '#58b597',
  '#92b863',
  '#e7bb54',
  '#eea16c',
  '#e9808a',
  '#d88fbd',
  '#a297d6',
  '#7e9fd1',
  '#486b82',
  '#fff1ce',
] as const;
// Changing the picker must not invalidate existing paintings or backups.
const canvasColorSchema = z.enum([
  ...canvasColors,
  '#367d9a',
  '#e59286',
  '#d6ac57',
  '#75aa87',
  '#829acc',
  '#ae88c5',
  '#e5adca',
  '#edf6df',
]);
export const canvasBrushes = [
  'ink',
  'pencil',
  'marker',
  'line',
  'arrow',
  'rectangle',
  'ellipse',
  'ribbon',
  'bubbles',
  'garden',
  'constellation',
  'stitch',
  'mosaic',
  'cloud',
  'ripple',
  'firefly',
] as const;
export const canvasNoteStyles = [
  'tape',
  'fold',
  'ticket',
  'leaf',
  'cloud',
  'postcard',
  'torn',
  'tab',
] as const;
export const canvasStamps = [
  'planet',
  'kite',
  'sprout',
  'shell',
  'star',
  'plane',
  'balloon',
  'pinwheel',
  'mushroom',
  'house',
  'tree',
  'butterfly',
] as const;
const finite = z.number().finite();
const coordinate = (max: number) =>
  finite
    .int()
    .min(24)
    .max(max - 24);
const point = z.tuple([finite.min(0).max(640), finite.min(0).max(640)]);
const text = z
  .string()
  .trim()
  .min(1)
  .max(280)
  .refine(
    (s) =>
      // eslint-disable-next-line no-control-regex -- Keep line breaks, reject hidden direction and control characters.
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(
        s,
      ),
    'INVALID_TEXT',
  );
export const canvasBodySchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('stroke'),
      brush: z.enum(canvasBrushes),
      color: canvasColorSchema,
      size: finite.min(2).max(18),
      points: z.array(point).min(2).max(160),
    })
    .strict()
    .refine(
      (v) =>
        v.points
          .slice(1)
          .reduce(
            (sum, p, i) =>
              sum + Math.hypot(p[0] - v.points[i]![0], p[1] - v.points[i]![1]),
            0,
          ) <= 1600,
      'STROKE_TOO_LONG',
    ),
  z
    .object({
      kind: z.literal('note'),
      style: z.enum(canvasNoteStyles),
      color: canvasColorSchema,
      text,
      width: finite.min(180).max(280),
      height: finite.min(120).max(240),
      rotation: finite.min(-180).max(180),
    })
    .strict(),
  z
    .object({
      kind: z.literal('stamp'),
      stamp: z.enum(canvasStamps),
      color: canvasColorSchema,
      size: finite.min(64).max(112),
      rotation: finite.min(-25).max(25),
    })
    .strict(),
]);
export type CanvasBody = z.infer<typeof canvasBodySchema>;
/** Shared by validation, picking and viewport clamping. Rotation is around the centre. */
export function canvasBodyBounds(body: CanvasBody) {
  if (body.kind === 'stroke')
    return {
      x: -36,
      y: -36,
      width: Math.max(...body.points.map((p) => p[0])) + 72,
      height: Math.max(...body.points.map((p) => p[1])) + 72,
    };
  const width = body.kind === 'note' ? body.width : body.size,
    height = body.kind === 'note' ? body.height : body.size,
    radians = (body.rotation * Math.PI) / 180,
    cos = Math.abs(Math.cos(radians)),
    sin = Math.abs(Math.sin(radians)),
    rotatedWidth = width * cos + height * sin + 24,
    rotatedHeight = width * sin + height * cos + 24;
  return {
    x: (width - rotatedWidth) / 2,
    y: (height - rotatedHeight) / 2,
    width: rotatedWidth,
    height: rotatedHeight,
  };
}
export const canvasSettingsSchema = z
  .object({
    enabled: z.boolean(),
    frozen: z.boolean(),
    operationsPerMinute: z.number().int().min(6).max(90),
    maxPerPerson: z.number().int().min(20).max(600),
    maxNotesPerPerson: z.number().int().min(1).max(60),
  })
  .strict();
export const canvasBoardSchema = z
  .object({
    id: z.literal(1),
    epoch: z.string().uuid(),
    revision: z.number().int().nonnegative(),
    settings: canvasSettingsSchema,
  })
  .strict();
export type CanvasBoard = z.infer<typeof canvasBoardSchema>;
export const canvasObjectSchema = z
  .object({
    id: z.string().uuid(),
    ownerId: z.string().uuid().nullable(),
    x: coordinate(canvasWidth),
    y: coordinate(canvasHeight),
    body: canvasBodySchema,
    version: z.number().int().nonnegative(),
    revision: z.number().int().nonnegative(),
    deleted: z.boolean(),
    createdAt: z.number().int().nonnegative(),
    updatedAt: z.number().int().nonnegative(),
  })
  .strict()
  .refine((v) => {
    const bounds = canvasBodyBounds(v.body);
    return (
      v.x + bounds.x >= 0 &&
      v.y + bounds.y >= 0 &&
      v.x + bounds.x + bounds.width <= canvasWidth &&
      v.y + bounds.y + bounds.height <= canvasHeight
    );
  }, 'OUTSIDE_CANVAS');
export type CanvasObject = z.infer<typeof canvasObjectSchema>;
export type PublicCanvasObject = Omit<CanvasObject, 'ownerId'> & {
  mine: boolean;
};
const commandBase = { requestId: z.string().uuid(), epoch: z.string().uuid() };
export const canvasCommandSchema = z.discriminatedUnion('action', [
  z
    .object({
      ...commandBase,
      action: z.literal('add'),
      id: z.string().uuid(),
      x: coordinate(canvasWidth),
      y: coordinate(canvasHeight),
      body: canvasBodySchema,
    })
    .strict(),
  z
    .object({
      ...commandBase,
      action: z.literal('remove'),
      id: z.string().uuid(),
      version: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      ...commandBase,
      action: z.literal('edit'),
      id: z.string().uuid(),
      version: z.number().int().nonnegative(),
      x: coordinate(canvasWidth),
      y: coordinate(canvasHeight),
      body: canvasBodySchema,
    })
    .strict(),
]);
export type CanvasCommand = z.infer<typeof canvasCommandSchema>;
export type CanvasDelta = {
  board: CanvasBoard;
  reset: boolean;
  objects: CanvasObject[];
};
export const canvasSnapshotSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(60),
    createdAt: z.number().int().nonnegative(),
    objects: z.array(canvasObjectSchema).max(canvasObjectLimit),
    settings: canvasSettingsSchema,
  })
  .strict()
  .refine(
    (v) =>
      new Set(v.objects.map((o) => o.id)).size === v.objects.length &&
      v.objects.every((o) => !o.deleted),
    'INVALID_SNAPSHOT',
  );
export type CanvasSnapshot = z.infer<typeof canvasSnapshotSchema>;
export const canvasAdminActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('settings'),
      revision: z.number().int().nonnegative(),
      settings: canvasSettingsSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal('snapshot'),
      name: z.string().trim().min(1).max(60),
    })
    .strict(),
  z
    .object({
      action: z.literal('restore'),
      revision: z.number().int().nonnegative(),
      id: z.string().uuid(),
    })
    .strict(),
  z
    .object({
      action: z.literal('clear'),
      revision: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({ action: z.literal('object'), command: canvasCommandSchema })
    .strict(),
]);
export type CanvasAdminAction = z.infer<typeof canvasAdminActionSchema>;
export function emptyCanvasBoard(): CanvasBoard {
  return {
    id: 1,
    epoch: crypto.randomUUID(),
    revision: 0,
    settings: {
      enabled: true,
      frozen: false,
      operationsPerMinute: 45,
      maxPerPerson: 240,
      maxNotesPerPerson: 30,
    },
  };
}
export function publicCanvasObject(
  object: CanvasObject,
  ownerId?: string,
): PublicCanvasObject {
  const { ownerId: owner, ...rest } = object;
  return { ...rest, mine: !!ownerId && owner === ownerId };
}
