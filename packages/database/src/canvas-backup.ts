import {
  canvasBoardSchema,
  canvasObjectSchema,
  canvasSnapshotSchema,
} from '@snh/contracts/canvas';
import { invalid } from './backup-validation';
export function validateCanvasBackup(
  boards: Record<string, unknown>[],
  objects: Record<string, unknown>[],
  snapshots: Record<string, unknown>[],
) {
  if (
    boards.length > 1 ||
    snapshots.length > 8 ||
    objects.length > 12000 ||
    (!boards.length && (objects.length || snapshots.length))
  )
    invalid();
  if (
    boards.some((b) => !canvasBoardSchema.safeParse(b).success) ||
    objects.some((o) => !canvasObjectSchema.safeParse(o).success) ||
    snapshots.some((s) => !canvasSnapshotSchema.safeParse(s).success)
  )
    invalid();
  if (
    boards.length &&
    objects.some((o) => Number(o.revision) > Number(boards[0]!.revision))
  )
    invalid();
  if (objects.filter((o) => !o.deleted).length > 6000) invalid();
}
