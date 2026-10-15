import { useEffect, useRef, useState } from 'react';
import {
  canvasBoardSchema,
  type CanvasBoard,
  type CanvasObject,
  type CanvasAdminAction,
  type CanvasDelta,
  type CanvasSnapshot,
} from '@snh/contracts/canvas';
import { request, explain } from './api';
import { CanvasStage } from '../../web/src/features/canvas/CanvasStage';
import { drawCanvas } from '../../web/src/features/canvas/render';
import '../../web/src/features/canvas/canvas.css';
import './canvas-admin.css';
type State = CanvasDelta & {
  snapshots: { id: string; name: string; count: number; createdAt: number }[];
};
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function CanvasAdmin() {
  const [board, setBoard] = useState<CanvasBoard>(),
    [objects, setObjects] = useState<CanvasObject[]>([]),
    [snapshots, setSnapshots] = useState<State['snapshots']>([]),
    [selected, setSelected] = useState<CanvasObject>(),
    [note, setNote] = useState(''),
    [name, setName] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [tool, setTool] = useState('select');
  const cursor = useRef<CanvasBoard | undefined>(undefined),
    rows = useRef(new Map<string, CanvasObject>()),
    refreshRef = useRef<() => Promise<void>>(async () => {}),
    active = useRef(true);
  async function refresh() {
    const previous = cursor.current,
      query = previous
        ? `?after=${previous.revision}&epoch=${previous.epoch}`
        : '';
    try {
      const next = await request<State>('/canvas' + query);
      if (!active.current) return;
      if (next.reset) rows.current.clear();
      for (const o of next.objects) {
        if (o.deleted) rows.current.delete(o.id);
        else rows.current.set(o.id, o);
      }
      cursor.current = next.board;
      setBoard(next.board);
      setObjects(
        [...rows.current.values()].sort(
          (a, b) => a.revision - b.revision || a.id.localeCompare(b.id),
        ),
      );
      setSnapshots(next.snapshots);
    } catch (e) {
      if (active.current) setError(explain(e));
    }
  }
  refreshRef.current = refresh;
  useEffect(() => {
    active.current = true;
    void refreshRef.current();
    const timer = setInterval(() => {
      if (!document.hidden) void refreshRef.current();
    }, 2000);
    return () => {
      active.current = false;
      clearInterval(timer);
    };
  }, []);
  async function act(action: CanvasAdminAction) {
    setBusy(true);
    setError('');
    try {
      const result = await request<{ id?: string }>('/canvas/action', {
        method: 'POST',
        body: action,
      });
      await refresh();
      if (action.action === 'object')
        setSelected((old) =>
          old?.id === action.command.id ? rows.current.get(old.id) : old,
        );
      if (action.action === 'restore' || action.action === 'clear')
        setSelected(undefined);
      return result;
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }
  async function erase(o: Pick<CanvasObject, 'id' | 'version'>) {
    if (
      !board ||
      !confirm(
        '删除这件作品后，所有人的画布会同步移除它。其他作品、账号、心情小记不受影响。若需恢复，请事先保存快照。',
      )
    )
      return;
    await act({
      action: 'object',
      command: {
        requestId: crypto.randomUUID(),
        epoch: board.epoch,
        action: 'remove',
        id: o.id,
        version: o.version,
      },
    });
    setSelected(undefined);
  }
  function exportImage() {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 2000;
    drawCanvas(
      canvas.getContext('2d')!,
      objects,
      { x: 6000, y: 4000, zoom: 0.25 },
      3000,
      2000,
    );
    canvas.toBlob((blob) => {
      if (blob) download(blob, '一起画-全图.png');
    });
  }
  return (
    <section className="canvas-admin">
      <header className="canvas-admin-heading">
        <h2>一起画</h2>
        <span>
          {objects.length} 件作品 ·{' '}
          {board?.settings.enabled
            ? board.settings.frozen
              ? '已冻结'
              : '开放中'
            : '已关闭'}{' '}
          · 每 2 秒更新
        </span>
        <button onClick={() => void refresh()}>刷新</button>
      </header>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="canvas-admin-layout">
        <aside className="canvas-admin-settings">
          <h3>画布状态</h3>
          {board && (
            <>
              <button
                disabled={busy}
                onClick={() =>
                  void act({
                    action: 'settings',
                    revision: board.revision,
                    settings: {
                      ...board.settings,
                      frozen: !board.settings.frozen,
                    },
                  })
                }
              >
                {board.settings.frozen ? '解除冻结' : '冻结修改'}
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    board.settings.enabled &&
                    !confirm(
                      '关闭后，前台暂时不能进入和修改，已有作品及快照全部保留。重新开放后恢复可见。',
                    )
                  )
                    return;
                  void act({
                    action: 'settings',
                    revision: board.revision,
                    settings: {
                      ...board.settings,
                      enabled: !board.settings.enabled,
                    },
                  });
                }}
              >
                {board.settings.enabled ? '关闭入口' : '重新开放'}
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget),
                    settings = {
                      ...board.settings,
                      operationsPerMinute: Number(data.get('rate')),
                      maxPerPerson: Number(data.get('max')),
                      maxNotesPerPerson: Number(data.get('notes')),
                    };
                  const parsed = canvasBoardSchema.safeParse({
                    ...board,
                    settings,
                  });
                  if (parsed.success)
                    void act({
                      action: 'settings',
                      revision: board.revision,
                      settings,
                    });
                }}
              >
                <label>
                  每人每分钟操作
                  <input
                    key={`rate-${board.settings.operationsPerMinute}`}
                    name="rate"
                    type="number"
                    min="6"
                    max="90"
                    defaultValue={board.settings.operationsPerMinute}
                  />
                </label>
                <label>
                  每人最多保留作品
                  <input
                    key={`max-${board.settings.maxPerPerson}`}
                    name="max"
                    type="number"
                    min="20"
                    max="600"
                    defaultValue={board.settings.maxPerPerson}
                  />
                </label>
                <label>
                  其中最多保留便签
                  <input
                    key={`notes-${board.settings.maxNotesPerPerson}`}
                    name="notes"
                    type="number"
                    min="1"
                    max="60"
                    defaultValue={board.settings.maxNotesPerPerson}
                  />
                </label>
                <button disabled={busy}>保存限制</button>
              </form>
            </>
          )}
          <h3>快照与导出</h3>
          <input
            aria-label="快照名称"
            placeholder="快照名称（可不填）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
          />
          <button
            disabled={busy || !board}
            onClick={() =>
              void act({
                action: 'snapshot',
                name:
                  name.trim() ||
                  new Date().toLocaleString('zh-CN', { hour12: false }),
              })
            }
          >
            保存完整快照
          </button>
          <button onClick={exportImage}>导出全图 PNG</button>
          <small>
            保留最近 8 份快照；下载 JSON
            可保留完整矢量数据与归属。整站备份也包含画布。
          </small>
          {snapshots.map((s) => (
            <div className="canvas-snapshot-row" key={s.id}>
              <strong>{s.name}</strong>
              <small>
                {s.count} 件 · {new Date(s.createdAt).toLocaleString('zh-CN')}
              </small>
              <div>
                <button
                  onClick={async () => {
                    const data = await request<CanvasSnapshot>(
                      '/canvas/snapshots/' + s.id,
                    );
                    download(
                      new Blob([JSON.stringify(data)], {
                        type: 'application/json',
                      }),
                      `一起画-${s.id.slice(0, 8)}.json`,
                    );
                  }}
                >
                  下载 JSON
                </button>
                <button
                  disabled={busy || !board}
                  onClick={() => {
                    if (
                      board &&
                      confirm(
                        '恢复将替换公共画布上的全部作品，并立即同步给所有人。当前画布会先自动保存快照；冻结和关闭状态保持不变。其他功能不受影响。',
                      )
                    )
                      void act({
                        action: 'restore',
                        revision: board.revision,
                        id: s.id,
                      });
                  }}
                >
                  恢复
                </button>
              </div>
            </div>
          ))}
          <button
            className="danger"
            disabled={busy || !board}
            onClick={() => {
              if (
                board &&
                confirm(
                  '清空会移除公共画布上的所有作品，所有用户立即同步。当前画布会先自动保存快照；账号、小记和其他功能不受影响。',
                )
              )
                void act({ action: 'clear', revision: board.revision });
            }}
          >
            清空画布
          </button>
        </aside>
        <div className="canvas-admin-workspace">
          <div className="canvas-admin-preview shared-canvas-stage">
            <div className="canvas-admin-tools">
              <button
                onClick={() => setTool('select')}
                aria-pressed={tool === 'select'}
              >
                选择 / 移动
              </button>
              <button
                onClick={() => setTool('hand')}
                aria-pressed={tool === 'hand'}
              >
                移动视角
              </button>
              <button
                onClick={() => setTool('erase')}
                aria-pressed={tool === 'erase'}
              >
                管理员橡皮
              </button>
            </div>
            <CanvasStage
              objects={objects.map((o) => ({ ...o, mine: true }))}
              tool={tool}
              brush="ink"
              color="#367d9a"
              size={7}
              writable={true}
              admin={true}
              onAdd={() => {}}
              onRemove={(o) => void erase(o)}
              onEdit={async (o) => {
                if (board)
                  await act({
                    action: 'object',
                    command: {
                      requestId: crypto.randomUUID(),
                      epoch: board.epoch,
                      action: 'edit',
                      id: o.id,
                      version: o.version,
                      x: o.x,
                      y: o.y,
                      body: o.body,
                    },
                  });
              }}
              onSelect={(o) => {
                const original = objects.find((row) => row.id === o?.id);
                setSelected(original);
                setNote(
                  original?.body.kind === 'note' ? original.body.text : '',
                );
              }}
            />
          </div>
          <div className="canvas-admin-inspector">
            <h3>选中的作品</h3>
            {selected ? (
              <>
                <p>
                  ID：{selected.id} · 作者标识：{selected.ownerId ?? '已匿名化'}
                  · 类型：{selected.body.kind} · 版本：{selected.version}
                </p>
                {selected.body.kind === 'note' && (
                  <>
                    <textarea
                      aria-label="便签正文"
                      value={note}
                      maxLength={280}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <button
                      disabled={busy || !board || !note.trim()}
                      onClick={() => {
                        if (board && selected.body.kind === 'note')
                          void act({
                            action: 'object',
                            command: {
                              requestId: crypto.randomUUID(),
                              epoch: board.epoch,
                              action: 'edit',
                              id: selected.id,
                              version: selected.version,
                              x: selected.x,
                              y: selected.y,
                              body: { ...selected.body, text: note },
                            },
                          });
                      }}
                    >
                      修改便签
                    </button>
                  </>
                )}
                <button className="danger" onClick={() => void erase(selected)}>
                  删除这件作品
                </button>
              </>
            ) : (
              <p>在画布上选择作品可查看、拖动或删除；便签可以修改文字。</p>
            )}
            <small>
              便签使用自动文本检查，不产生待审记录。绘画不具备图像自动审核；发现不当图形时可冻结画布并使用管理员橡皮。
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}
