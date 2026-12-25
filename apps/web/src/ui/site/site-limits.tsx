// Info box situace: souhrn ochran a omezení v místě a otevření jejich okna (navrh-situace 6.8).
import { limitLines, movedNote } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { openLimits } from './open-limits.ts';

/** „5 platí, 1 nezjištěno“ */
function summary(s: Session): string {
  if (!s.model.site?.limits) return 'zatím nezjištěno';
  if (movedNote(s.model)) return 'zjištěno pro jiné místo';
  const n = (state: string) => limitLines(s.model).filter((l) => l.state === state).length;
  return `${n('yes')} platí, ${n('unknown')} nezjištěno`;
}

export function Limits({ s }: { s: Session }) {
  return (
    <Group s={s} k="sit-ochrany" icon="info" title="Ochrany a omezení" sum={summary(s)}>
      <Button small testid="limits-open" onClick={() => openLimits(s)}>
        {s.model.site?.limits ? 'Otevřít seznam' : 'Zjistit, co v místě platí'}
      </Button>
    </Group>
  );
}
