import type { CanvasCommand, PublicCanvasObject } from '@snh/contracts/canvas';

/** Server rows stay authoritative. Pending paint is only a local projection;
 * rejection, timeout or board replacement removes it without undoing others. */
export function projectPendingPaint(
  authoritative: Iterable<PublicCanvasObject>,
  pending: Iterable<{ command: CanvasCommand; submittedAt: number }>,
) {
  const visible = new Map([...authoritative].map((o) => [o.id, o]));
  let nextRevision = 0;
  for (const object of visible.values())
    nextRevision = Math.max(nextRevision, object.revision);
  for (const { command: c, submittedAt } of pending) {
    const old = visible.get(c.id);
    if (c.action === 'remove') {
      if (old?.mine) visible.delete(c.id);
    } else if (c.body.kind !== 'note' && (c.action === 'add' || old?.mine)) {
      visible.set(c.id, {
        id: c.id,
        x: c.x,
        y: c.y,
        body: c.body,
        mine: true,
        deleted: false,
        version: (old?.version ?? -1) + 1,
        revision: ++nextRevision,
        createdAt: old?.createdAt ?? submittedAt,
        updatedAt: submittedAt,
      });
    }
  }
  return [...visible.values()].sort(
    (a, b) => a.revision - b.revision || a.id.localeCompare(b.id),
  );
}
