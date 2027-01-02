// Řádky vybraného výkazu na výkrese: jak se láme – tabulka po výšce do sloupců vedle sebe, karty po počtu v řadě
// (sheet.scheduleLayout). Výkaz na víc listech se láme podle místa na listu sám; když naroste, tlačítko doplní další listy.
import { CARDS_PER_ROW, missingPages, placedParts, type Sheet, type SheetDrawing } from '@bim-light/core';
import { openSchedule } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { EditFilter, filterSummary } from '../infopanel/ScheduleInfo.tsx';
import { Button } from '../kit/Button.tsx';
import { NumberInput } from '../NumberInput.tsx';

export function ScheduleRows({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const def = s.model.schedules[d.source.id];
  if (!def) return null;
  const l = d.source.layout;
  const split = placedParts(s.model, l).length > 1;
  const missing = missingPages(s.model, def.id, l);
  const set = (patch: Record<string, unknown>) =>
    s.run('sheet.scheduleLayout', { sheetId: sh.id, drawingId: d.id, ...patch });
  const cards = def.form === 'cards';
  return (
    <>
      {split ? (
        <p class="muted" data-testid="sheet-schedule-split">
          Výkaz je na víc listech, část {(l?.page ?? 0) + 1}.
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
      {missing > 0 && (
        <Button
          testid="sheet-schedule-continue"
          onClick={() => s.run('sheet.continueSchedule', { sheetId: sh.id, drawingId: d.id })}
        >
          Doplnit další listy ({missing})
        </Button>
      )}
      <p class="muted" data-testid="sheet-schedule-filter">
        Filtr: {filterSummary(s, def)}
      </p>
      <EditFilter s={s} d={def} />
      <Button testid="sheet-schedule-open" onClick={() => openSchedule(s, def.id)}>
        Nastavení výkazu…
      </Button>
    </>
  );
}
