import { math } from './config.js';
const { clamp, dist } = math;
export function bindGameInput(game) {
  const c = game.canvas;
  const updatePress = () => {
    if (game.tool === 'press' && !game.paused) {
      game.movePress(1 / 120);
      game.enforcePress(0);
    }
  };
  const point = (e) => {
    const r = c.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * game.W, 5, game.W - 5),
      y: clamp(
        ((e.clientY - r.top) / r.height) * game.H,
        game.world.ceiling,
        game.H - game.world.floorInset - 2,
      ),
    };
  };
  game.listen(c, 'contextmenu', (e) => e.preventDefault());
  game.listen(
    c,
    'pointerdown',
    (e) => {
      if (e.button > 0 || game.paused) return;
      game.waitingForInput = false;
      e.preventDefault();
      game.audio.init();
      c.setPointerCapture?.(e.pointerId);
      const p = point(e),
        state = {
          id: e.pointerId,
          x: p.x,
          y: p.y,
          start: { ...p },
          points: [{ ...p }],
          born: game.time,
          startedAt: performance.now(),
          tool: game.tool,
        };
      game.pointers.set(e.pointerId, state);
      if (game.primary === null) game.primary = e.pointerId;
      if (game.tool === 'hand') {
        const ent = game.pick(p);
        if (ent) {
          if (ent.detail === 'carnival') game.releaseKit(ent.structure);
          game.wakeStructure(ent);
          let body;
          if (ent.kind === 'soft') {
            body = ent.soft.nodes.reduce((a, b) =>
              dist(a, p) < dist(b, p) ? a : b,
            );
          } else body = ent.body;
          const ca = Math.cos(-body.angle),
            sa = Math.sin(-body.angle),
            dx = p.x - body.x,
            dy = p.y - body.y;
          const local = { x: dx * ca - dy * sa, y: dx * sa + dy * ca };
          game.grips.set(e.pointerId, {
            entity: ent,
            body,
            local,
            weights: ent.kind === 'soft' ? ent.soft.gripAt(p) : null,
            target: { ...p },
            lastTarget: { ...p },
            velocity: { x: 0, y: 0 },
            origin: { ...p },
            born: game.time,
          });
          state.entity = ent;
          body.wake();
          ent.flash = 0.4;
          game.audio.play(ent.material, 0.3);
          // 桌面端用 Shift 固定软糖另一端，模拟第二根手指。
          if (e.shiftKey && ent.kind === 'soft') {
            const ns = ent.soft.nodes,
              idx = ns.indexOf(body),
              other = ns[(idx + Math.floor(ns.length / 2)) % ns.length],
              origin = { x: other.x, y: other.y };
            game.grips.set('anchor-' + e.pointerId, {
              entity: ent,
              body: other,
              local: { x: 0, y: 0 },
              weights: [{ body: other, w: 1 }],
              target: { ...origin },
              lastTarget: { ...origin },
              velocity: { x: 0, y: 0 },
              origin: { ...origin },
              born: game.time,
            });
          }
        } else {
          state.emptyTap = ['space', 'clay'].includes(game.preset);
          game.fx.ring(p.x, p.y, '#91DACA', 25);
        }
      } else if (game.tool === 'hammer') game.hammer(p);
      else if (game.tool === 'bomb') game.dropBomb(p);
      else if (game.tool === 'megabomb' && game.time - game.lastBomb > 0.3) {
        game.lastBomb = game.time;
        game.explode(p.x, p.y, 1.8);
      } else if (game.tool === 'crusher') game.hammer(p, 2.5);
      else if (game.tool === 'spawn') game.queueSpawn({ count: 1 }, p);
      updatePress();
    },
    { passive: false },
  );
  game.listen(
    c,
    'pointermove',
    (e) => {
      const s = game.pointers.get(e.pointerId);
      if (!s) return;
      e.preventDefault();
      const p = point(e);
      s.x = p.x;
      s.y = p.y;
      if (s.points.length < 80 && dist(p, s.points.at(-1)) > 3)
        s.points.push({ ...p });
      const g = game.grips.get(e.pointerId);
      if (g) {
        g.target = { ...p };
        if (g.entity.kind === 'rigid') {
          game.pinRigid(g);
        }
      }
      updatePress();
    },
    { passive: false },
  );
  const end = (e, cancel) => {
    const s = game.pointers.get(e.pointerId);
    if (!s) return;
    if (s.entity?.actor && !cancel)
      s.entity.actor.userThrowUntil = game.time + 2.5;
    if (!cancel && !game.paused) {
      if (s.tool === 'knife') game.slice(s.start, { x: s.x, y: s.y });
      else if (s.tool === 'vortex') game.releaseVortex({ x: s.x, y: s.y });
      else if (
        s.tool === 'hand' &&
        s.emptyTap &&
        performance.now() - s.startedAt < 350 &&
        dist(s.start, point(e)) < 9
      )
        game.sceneTap(s.start);
    }
    game.grips.delete(e.pointerId);
    game.grips.delete('anchor-' + e.pointerId);
    game.pointers.delete(e.pointerId);
    if (game.primary === e.pointerId)
      game.primary = game.pointers.keys().next().value ?? null;
    if (c.hasPointerCapture?.(e.pointerId))
      c.releasePointerCapture(e.pointerId);
    updatePress();
  };
  game.listen(c, 'pointerup', (e) => end(e, false));
  game.listen(c, 'pointercancel', (e) => end(e, true));
  game.listen(c, 'lostpointercapture', (e) => end(e, true));
  game.listen(window, 'blur', () => game.cancelPointers());
  game.listen(c, 'keydown', (e) => {
    if (e.target.matches('input,textarea,select') || game.paused) return;
    if (game.preset === 'entry') {
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        game.loadPreset('entry');
      } else if (['ArrowUp', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        const actor = game.actorWorld?.actors[0];
        if (actor) game.nudgeActor(actor.id, e.key);
      }
      return;
    }
    const keys = {
      q: 'hand',
      w: 'knife',
      e: 'hammer',
      r: 'bomb',
      t: 'laser',
      y: 'vortex',
    };
    if (keys[e.key.toLowerCase()]) game.setTool(keys[e.key.toLowerCase()]);
  });
}
