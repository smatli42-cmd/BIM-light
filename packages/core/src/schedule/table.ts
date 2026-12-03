// Tabulka výkazu z mezipaměti (revize 65-1). Výkaz se počítá jen z modelu (základ 8) a jeho definice je
// také v modelu, takže stejný model a stejný výkaz dají vždy stejnou tabulku. Otevřené okno výkazu ji tak
// počítá jen po změně modelu nebo nastavení výkazu (příkaz = nový model), ne při každém překreslení.
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { computeSchedule, type ScheduleTable } from './compute.ts';

const tables = modelMemo(
  (scheduleId: Id) => scheduleId,
  (model, scheduleId: Id): ScheduleTable | null => {
    const def = model.schedules[scheduleId];
    if (!def) return null;
    countWork('schedule');
    return computeSchedule(model, def);
  },
);

/** Tabulka výkazu `scheduleId` (null = výkaz v modelu není); výsledek je sdílený, neměnit. */
export const scheduleTable = (model: Model, scheduleId: Id): ScheduleTable | null =>
  tables(model, scheduleId);
