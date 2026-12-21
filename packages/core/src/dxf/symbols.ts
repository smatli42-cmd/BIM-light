// Kandidát DXF → kresba značky podle voleb dialogu (návrh Značky 2D 9.1 a 9.3): jednotky, druh, bod vložení,
// velikost, čáry a barvy. Náhled v dialogu i příkaz dxf.import volají totéž, takže se neliší.
import type { SymbolDirection } from '../block/types.ts';
import type { BlockUnits } from '../block/types.ts';
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LineType } from '../style/types.ts';
import { compose, mapAffine, scale, translate } from './affine.ts';
import { plain } from './aci.ts';
import { shapesBox, type Box } from './drawing.ts';
import { finishShape } from './finish.ts';
import { WHOLE_DRAWING, type DxfDrawing, type DxfItem, type DxfSource } from './types.ts';

export const DXF_UNITS = ['mm', 'cm', 'dm', 'm', 'in', 'ft'] as const;
export type DxfUnit = (typeof DXF_UNITS)[number];
export const UNIT_MM: Readonly<Record<DxfUnit, number>> = {
  mm: 1,
  cm: 10,
  dm: 100,
  m: 1000,
  in: 25.4,
  ft: 304.8,
};

export const DXF_BASES = ['origin', 'bottomCenter', 'center', 'bottomLeft'] as const;
export type DxfBase = (typeof DXF_BASES)[number];

/** Řádek tabulky čar: co platí pro hladinu a barvu zdroje (chybí = všechny). */
export interface DxfLineRule {
  readonly from: { readonly layer?: string; readonly color?: string };
  readonly pen?: number;
  readonly color?: string;
  readonly lineType?: LineType;
  /** true = tyto čáry nenačítat. */
  readonly skip?: boolean;
}

export interface DxfOptions {
  readonly units?: DxfUnit;
  readonly kind?: BlockUnits;
  /** Bod vložení; chybí = počátek bloku, u výkresu daleko od počátku paty / střed. */
  readonly base?: DxfBase;
  readonly factor?: number;
  readonly width?: number;
  readonly height?: number;
  /** source = barva podle zdroje (výchozí), black = vše černě (výplně zůstanou). */
  readonly colors?: 'source' | 'black';
  /** Jedno pero pro všechno. */
  readonly pen?: number;
  readonly lineMap?: readonly DxfLineRule[];
}

/** Výchozí pero: 0,25 mm (návrh 9.3). */
export const DXF_PEN = 3;
/** Měřítko, ve kterém má text modelové značky na papíře svou velikost z výkresu. */
const TEXT_SCALE = 50;
/** Nejvýš tak velká kresba bývá značka na papíře, ne předmět (návrh 9.1). */
const PAPER_MAX = 300;

const INSUNITS: Readonly<Record<number, DxfUnit>> = { 1: 'in', 2: 'ft', 4: 'mm', 5: 'cm', 6: 'm', 14: 'dm' };

const sizeOf = (b: Box | null): number => (b ? Math.max(b.max.x - b.min.x, b.max.y - b.min.y) : 0);

/** Jednotky z hlavičky, jinak odhad z největšího rozměru (postava 1 750 = mm, 175 = cm, 1,75 = m). */
export function dxfUnits(
  d: DxfDrawing,
  blocks: readonly string[] = d.suggested,
): { unit: DxfUnit; guessed: boolean } {
  const known = INSUNITS[d.insunits];
  if (known) return { unit: known, guessed: false };
  const size = Math.max(0, ...d.sources.filter((s) => blocks.includes(s.block)).map((s) => sizeOf(s.box)));
  return { unit: size < 10 ? 'm' : size < PAPER_MAX ? 'cm' : 'mm', guessed: true };
}

/** Druh podle velikosti: nad 300 mm modelová, jinak výkresová (nejistá). */
export function dxfKind(d: DxfDrawing, unit: DxfUnit, blocks: readonly string[] = d.suggested): BlockUnits {
  const sizes = d.sources.filter((s) => blocks.includes(s.block)).map((s) => sizeOf(s.box) * UNIT_MM[unit]);
  return Math.max(0, ...sizes) > PAPER_MAX ? 'model' : 'paper';
}

const TOP_WORDS =
  /^(PUDORYS|PUD$|PLAN$|TOP$|SHORA|GRUNDRISS|DRAUFSICHT|2DTOP$)|(PUDORYS|GRUNDRISS|DRAUFSICHT)$/;
const SIDE_WORDS =
  /^(POHLED|FRONT|SIDE|ELEV|BOK|BOCNI|NARYS|ZEPREDU|ZBOKU|ZEZADU|PREDNI|CELNI|REZ$|SECTION|ANSICHT|SEITE|LEFT$|RIGHT$|BACK$|REAR$)|(POHLED|FRONT|ANSICHT)$/;

/** Směr kresby z názvu („WC_pudorys“ → shora, „WC-front“ → pohled); „pohled shora“ je shora. */
export function directionOf(name: string): SymbolDirection | undefined {
  const words = plain(name.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).split(/[^A-Z0-9]+/);
  if (words.some((w) => TOP_WORDS.test(w))) return 'top';
  return words.some((w) => SIDE_WORDS.test(w)) ? 'elevation' : undefined;
}

function basePoint(b: Box, base: DxfBase): Vec2 {
  if (base === 'origin') return { x: 0, y: 0 };
  if (base === 'bottomLeft') return b.min;
  const x = (b.min.x + b.max.x) / 2;
  return { x, y: base === 'center' ? (b.min.y + b.max.y) / 2 : b.min.y };
}

/** Výchozí bod vložení: počátek, dokud leží u kresby; jinak u pohledu pata, u půdorysu střed. */
export function defaultBase(s: DxfSource, name: string): DxfBase {
  const b = s.box;
  if (!b) return 'origin';
  const d = sizeOf(b);
  const near = b.min.x - d <= 0 && b.max.x + d >= 0 && b.min.y - d <= 0 && b.max.y + d >= 0;
  if (near) return 'origin';
  return directionOf(name) === 'elevation' ? 'bottomCenter' : 'center';
}

/** Měřítko os: poměr, nebo cílová šířka / výška (jedna = zachová poměr stran, obě = každá osa zvlášť). */
function scales(b: Box, unit: number, o: DxfOptions): [number, number] {
  const k = unit * (o.factor ?? 1);
  const w = (b.max.x - b.min.x) * unit;
  const h = (b.max.y - b.min.y) * unit;
  const kx = o.width !== undefined && w > 1e-6 ? o.width / w : null;
  const ky = o.height !== undefined && h > 1e-6 ? o.height / h : null;
  if (kx === null && ky === null) return [k, k];
  return [unit * (kx ?? ky ?? 1), unit * (ky ?? kx ?? 1)];
}

export interface DxfLook {
  readonly pen: number;
  readonly color: string;
  readonly lineType: LineType;
}

/** Čára položky po volbách „vše“ a tabulce; null = nenačítat. Pozdější řádek tabulky má přednost. */
export function dxfLook(i: DxfItem, o: DxfOptions): DxfLook | null {
  const fill = i.shape.kind === 'hatch' && i.shape.fillColor !== null;
  let look: DxfLook = {
    pen: o.pen ?? i.pen ?? DXF_PEN,
    color: o.colors === 'black' && !fill ? '#000000' : i.color,
    lineType: i.lineType,
  };
  let skip = false;
  for (const r of o.lineMap ?? []) {
    if (r.from.layer !== undefined && r.from.layer !== i.layer) continue;
    if (r.from.color !== undefined && r.from.color.toLowerCase() !== i.color) continue;
    look = {
      pen: r.pen ?? look.pen,
      color: r.color ?? look.color,
      lineType: r.lineType ?? look.lineType,
    };
    skip = r.skip ?? skip;
  }
  return skip ? null : look;
}

export interface DxfSymbolDraft {
  readonly shape: DraftShape;
  readonly look: DxfLook;
}

export interface DxfSymbol {
  readonly block: string;
  readonly direction: SymbolDirection | undefined;
  readonly drafts: readonly DxfSymbolDraft[];
  /** Šířka a výška výsledku v mm (výkresová = mm na papíře). */
  readonly width: number;
  readonly height: number;
  /** Kolik shodných čar přes sebe se vynechalo. */
  readonly duplicates: number;
}

/** Kresba jedné značky; počátek = bod vložení. `name` = jméno, podle kterého se odhadne směr. */
export function dxfSymbol(
  s: DxfSource,
  o: Required<Pick<DxfOptions, 'units' | 'kind'>> & DxfOptions,
  name = s.block,
): DxfSymbol | null {
  const kept = s.items.flatMap((i) => {
    const look = dxfLook(i, o);
    return look ? [{ shape: i.shape, look }] : [];
  });
  const box = shapesBox(kept.map((i) => i.shape));
  if (!box) return null;
  const at = basePoint(box, o.base ?? defaultBase({ ...s, box }, name));
  const [sx, sy] = scales(box, UNIT_MM[o.units], o);
  const m = compose(scale(sx, sy), translate(-at.x, -at.y));
  const textK = o.kind === 'model' ? 1 / TEXT_SCALE : 1;
  const seen = new Set<string>();
  const drafts: DxfSymbolDraft[] = [];
  let duplicates = 0;
  for (const i of kept) {
    const shape = finishShape(mapAffine(i.shape, m), textK, i.look.color);
    if (!shape) continue;
    const key = JSON.stringify([shape, i.look]);
    if (seen.has(key)) duplicates++;
    else {
      seen.add(key);
      drafts.push({ shape, look: i.look });
    }
  }
  if (!drafts.length) return null;
  const width = (box.max.x - box.min.x) * sx;
  const height = (box.max.y - box.min.y) * sy;
  return { block: s.block, direction: directionOf(name), drafts, width, height, duplicates };
}

export const isWhole = (block: string): boolean => block === WHOLE_DRAWING;
