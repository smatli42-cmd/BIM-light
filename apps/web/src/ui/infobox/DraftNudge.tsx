// Posun vybrané 2D kresby na papíře o zadaný rozměr (V3b): pole „o kolik“ (mm papíru, pamatuje se) a tlačítka
// ↑ ↓ ← →. Jen kresba razítka nebo výkresového listu – souřadnice bodů uživatel znát nemusí.
import type { DraftItem } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { refuseNumber } from '../kit/typed-number.ts';
import { NumberInput } from '../NumberInput.tsx';
import { nudgeDrafts, nudgeStep, setNudgeStep, type NudgeDir } from '../sheet/nudge.ts';

const BUTTONS: readonly [NudgeDir, string, string][] = [
  ['left', '←', 'Posunout doleva'],
  ['up', '↑', 'Posunout nahoru'],
  ['down', '↓', 'Posunout dolů'],
  ['right', '→', 'Posunout doprava'],
];

export function DraftNudge({ s, items }: { s: Session; items: readonly DraftItem[] }) {
  const [by, setBy] = useState(nudgeStep());
  if (!items.length || !items.every((d) => d.owner.kind === 'titleBlock' || d.owner.kind === 'sheet'))
    return null;
  const ids = items.map((d) => d.id);
  return (
    <div data-testid="draft-nudge">
      <label class="pi-row">
        <span class="pi-label">Posun o (mm)</span>
        <NumberInput
          value={by}
          testid="draft-nudge-by"
          onSet={(v) => {
            if (v <= 0) return refuseNumber('Posun musí být větší než 0.');
            setNudgeStep(v);
            setBy(nudgeStep());
          }}
        />
      </label>
      <div class="pi-row">
        <span class="pi-label">Posunout</span>
        <span style={{ display: 'flex', gap: '4px' }}>
          {BUTTONS.map(([dir, icon, title]) => (
            <button
              key={dir}
              type="button"
              title={`${title} o ${by} mm (šipky na klávesnici: 0,5 mm, se Shiftem o ${by} mm)`}
              data-testid={`draft-nudge-${dir}`}
              onClick={() => nudgeDrafts(s, ids, dir, by)}
            >
              {icon}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
