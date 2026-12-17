// Krátký popis formátu listu pro souhrn skupiny info boxu (revize rozhraní R5): „A3 na šířku“.
import { formatDef, type SheetFormat } from '@bim-light/core';

export function formatLabel(f: SheetFormat): string {
  const def = formatDef(f.key);
  return `${def?.label ?? 'vlastní'} ${f.landscape || def?.landscapeOnly ? 'na šířku' : 'na výšku'}`;
}
