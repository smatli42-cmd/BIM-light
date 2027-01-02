// Grafika výkresového listu (návrh výkresových listů 3.7, skupina „Výkresový list“): rámeček, razítko a texty
// listu berou pera z nastavení zobrazení (`display.sheetGraphics`, základy 11, 31, 32) – generátor nezná
// tloušťky ani barvy. Chybějící hodnota = tovární hodnota z tabulky níže; barva z výchozí grafiky (patro 1).
import type { Stroke } from '../drawing/primitives.ts';
import type { DisplaySettings } from '../style/types.ts';
import type { TablePartLook } from '../table-style/types.ts';

/** Nastavení grafiky listu (pera ISO 128 a výšky písma v mm na papíře). */
export interface SheetGraphics {
  /** Rámeček listu. */
  readonly framePen: number;
  /** Obrys razítka. */
  readonly blockPen: number;
  /** Dělicí čáry razítka. */
  readonly gridPen: number;
  /** Ořez listu (tenká čára na okraji papíru). */
  readonly trimPen: number;
  /** Výška písma popisů polí, hodnot, hlavních hodnot (název a číslo výkresu) a titulku kresby. */
  readonly labelHeight: number;
  readonly valueHeight: number;
  readonly bigHeight: number;
  readonly titleHeight: number;
  /** Výchozí vzor titulku kresby (text s poli, sheet/title.ts); patří šabloně. */
  readonly titleTemplate: string;
}

export const SHEET_GRAPHICS_DEFAULT: SheetGraphics = {
  framePen: 5,
  blockPen: 5,
  gridPen: 2,
  trimPen: 1,
  labelHeight: 1.8,
  valueHeight: 2.5,
  bigHeight: 3.5,
  titleHeight: 3.5,
  titleTemplate: '{Číslo kresby}  {Název pohledu}  {Měřítko}',
};

export interface SheetLook {
  readonly frame: Stroke;
  readonly block: Stroke;
  readonly grid: Stroke;
  readonly trim: Stroke;
  readonly color: string;
  /** Písmo výkazu se stylem; chybí = písmo výkresu. */
  readonly font?: string;
  readonly italic?: boolean;
  /** Název výkazu podle stylu tabulky; chybí = titulek výkresu. */
  readonly title?: TablePartLook;
  readonly g: SheetGraphics;
}

/** Funkce grafiky listu: pera z nastavení zobrazení, barva a typ čáry z výchozí grafiky. */
export function sheetLook(display: DisplaySettings): SheetLook {
  const g = { ...SHEET_GRAPHICS_DEFAULT, ...display.sheetGraphics };
  const color = display.baseGraphics.lineColor;
  const lineType = display.baseGraphics.lineType;
  const s = (pen: number): Stroke => ({ pen, color, lineType });
  return { frame: s(g.framePen), block: s(g.blockPen), grid: s(g.gridPen), trim: s(g.trimPen), color, g };
}
