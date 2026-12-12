// Na kterých výkresech je uložený pohled umístěný (návrh ovládání pohledů, bod 3): smazání takového pohledu se
// zeptá, protože na výkresu po něm zůstane prázdné místo „chybí pohled“ (Revit se ptá stejně). Dotaz view.list.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sheetName } from '../sheet/fields.ts';
import { sheetNumber } from '../sheet/folders.ts';

/** Výkresy s kresbou pohledu `viewId` jako „D.1.1.01 · Půdorys 1.NP“ (bez čísla jen název). */
export function viewSheets(m: Model, viewId: Id): string[] {
  return Object.values(m.sheets)
    .filter((sh) => sh.drawings.some((d) => d.source.kind === 'view' && d.source.id === viewId))
    .map((sh) => {
      const n = sheetNumber(m, sh);
      return n ? `${n} · ${sheetName(m, sh)}` : sheetName(m, sh);
    });
}
