// Hláška po exportu IFC (revize 48-1): kolik prvků se zapsalo a které se vynechaly a proč. Výsledek exportu
// jsou data z balíku IFC, tady se z nich jen skládá český text.
import { kindName } from '@bim-light/core';
import type { IfcExportResult } from '@bim-light/ifc';
import { countLabel } from './skipped-notice.ts';

/** Kolik vynechaných prvků hláška vyjmenuje; zbytek shrne počtem. */
export const LISTED_SKIPPED = 3;

const skippedLabel = (n: number): string =>
  `${n} ${n === 1 ? 'vynechán' : n >= 2 && n <= 4 ? 'vynechány' : 'vynecháno'}`;

/** „Exportováno 126 prvků: dum.ifc“ nebo „Exportováno 126 prvků, 2 vynechány: Stěna – …; Deska – … (dum.ifc)“. */
export function ifcExportMessage(
  r: Pick<IfcExportResult, 'written' | 'skipped'> & Partial<Pick<IfcExportResult, 'omitted'>>,
  file: string,
): string {
  // Doplňky a štafáž do IFC nepatří (funkce typu) – hláška je jen spočítá, není to chyba.
  const props = r.omitted?.length ? ` (bez doplňků a štafáže: ${r.omitted.length})` : '';
  const done = `Exportováno ${countLabel(r.written)}${props}`;
  if (!r.skipped.length) return `${done}: ${file}`;
  const listed = r.skipped.slice(0, LISTED_SKIPPED).map((s) => `${kindName(s.kind)[0]} – ${s.reason}`);
  const more = r.skipped.length - listed.length;
  const tail = more > 0 ? `; a další ${more}` : '';
  return `${done}, ${skippedLabel(r.skipped.length)}: ${listed.join('; ')}${tail} (${file})`;
}
