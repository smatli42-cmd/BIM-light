// Na kterých výkresech pohled leží (navrh-obsah 2.8, Revit 2023 „Sheet“ v prohlížeči projektu): jeden průchod výkresy
// pro celý seznam Obsah › Pohledy i dotaz sheet.list › views. Pohled smí být na víc výkresech.
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { sheetName } from './fields.ts';
import { sheetNumber } from './folders.ts';
import type { SheetSource } from './types.ts';

/** Výkres s kresbou pohledu; `label` = číslo, u nečíslovaného (titulní list) název. */
export interface PlacedOn {
  readonly id: Id;
  readonly label: string;
  readonly name: string;
  readonly folderId: Id | null;
}

export const placedKey = (s: Pick<SheetSource, 'kind' | 'id'>): string => `${s.kind}:${s.id}`;

/** Pohled (`placedKey`) → výkresy podle čísla. Pohled, který v mapě není, na žádném výkresu neleží. */
export const sheetsBySource = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<string, readonly PlacedOn[]> => {
    const all = Object.values(m.sheets)
      .map((sh) => ({ sh, name: sheetName(m, sh), number: sheetNumber(m, sh) }))
      .map(({ sh, name, number }) => ({
        sh,
        on: { id: sh.id, label: number || name, name, folderId: sh.folderId },
      }))
      .sort((a, b) => a.on.label.localeCompare(b.on.label, 'cs', { numeric: true }));
    const out = new Map<string, PlacedOn[]>();
    for (const { sh, on } of all)
      for (const key of new Set(sh.drawings.map((d) => placedKey(d.source))))
        out.set(key, [...(out.get(key) ?? []), on]);
    return out;
  },
);
