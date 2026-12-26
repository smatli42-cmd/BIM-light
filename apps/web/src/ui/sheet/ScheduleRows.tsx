// Řádky vybraného výkazu na výkrese: jak se láme – tabulka po výšce do sloupců vedle sebe, karty po počtu v řadě
// (sheet.scheduleLayout). Výkaz rozdělený na víc listů se láme podle listu, mění se novým umístěním.
import { CARDS_PER_ROW, type Sheet, type SheetDrawing } from '@bim-light/core';
import { openSchedule } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { NumberInput } from '../NumberInput.tsx';

export function ScheduleRows({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const def = s.model.schedules[d.source.id];
  if (!def) return null;
  const l = d.source.layout;
  const split = !!l?.from || (l?.to ?? null) !== null;
  const set = (patch: Record<string, unknown>) =>
    s.run('sheet.scheduleLayout', { sheetId: sh.id, drawingId: d.id, ...patch });
  const cards = def.form === 'cards';
  return (
    <>
      {split ? (
        <p class="muted" data-testid="sheet-schedule-split">
          Výkaz pokračuje na dalších listech.
        </p>
      ) : cards ? (
        <label class="pi-row">
          <span class="pi-label">Karet v řadě</span>
          <NumberInput
            testid="sheet-schedule-per-row"
            value={l?.perRow ?? CARDS_PER_ROW}
            onSet={(perRow) => set({ perRow })}
          />
        </label>
      ) : (
        <label class="pi-row" title="Delší tabulka pokračuje dalším sloupcem vedle; 0 = neláme se">
          <span class="pi-label">Lámat po (mm)</span>
          <NumberInput
            testid="sheet-schedule-height"
            value={l?.columnHeight ?? 0}
            onSet={(v) => set({ columnHeight: v || null })}
          />
        </label>
      )}
      <Button testid="sheet-schedule-open" onClick={() => openSchedule(s, def.id)}>
        Nastavení výkazu…
      </Button>
    </>
  );
}
