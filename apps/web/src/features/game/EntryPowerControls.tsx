import type { Locale } from '@snh/contracts';
import { gameCopy } from './copy';
import { WorkshopIcon } from './WorkshopIcon';
export type EntryPower = 'megabomb' | 'storm';
export type EntryPowerState = Record<EntryPower, boolean>;

/** The two one-shot showcases remain separate from the selected pointer tool. */
export function EntryPowerControls({
  locale,
  active,
  ready,
  onTrigger,
}: {
  locale: Locale;
  active: EntryPowerState;
  ready: boolean;
  onTrigger: (tool: EntryPower) => void;
}) {
  const t = gameCopy[locale];
  return (
    <div className="game-entry-powers" role="group" aria-label={t.tools}>
      <span className="game-entry-power-orbit" aria-hidden="true">
        <i />
        <i />
        <b />
      </span>
      {(['megabomb', 'storm'] as const).map((id) => (
        <button
          key={id}
          className={`game-entry-power game-entry-power-${id}`}
          aria-label={t.toolNames[id]}
          title={t.toolNames[id]}
          aria-pressed={active[id]}
          aria-busy={active[id]}
          disabled={!ready || active[id]}
          onClick={() => onTrigger(id)}
        >
          <WorkshopIcon name={id} size={25} />
        </button>
      ))}
      <span className="game-entry-power-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}
