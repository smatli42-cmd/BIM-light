// Výkresy se situací po změně výřezu pohledu (navrh-situace 6.7): místo pohledu a legendy na listu, formát a popis.
import type { Model } from '../../model/types.ts';
import { sheetNumber } from '../../sheet/folders.ts';
import { frameRect, sheetFrame } from '../../sheet/formats.ts';
import { boxCenter } from '../../sheet/layout.ts';
import { legendOf } from '../../sheet/site-sheet.ts';
import { sourceBox } from '../../sheet/source.ts';
import { sheetBlockRect, TITLE_BLOCK_SIZE } from '../../sheet/title-block.ts';
import type { Sheet, SheetDrawing } from '../../sheet/types.ts';
import { planOf } from '../../site-plan/backdrops.ts';
import { siteSheetOf, type SiteSheet } from '../../site-plan/sheets.ts';
import type { View } from '../../view/types.ts';
import { putSheet } from '../sheet/common.ts';

/** Pohled přes celé pole listu; levý dolní roh legendy stojí na razítku, takže roste nahoru. */
export function laidOut(m: Model, sheet: Sheet, view: View): Sheet {
  const field = frameRect(sheet.format, sheetFrame(sheet));
  const block = sheetBlockRect(m, sheet, field);
  const legend = legendOf(m, sheet, view.id);
  const drawings = sheet.drawings.map((d): SheetDrawing => {
    if (d.source.kind === 'view' && d.source.id === view.id)
      return {
        ...d,
        anchor: boxCenter(sourceBox(m, d.source)),
        at: { x: field.x + field.w / 2, y: field.y + field.h / 2 },
      };
    if (d.id !== legend?.id) return d;
    const at = { x: block.x + block.w - TITLE_BLOCK_SIZE.w, y: block.y + block.h };
    return { ...d, anchor: { x: 0, y: 0 }, at };
  });
  return { ...sheet, drawings };
}

/** Výkres předvolby `old` po přepnutí pohledu na `next`: nový list, název a číslo, dokud je uživatel nezměnil. */
function relabelled(m: Model, sheet: Sheet, old: SiteSheet, next: SiteSheet): Sheet {
  const { number, name, ...rest } = sheet;
  const free = !Object.values(m.sheets).some((s) => s.id !== sheet.id && sheetNumber(m, s) === next.mark);
  const mark = number === old.mark ? (free ? next.mark : undefined) : number;
  return {
    ...rest,
    ...(name === undefined || name === old.title ? { name: next.title } : { name }),
    ...(mark !== undefined && { number: mark }),
    format: sheet.format.key === old.format.key ? next.format : sheet.format,
  };
}

/**
 * Výkresy s pohledem po novém výřezu: výkres založený z předvolby se složí znovu, na ostatních zůstane střed kresby
 * na svém místě papíru.
 */
export function refitSheets(m: Model, before: View): Model {
  const view = m.views[before.id] as View;
  const [old, key] = [planOf(before).preset, planOf(view).preset];
  return Object.values(m.sheets).reduce((acc, sheet) => {
    const own = sheet.drawings.find((d) => d.source.kind === 'view' && d.source.id === view.id);
    if (!own) return acc;
    if (old && key && legendOf(acc, sheet, view.id))
      return putSheet(acc, laidOut(acc, relabelled(acc, sheet, siteSheetOf(old), siteSheetOf(key)), view));
    const anchor = boxCenter(sourceBox(acc, own.source));
    const drawings = sheet.drawings.map((d) => (d === own ? { ...d, anchor } : d));
    return own.crop ? acc : putSheet(acc, { ...sheet, drawings });
  }, m);
}
