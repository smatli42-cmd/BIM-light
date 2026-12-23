// Vybraný díl skladby schodiště: řádek s podrobnostmi, který vybere klik v seznamu i na díl v náhledu.
import type { StairType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { tokens } from '../shell/keys.ts';
import { partRows, type PartRow } from './part-rows.ts';
import { rowView } from './stair-fields.ts';

/** Otevřená sekce a pohled okna. */
export const STAIR_MEMORY = panelStore('editor-typu-schodiste', { open: ['parts'], tab: 're' });

interface Picked {
  readonly typeId: string;
  /** null = žádný řádek není rozbalený. */
  readonly part: string | null;
}
const picked = new WeakMap<Session, Picked>();

export function pickPart(s: Session, typeId: string, part: string | null): void {
  picked.set(s, { typeId, part });
  s.changed();
}

/** Výběr řádku v seznamu: náhled přejde na pohled, kde je díl vidět; druhý klik řádek zabalí. */
export function toggleRow(s: Session, t: StairType, row: PartRow): void {
  const on = pickedRow(s, t)?.id === row.id;
  if (!on) STAIR_MEMORY.setTab(rowView(row));
  pickPart(s, t.id, on ? null : row.id);
}

/** Vybraný řádek; po otevření typu první díl. */
export function pickedRow(s: Session, t: StairType, rows: readonly PartRow[] = partRows(t)): PartRow | null {
  const p = picked.get(s);
  if (p?.typeId !== t.id) return rows[0] ?? null;
  return p.part === null ? null : (rows.find((r) => r.id === p.part) ?? rows[0] ?? null);
}

/** Míry dílu v náhledu, které nemají vlastní řádek: přesah patří stupnici, výška schodnici… */
const OWNER: Readonly<Record<string, PartRow['kind']>> = {
  nose: 'tread',
  under: 'body',
  sh: 'stringer',
  ext: 'member',
};

/** Klik na díl nebo jeho kótu v náhledu vybere řádek. */
export function pickByKeys(s: Session, t: StairType | undefined, d: string): void {
  if (!t) return;
  const rows = partRows(t);
  for (const key of tokens(d).reverse()) {
    const row = rows.find((r) => r.k === key) ?? rows.find((r) => r.kind === OWNER[key]);
    if (row) return pickPart(s, t.id, row.id);
  }
}
