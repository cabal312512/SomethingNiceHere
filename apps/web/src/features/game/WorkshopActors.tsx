import type { RefObject } from 'react';
import {
  companionCatalog,
  type CompanionKind,
} from '@snh/contracts/companions';
import {
  CompanionArt,
  type CompanionExpression,
} from '../companions/CompanionArt';
import type { Game } from './core/game';
import '../companions/companion-chat.css';
import './workshop-actors.css';

export type WorkshopActorView = {
  id: number;
  companionId: string;
  kind: CompanionKind;
  expression: CompanionExpression;
  w: number;
  h: number;
  tone: number;
  bubble?: string;
};
export function WorkshopActors({
  actors,
  engine,
  arriving,
}: {
  actors: WorkshopActorView[];
  engine: RefObject<Game | null>;
  arriving?: ReadonlySet<CompanionKind>;
}) {
  return (
    <>
      <div className="workshop-actors">
        {actors.map((actor) => (
          <div
            key={actor.id}
            className="workshop-actor"
            data-actor-id={actor.id}
            data-actor-kind={actor.kind}
            data-companion-id={actor.companionId}
            style={{
              width: actor.w,
              height: actor.h,
              visibility: arriving?.has(actor.kind) ? 'hidden' : undefined,
            }}
            ref={(node) => engine.current?.bindActor(actor.id, node)}
            tabIndex={0}
            role="img"
            aria-label={companionCatalog[actor.kind].name}
            onKeyDown={(e) => {
              if (
                ['Enter', ' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                engine.current?.nudgeActor(actor.id, e.key);
              }
            }}
          >
            <CompanionArt
              kind={actor.kind}
              expression={actor.expression}
              tone={actor.tone}
            />
          </div>
        ))}
      </div>
      <div className="workshop-dialogues">
        {actors
          .filter((actor) => actor.bubble)
          .map((actor) => (
            <span
              key={`${actor.id}-${actor.bubble}`}
              className="workshop-chat companion-chat"
              data-kind={actor.kind}
              data-speaker={actor.id}
              ref={(node) => engine.current?.bindActorBubble(actor.id, node)}
            >
              {actor.bubble}
            </span>
          ))}
      </div>
    </>
  );
}
