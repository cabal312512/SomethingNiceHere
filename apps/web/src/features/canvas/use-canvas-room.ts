import { useEffect, useRef, useState } from 'react';
import { api } from '@snh/api-client';
import { projectPendingPaint } from './pending-paint';
import {
  type CanvasBoard,
  type CanvasCommand,
  type PublicCanvasObject,
} from '@snh/contracts/canvas';

type Pending = {
  command: CanvasCommand;
  submittedAt: number;
  resolve: (o: PublicCanvasObject) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};
export function useCanvasRoom() {
  const [board, setBoard] = useState<CanvasBoard>(),
    [objects, setObjects] = useState<PublicCanvasObject[]>([]),
    [drafts, setDrafts] = useState<PublicCanvasObject[]>([]),
    [status, setStatus] = useState<'connecting' | 'online' | 'offline'>(
      'connecting',
    ),
    [people, setPeople] = useState(0),
    [error, setError] = useState('');
  const socket = useRef<WebSocket | null>(null),
    pending = useRef(new Map<string, Pending>()),
    rows = useRef(new Map<string, PublicCanvasObject>()),
    currentBoard = useRef<CanvasBoard | undefined>(undefined),
    remote = useRef(
      new Map<string, { object: PublicCanvasObject; until: number }>(),
    );
  const publish = () =>
    setObjects(
      projectPendingPaint(rows.current.values(), pending.current.values()),
    );
  const put = (object: PublicCanvasObject) => {
    const old = rows.current.get(object.id);
    if (
      (old && old.version > object.version) ||
      (!old &&
        !object.deleted &&
        object.revision < (currentBoard.current?.revision ?? 0))
    )
      return;
    if (object.deleted) rows.current.delete(object.id);
    else rows.current.set(object.id, object);
  };
  useEffect(() => {
    let alive = true,
      attempt = 0,
      reconnect: ReturnType<typeof setTimeout> | undefined,
      stable: ReturnType<typeof setTimeout> | undefined;
    let incoming:
      | {
          id: string;
          board: CanvasBoard;
          rows: Map<string, PublicCanvasObject>;
        }
      | undefined;
    async function connect() {
      if (!alive) return;
      setStatus('connecting');
      try {
        const { ticket } = await api.canvasTicket();
        if (!alive) return;
        const url = new URL('/api/canvas/socket', location.href);
        url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(url, ['snh-canvas-v1', 'ticket.' + ticket]);
        socket.current = ws;
        let firstSync = true;
        ws.onmessage = (event) => {
          if (!alive || socket.current !== ws) return;
          let message;
          try {
            message = JSON.parse(event.data);
          } catch {
            ws.close();
            return;
          }
          if (message.type === 'sync-start')
            incoming = {
              id: message.id,
              board: message.board,
              rows: message.reset ? new Map() : new Map(rows.current),
            };
          else if (
            message.type === 'sync-chunk' &&
            incoming &&
            incoming.id === message.id
          )
            for (const o of message.objects as PublicCanvasObject[]) {
              if (o.deleted) incoming.rows.delete(o.id);
              else incoming.rows.set(o.id, o);
            }
          else if (
            message.type === 'sync-end' &&
            incoming &&
            incoming.id === message.id
          ) {
            rows.current = incoming.rows;
            currentBoard.current = incoming.board;
            setBoard(incoming.board);
            incoming = undefined;
            if (
              !currentBoard.current.settings.enabled ||
              currentBoard.current.settings.frozen
            ) {
              remote.current.clear();
              for (const [id, item] of pending.current) {
                clearTimeout(item.timer);
                item.reject(new Error('CANVAS_FROZEN'));
                pending.current.delete(id);
              }
            }
            setStatus('online');
            if (firstSync)
              stable = setTimeout(() => {
                attempt = 0;
              }, 20000);
            for (const [id, value] of remote.current)
              if (rows.current.has(value.object.id)) remote.current.delete(id);
            setDrafts([...remote.current.values()].map((v) => v.object));
            for (const [id, item] of pending.current) {
              if (item.command.epoch !== currentBoard.current.epoch) {
                clearTimeout(item.timer);
                item.reject(new Error('CANVAS_CHANGED'));
                pending.current.delete(id);
              } else if (firstSync) ws.send(JSON.stringify(item.command));
            }
            publish();
            firstSync = false;
          } else if (message.type === 'ack') {
            const item = pending.current.get(message.requestId);
            if (item) {
              clearTimeout(item.timer);
              pending.current.delete(message.requestId);
              put(message.object);
              publish();
              item.resolve(message.object);
            }
          } else if (message.type === 'error') {
            const item = pending.current.get(message.requestId);
            if (item) {
              clearTimeout(item.timer);
              pending.current.delete(message.requestId);
              item.reject(new Error(message.code));
              publish();
            }
            setError(message.code);
            if (
              message.code === 'CANVAS_CHANGED' ||
              message.code === 'VERSION_CONFLICT'
            )
              ws.send(JSON.stringify({ type: 'sync' }));
          } else if (message.type === 'presence') setPeople(message.count);
          else if (message.type === 'draft') {
            if (rows.current.has(message.object.id)) return;
            remote.current.set(message.peerId, {
              object: message.object,
              until: Date.now() + 2200,
            });
            setDrafts([...remote.current.values()].map((v) => v.object));
          } else if (message.type === 'draft-clear') {
            const draft = remote.current.get(message.peerId);
            if (draft) draft.until = Date.now() + 250;
          }
        };
        ws.onclose = (event) => {
          if (!alive || socket.current !== ws) return;
          if (event.code === 1012) {
            for (const item of pending.current.values()) {
              clearTimeout(item.timer);
              item.reject(new Error('CANVAS_CHANGED'));
            }
            pending.current.clear();
            publish();
          }
          setStatus('offline');
          clearTimeout(stable);
          incoming = undefined;
          remote.current.clear();
          setDrafts([]);
          reconnect = setTimeout(
            () => void connect(),
            Math.min(12000, 700 * 2 ** Math.min(attempt++, 4)) +
              Math.random() * 300,
          );
        };
        ws.onerror = () => ws.close();
      } catch {
        if (alive) {
          setStatus('offline');
          reconnect = setTimeout(
            () => void connect(),
            Math.min(15000, 1500 * 2 ** Math.min(attempt++, 4)),
          );
        }
      }
    }
    void connect();
    const expire = setInterval(() => {
      let changed = false;
      for (const [id, value] of remote.current)
        if (value.until < Date.now()) {
          remote.current.delete(id);
          changed = true;
        }
      if (changed) setDrafts([...remote.current.values()].map((v) => v.object));
    }, 1000);
    return () => {
      alive = false;
      clearTimeout(reconnect);
      clearTimeout(stable);
      clearInterval(expire);
      socket.current?.close();
      socket.current = null;
      for (const item of pending.current.values()) {
        clearTimeout(item.timer);
        item.reject(new Error('CANVAS_LEFT'));
      }
      pending.current.clear();
    };
  }, []);
  const submit = (
    input:
      | Omit<Extract<CanvasCommand, { action: 'add' }>, 'requestId' | 'epoch'>
      | Omit<
          Extract<CanvasCommand, { action: 'remove' }>,
          'requestId' | 'epoch'
        >
      | Omit<Extract<CanvasCommand, { action: 'edit' }>, 'requestId' | 'epoch'>,
  ) => {
    const ws = socket.current,
      b = currentBoard.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !b || status !== 'online')
      return Promise.reject(new Error('CANVAS_OFFLINE'));
    if (!b.settings.enabled || b.settings.frozen)
      return Promise.reject(new Error('CANVAS_FROZEN'));
    if (pending.current.size >= 64)
      return Promise.reject(new Error('RATE_LIMITED'));
    const command = {
      ...input,
      requestId: crypto.randomUUID(),
      epoch: b.epoch,
    } as CanvasCommand;
    return new Promise<PublicCanvasObject>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.current.delete(command.requestId);
        publish();
        reject(new Error('CANVAS_TIMEOUT'));
      }, 20000);
      pending.current.set(command.requestId, {
        command,
        submittedAt: Date.now(),
        resolve,
        reject,
        timer,
      });
      publish();
      ws.send(JSON.stringify(command));
    });
  };
  const preview = (object?: PublicCanvasObject) => {
    const ws = socket.current;
    if (
      object &&
      currentBoard.current?.settings.enabled &&
      !currentBoard.current.settings.frozen &&
      status === 'online' &&
      ws?.readyState === WebSocket.OPEN &&
      ws.bufferedAmount < 64000
    )
      ws.send(
        JSON.stringify({
          type: 'draft',
          object: { ...object, ownerId: null, mine: undefined },
        }),
      );
  };
  return {
    board,
    objects,
    drafts,
    status,
    people,
    error,
    clearError: () => setError(''),
    submit,
    preview,
  };
}
