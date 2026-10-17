import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import type { Repository } from '@snh/domain';
import { DomainError } from '@snh/domain/errors';
import { applyCanvasCommand } from '@snh/domain/canvas';
import {
  canvasCommandSchema,
  canvasObjectSchema,
  publicCanvasObject,
  type CanvasBoard,
  type CanvasObject,
} from '@snh/contracts/canvas';
import type { AppConfig } from '@snh/config';
import type { CanvasIdentity, CanvasLive } from './canvas';
import { randomToken } from './security';

type Peer = {
  socket: WebSocket;
  identity: CanvasIdentity;
  id: string;
  alive: boolean;
  queue: Promise<unknown>;
  output: Promise<unknown>;
  outgoing: number;
  pending: number;
  second: number;
  messages: number;
  drafts: number;
};
export class CanvasSocketHub implements CanvasLive {
  private tickets = new Map<
    string,
    { identity: CanvasIdentity; until: number }
  >();
  private peers = new Set<Peer>();
  private objects = new Map<string, CanvasObject>();
  private board?: CanvasBoard;
  private refreshing?: Promise<void>;
  private again = false;
  private paused = false;
  private scheduled?: ReturnType<typeof setTimeout>;
  private server = new WebSocketServer({
    noServer: true,
    maxPayload: 24 * 1024,
    perMessageDeflate: false,
    handleProtocols: (protocols) =>
      protocols.has('snh-canvas-v1') ? 'snh-canvas-v1' : false,
  });
  private poll: ReturnType<typeof setInterval>;
  private heartbeat: ReturnType<typeof setInterval>;
  constructor(
    private repo: Repository,
    private config: AppConfig,
  ) {
    this.poll = setInterval(() => {
      if (this.peers.size) this.notify();
    }, 1000);
    this.heartbeat = setInterval(() => {
      for (const p of this.peers) {
        if (!p.alive || p.identity.expiresAt <= Date.now())
          p.socket.terminate();
        else {
          p.alive = false;
          p.socket.ping();
        }
      }
      this.expireTickets();
    }, 25000);
    this.poll.unref();
    this.heartbeat.unref();
  }
  private expireTickets() {
    for (const [key, value] of this.tickets)
      if (value.until < Date.now()) this.tickets.delete(key);
  }
  issue(identity: CanvasIdentity) {
    if (this.paused) throw new DomainError('BACKUP_BUSY', 409);
    this.expireTickets();
    if (this.tickets.size >= 256) throw new DomainError('RATE_LIMITED', 429);
    const ticket = randomToken();
    this.tickets.set(ticket, { identity, until: Date.now() + 30000 });
    return ticket;
  }
  attach(http: Server) {
    http.on('upgrade', (request, socket, head) => {
      const deny = (code: number) => {
        socket.end(
          `HTTP/1.1 ${code} Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
        );
      };
      if (request.url !== '/api/canvas/socket') return deny(404);
      if (this.paused) return deny(503);
      if (request.headers.origin !== this.config.APP_ORIGIN) return deny(403);
      const protocols =
          request.headers['sec-websocket-protocol']
            ?.split(',')
            .map((p) => p.trim()) ?? [],
        key = protocols.find((p) => p.startsWith('ticket.'))?.slice(7),
        ticket = key ? this.tickets.get(key) : undefined;
      if (
        !protocols.includes('snh-canvas-v1') ||
        !key ||
        !ticket ||
        ticket.until < Date.now()
      )
        return deny(403);
      this.tickets.delete(key);
      if (
        this.peers.size >= 120 ||
        [...this.peers].filter((p) => p.identity.id === ticket.identity.id)
          .length >= 3 ||
        [...this.peers].filter((p) => p.identity.ip === ticket.identity.ip)
          .length >= 12
      )
        return deny(429);
      this.server.handleUpgrade(request, socket, head, (ws) => {
        const peer: Peer = {
          socket: ws,
          identity: ticket.identity,
          id: crypto.randomUUID(),
          alive: true,
          queue: Promise.resolve(),
          output: Promise.resolve(),
          outgoing: 0,
          pending: 0,
          second: 0,
          messages: 0,
          drafts: 0,
        };
        this.peers.add(peer);
        ws.on('pong', () => {
          peer.alive = true;
        });
        ws.on('error', () => ws.terminate());
        ws.on('close', () => {
          this.peers.delete(peer);
          this.broadcastDraft({ type: 'draft-clear', peerId: peer.id });
          this.presence();
        });
        ws.on('message', (data, binary) => {
          if (binary || peer.pending >= 12)
            return ws.close(1008, 'Too many messages');
          const second = Math.floor(Date.now() / 1000);
          if (peer.second !== second) {
            peer.second = second;
            peer.messages = 0;
            peer.drafts = 0;
          }
          if (++peer.messages > 24) return ws.close(1008, 'Rate limit');
          let value: unknown;
          try {
            value = JSON.parse(data.toString());
          } catch {
            return ws.close(1008, 'Invalid message');
          }
          if (
            typeof value === 'object' &&
            value !== null &&
            'type' in value &&
            value.type === 'draft'
          ) {
            if (++peer.drafts <= 8) this.draft(peer, value);
            return;
          }
          if (
            typeof value === 'object' &&
            value !== null &&
            'type' in value &&
            value.type === 'sync'
          ) {
            peer.pending++;
            peer.queue = peer.queue
              .catch(() => {})
              .then(async () => {
                await this.refresh();
                this.sync(peer, true);
              })
              .finally(() => {
                peer.pending--;
              });
            return;
          }
          peer.pending++;
          peer.queue = peer.queue
            .catch(() => {})
            .then(() => this.command(peer, value))
            .finally(() => {
              peer.pending--;
            });
        });
        void this.refresh()
          .then(() => {
            this.sync(peer, true);
            this.presence();
          })
          .catch(() => ws.close(1011, 'Unavailable'));
      });
    });
  }
  private send(peer: Peer, events: unknown[]) {
    if (++peer.outgoing > 8) {
      peer.socket.close(1013, 'Slow connection');
      peer.outgoing--;
      return;
    }
    peer.output = peer.output
      .catch(() => {})
      .then(async () => {
        for (const event of events) {
          if (peer.socket.readyState !== WebSocket.OPEN) return;
          if (peer.socket.bufferedAmount > 1024 * 1024) {
            peer.socket.close(1013, 'Slow connection');
            return;
          }
          await new Promise<void>((resolve, reject) =>
            peer.socket.send(JSON.stringify(event), (error) =>
              error ? reject(error) : resolve(),
            ),
          );
        }
      })
      .catch(() => peer.socket.terminate())
      .finally(() => {
        peer.outgoing--;
      });
  }
  private sync(peer: Peer, reset: boolean, rows?: CanvasObject[]) {
    if (!this.board) return;
    const objects = this.board.settings.enabled
        ? (rows ?? [...this.objects.values()]).map((o) =>
            publicCanvasObject(o, peer.identity.id),
          )
        : [],
      id = crypto.randomUUID();
    const events: unknown[] = [
      { type: 'sync-start', id, board: this.board, reset, peerId: peer.id },
    ];
    for (let i = 0; i < objects.length; i += 48)
      events.push({
        type: 'sync-chunk',
        id,
        objects: objects.slice(i, i + 48),
      });
    events.push({ type: 'sync-end', id });
    this.send(peer, events);
  }
  notify() {
    if (this.paused || this.scheduled) return;
    this.scheduled = setTimeout(() => {
      this.scheduled = undefined;
      void this.refresh().catch(() => {});
    }, 35);
    this.scheduled.unref();
  }
  private refresh(): Promise<void> {
    if (this.paused) return Promise.resolve();
    if (this.refreshing) {
      this.again = true;
      return this.refreshing;
    }
    this.refreshing = (async () => {
      const [delta, controls] = await Promise.all([
        this.repo.canvas.read(this.board?.revision, this.board?.epoch),
        this.repo.admin.controls(),
      ]);
      const board = {
          ...delta.board,
          settings: {
            ...delta.board.settings,
            frozen:
              delta.board.settings.frozen ||
              controls.config.readOnly ||
              !controls.config.submissions,
          },
        },
        settingsChanged =
          JSON.stringify(this.board?.settings) !==
          JSON.stringify(board.settings),
        reopen = this.board?.settings.enabled !== board.settings.enabled;
      if (delta.reset) this.objects.clear();
      for (const o of delta.objects) {
        if (o.deleted) this.objects.delete(o.id);
        else this.objects.set(o.id, o);
      }
      this.board = board;
      if (delta.reset || delta.objects.length || settingsChanged)
        for (const peer of this.peers)
          this.sync(
            peer,
            delta.reset || reopen,
            delta.reset || reopen ? undefined : delta.objects,
          );
    })().finally(() => {
      this.refreshing = undefined;
      if (this.again) {
        this.again = false;
        this.notify();
      }
    });
    return this.refreshing;
  }
  private async validIdentity(identity: CanvasIdentity) {
    if (identity.expiresAt <= Date.now()) return false;
    if (identity.account)
      return (
        (await this.repo.accounts.session(identity.hash))?.identity.id ===
        identity.id
      );
    const session = await this.repo.session(identity.hash);
    return session?.id === identity.id && !session.mergedIntoId;
  }
  private async command(peer: Peer, value: unknown) {
    const parsed = canvasCommandSchema.safeParse(value),
      requestId = parsed.success
        ? parsed.data.requestId
        : (value as { requestId?: unknown } | null)?.requestId;
    try {
      if (this.paused) throw new DomainError('BACKUP_BUSY', 409);
      if (!parsed.success) throw new DomainError('INVALID_INPUT', 400);
      if (!(await this.validIdentity(peer.identity))) {
        peer.socket.close(1008, 'Session expired');
        return;
      }
      const command = parsed.data,
        now = Date.now(),
        minute = Math.floor(now / 60000),
        day = Math.floor(now / 86400000),
        max = this.board?.settings.operationsPerMinute ?? 45;
      const allowed = await Promise.all([
        this.repo.limit(
          `canvas-minute:${peer.identity.id}:${minute}`,
          command.action === 'remove' ? max * 2 : max,
          (minute + 1) * 60000,
        ),
        this.repo.limit(
          `canvas-ip:${peer.identity.ip}:${minute}`,
          max * 3,
          (minute + 1) * 60000,
        ),
        ...(command.action === 'add'
          ? [
              this.repo.limit(
                `canvas-day:${peer.identity.id}:${day}`,
                600,
                (day + 1) * 86400000,
              ),
              this.repo.limit(
                `canvas-ip-day:${peer.identity.ip}:${day}`,
                1800,
                (day + 1) * 86400000,
              ),
            ]
          : []),
      ]);
      if (allowed.some((v) => !v)) throw new DomainError('RATE_LIMITED', 429);
      const controls = await this.repo.admin.controls();
      if (controls.config.readOnly || !controls.config.submissions)
        throw new DomainError('CANVAS_FROZEN', 403);
      const object = await this.repo.canvas.atomic(async (tx) => {
        if (
          !(await tx.authorizes(
            peer.identity.id,
            peer.identity.hash,
            peer.identity.account,
          ))
        )
          throw new DomainError('SESSION_EXPIRED', 403);
        return applyCanvasCommand(tx, peer.identity.id, command);
      });
      this.send(peer, [
        {
          type: 'ack',
          requestId: command.requestId,
          object: publicCanvasObject(object, peer.identity.id),
        },
      ]);
      this.broadcastDraft({ type: 'draft-clear', peerId: peer.id });
      this.notify();
    } catch (error) {
      this.send(peer, [
        {
          type: 'error',
          requestId: typeof requestId === 'string' ? requestId : undefined,
          code:
            error instanceof DomainError ? error.code : 'CANVAS_UNAVAILABLE',
        },
      ]);
    }
  }
  private draft(peer: Peer, value: object) {
    if (!this.board?.settings.enabled || this.board.settings.frozen) return;
    const raw = value as { object?: unknown };
    const object = canvasObjectSchema.safeParse(raw.object);
    if (!object.success || object.data.body.kind !== 'stroke') return;
    this.broadcastDraft(
      {
        type: 'draft',
        peerId: peer.id,
        object: publicCanvasObject(
          { ...object.data, ownerId: null },
          undefined,
        ),
      },
      peer,
    );
  }
  private broadcastDraft(value: unknown, except?: Peer) {
    const message = JSON.stringify(value);
    for (const peer of this.peers)
      if (
        peer !== except &&
        peer.socket.readyState === WebSocket.OPEN &&
        peer.socket.bufferedAmount < 128 * 1024
      )
        peer.socket.send(message);
  }
  private presence() {
    this.broadcastDraft({
      type: 'presence',
      count: new Set([...this.peers].map((p) => p.identity.id)).size,
    });
  }
  async pause() {
    this.paused = true;
    clearTimeout(this.scheduled);
    this.scheduled = undefined;
    this.tickets.clear();
    await Promise.allSettled([...this.peers].map((p) => p.queue));
    await this.refreshing?.catch(() => {});
    for (const p of this.peers) p.socket.close(1012, 'Storage maintenance');
  }
  resume() {
    this.board = undefined;
    this.objects.clear();
    this.paused = false;
  }
  close() {
    clearTimeout(this.scheduled);
    clearInterval(this.poll);
    clearInterval(this.heartbeat);
    for (const peer of this.peers) peer.socket.terminate();
    this.server.close();
    this.tickets.clear();
  }
}
