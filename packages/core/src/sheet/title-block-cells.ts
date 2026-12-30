// Vestavěná razítka jako tabulka buněk (návrh výkresových listů 3.6): „Razítko CZ“ (obvyklá česká rozpiska,
// V2) a „Razítko CZ – studie“ (úzký pruh, V3). Rozvržení jsou data; stejná tabulka se při *Duplikovat* převede
// na 2D kresbu vlastního razítka (čáry + texty s poli, title-block-copy.ts).
import type { MmRect } from './types.ts';

export const TITLE_BLOCK_CZ = 'cz';
export const TITLE_BLOCK_STUDY = 'cz-studie';

/** Buňka: řádek shora (a kolik řádků zabírá), x a šířka v mm, popis a klíč pole (prázdný = jen místo). */
export interface Cell {
  readonly row: number;
  readonly rows?: number;
  readonly x: number;
  readonly w: number;
  readonly label: string;
  readonly field: string;
  /** Hlavní hodnota (název a číslo výkresu) větším písmem. */
  readonly big?: boolean;
}

export interface CellBlock {
  readonly key: string;
  readonly name: string;
  /** Výšky řádků shora (mm). */
  readonly rows: readonly number[];
  readonly width: number;
  readonly cells: readonly Cell[];
  /** Obdélník loga kanceláře (mm od levého dolního rohu razítka). */
  readonly logo?: MmRect;
}

const CZ: CellBlock = {
  key: TITLE_BLOCK_CZ,
  name: 'Razítko CZ',
  rows: [14, 9, 9, 9, 13, 7],
  width: 180,
  cells: [
    { row: 0, x: 0, w: 90, label: 'Zpracovatel', field: 'officeName' },
    { row: 0, x: 90, w: 45, label: 'Hlavní projektant', field: 'chiefDesigner' },
    { row: 0, x: 135, w: 45, label: 'Podpis, autorizační razítko', field: '' },
    { row: 1, x: 0, w: 45, label: 'Vypracoval', field: 'drawnBy' },
    { row: 1, x: 45, w: 45, label: 'Kontroloval', field: 'checkedBy' },
    { row: 1, x: 90, w: 45, label: 'Číslo autorizace ČKA', field: 'authorizationNumber' },
    { row: 1, x: 135, w: 45, label: 'Číslo zakázky', field: 'jobNumber' },
    { row: 2, x: 0, w: 90, label: 'Investor', field: 'clientName' },
    { row: 2, x: 90, w: 90, label: 'Místo stavby', field: 'site' },
    { row: 3, x: 0, w: 90, label: 'Stavba', field: 'buildingTitle' },
    { row: 3, x: 90, w: 30, label: 'Stupeň', field: 'stage' },
    { row: 3, x: 120, w: 30, label: 'Datum', field: 'issueDate' },
    { row: 3, x: 150, w: 30, label: 'Změna', field: 'revision' },
    { row: 4, x: 0, w: 90, label: 'Název výkresu', field: 'sheetName', big: true },
    { row: 4, x: 90, w: 45, label: 'Číslo výkresu', field: 'sheetNumber', big: true },
    { row: 4, x: 135, w: 22.5, label: 'Měřítko', field: 'sheetScale' },
    { row: 4, x: 157.5, w: 22.5, label: 'Formát', field: 'sheetFormat' },
    { row: 5, x: 0, w: 90, label: 'Část', field: 'part' },
    { row: 5, x: 90, w: 45, label: 'Výkres', field: 'sheetOf' },
    { row: 5, x: 135, w: 45, label: 'Status', field: 'status' },
  ],
  // Logo vpravo v buňce Zpracovatel (název kanceláře se pak zúží, title-block.ts).
  logo: { x: 62, y: 48.5, w: 26, h: 11 },
};

/** Studie: úzký pruh (dva řádky po 10 mm) – logo, kancelář, stavba, stupeň, datum, název, měřítko, číslo. */
const STUDY: CellBlock = {
  key: TITLE_BLOCK_STUDY,
  name: 'Razítko CZ – studie',
  rows: [10, 10],
  width: 180,
  cells: [
    { row: 0, rows: 2, x: 0, w: 30, label: '', field: '' },
    { row: 0, x: 30, w: 50, label: 'Zpracovatel', field: 'officeName' },
    { row: 0, x: 80, w: 55, label: 'Stavba', field: 'buildingTitle' },
    { row: 0, x: 135, w: 20, label: 'Stupeň', field: 'stage' },
    { row: 0, x: 155, w: 25, label: 'Datum', field: 'issueDate' },
    { row: 1, x: 30, w: 80, label: 'Název výkresu', field: 'sheetName', big: true },
    { row: 1, x: 110, w: 25, label: 'Měřítko', field: 'sheetScale' },
    { row: 1, x: 135, w: 45, label: 'Číslo výkresu', field: 'sheetNumber', big: true },
  ],
  logo: { x: 1.5, y: 1.5, w: 27, h: 17 },
};

export const CELL_BLOCKS: readonly CellBlock[] = [CZ, STUDY];

export const cellBlock = (key: string): CellBlock | undefined => CELL_BLOCKS.find((b) => b.key === key);

export const blockHeight = (b: CellBlock): number => b.rows.reduce((a, r) => a + r, 0);

/** Horní okraj řádku (mm od horního okraje razítka). */
export const rowTop = (b: CellBlock, row: number): number => b.rows.slice(0, row).reduce((a, r) => a + r, 0);

/** Výška buňky (i přes víc řádků). */
export const cellHeight = (b: CellBlock, c: Cell): number =>
  b.rows.slice(c.row, c.row + (c.rows ?? 1)).reduce((a, r) => a + r, 0);

/** Datum ISO (2026-12-11) do razítka česky (11. 12. 2026); jiný text beze změny. */
export function czDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : v;
}

/** Šířka textu hodnoty v buňce: vlevo 1,5 mm, vpravo rezerva; logo v buňce šířku zkrátí. */
export function cellValueWidth(b: CellBlock, c: Cell, pad: number, withLogo: boolean): number {
  const top = blockHeight(b) - rowTop(b, c.row);
  const l = b.logo;
  const logoIn =
    withLogo && l && l.x > c.x && l.x < c.x + c.w && l.y + l.h > top - cellHeight(b, c) && l.y < top;
  return (logoIn && l ? l.x - c.x : c.w) - 1.5 - pad;
}
