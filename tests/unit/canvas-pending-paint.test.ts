import { expect, it } from 'vitest';
import { projectPendingPaint } from '../../apps/web/src/features/canvas/pending-paint';
import type {
  CanvasCommand,
  PublicCanvasObject,
} from '../../packages/contracts/src/canvas';
const body = {
  kind: 'stamp',
  stamp: 'star',
  color: '#75aa87',
  size: 64,
  rotation: 0,
} as const;
const command: CanvasCommand = {
  action: 'add',
  requestId: 'request',
  epoch: 'epoch',
  id: 'local',
  x: 500,
  y: 600,
  body,
};
const row: PublicCanvasObject = {
  id: 'saved',
  x: 200,
  y: 300,
  body,
  mine: true,
  deleted: false,
  version: 4,
  revision: 10,
  createdAt: 1,
  updatedAt: 1,
};
it('keeps local paint visible before acknowledgement without mutating server rows', () => {
  const server = [row],
    pending = [{ command, submittedAt: 20 }];
  expect(projectPendingPaint(server, pending)).toMatchObject([
    { id: 'saved' },
    { id: 'local', x: 500, version: 0, mine: true },
  ]);
  expect(server).toEqual([row]);
  expect(projectPendingPaint(server, [])).toEqual(server);
  const later = { ...command, id: 'alphabetically-earlier' };
  expect(
    projectPendingPaint(server, [
      { command, submittedAt: 20 },
      { command: later, submittedAt: 21 },
    ]).map((o) => o.id),
  ).toEqual(['saved', 'local', 'alphabetically-earlier']);
});
it('rebases pending edits/removals over synchronization and never hides foreign artwork', () => {
  const foreign = { ...row, id: 'foreign', mine: false };
  const edit = {
    ...command,
    action: 'edit',
    id: 'saved',
    version: 4,
    x: 350,
  } as CanvasCommand;
  const remove = {
    action: 'remove',
    requestId: 'remove',
    epoch: 'epoch',
    id: 'foreign',
    version: 4,
  } as CanvasCommand;
  expect(
    projectPendingPaint(
      [row, foreign],
      [
        { command: edit, submittedAt: 2 },
        { command: remove, submittedAt: 3 },
      ],
    ),
  ).toMatchObject([{ id: 'foreign' }, { id: 'saved', x: 350, version: 5 }]);
  expect(
    projectPendingPaint(
      [row],
      [{ command: { ...remove, id: 'saved' }, submittedAt: 3 }],
    ),
  ).toEqual([]);
});
it('waits for text moderation and removes only pending paint on rejection or rollback', () => {
  const note = {
    ...command,
    body: {
      kind: 'note',
      style: 'tape',
      color: '#75aa87',
      text: 'private pending text',
      width: 224,
      height: 172,
      rotation: 0,
    },
  } as CanvasCommand;
  expect(
    projectPendingPaint([row], [{ command: note, submittedAt: 2 }]),
  ).toEqual([row]);
  expect(
    projectPendingPaint([row, { ...row, id: 'other', mine: false }], []),
  ).toHaveLength(2);
});
