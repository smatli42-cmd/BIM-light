// Výměra kaslíků na trám: délka a rozvinutá plocha čel a dna (navrh-rovny-podhled.md, příklad 7). Kaslík přes víc místností
// se ve výpisu po místnostech rozdělí podle toho, kolik ho v které je; příčka mezi nimi z délky neubírá.
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CeilingQuantity } from '../ceiling/quantities.ts';
import { roomPolys, sharesSpace } from '../ceiling/solve.ts';
import { spanLength } from './bodies.ts';
import { boxOutlines } from './outline.ts';
import { boxSteps, type BoxStep } from './reach.ts';
import type { BoxSide } from './sides.ts';
import type { BoxSolved } from './solve.ts';

export interface BoxMeasure {
  /** Délka (mm). */
  readonly length: number;
  /** Viditelná plocha čel a dna (mm²). */
  readonly area: number;
}

/** Výška čela na straně (mm); bez čela 0. */
const faceOf = (b: BoxSolved, e: BoxSide) => (e.face ? Math.max(0, e.top - b.bottom) : 0);

/** Plocha příčného čela: u zdi plná výška, pod šikminou, na kterou širší část naváže dnem, jen po její líc. */
function frontArea(b: BoxSolved, { narrow, wide }: BoxStep): number {
  if (!narrow.face) return 0;
  const w = Math.abs(wide.x - narrow.x);
  const h = faceOf(b, narrow);
  if (wide.face) return (w * (h + faceOf(b, wide))) / 2;
  if (wide.join !== 'slope') return w * h;
  return wide.tilt * w <= h ? (wide.tilt * w * w) / 2 : w * h - (h * h) / (2 * wide.tilt);
}

export function boxMeasure(b: BoxSolved): BoxMeasure {
  const width = (p: BoxSolved['spans'][number]) => Math.abs(p.right.x - p.left.x);
  const long = b.spans.reduce(
    (a, p) => a + (p.s1 - p.s0) * (width(p) + faceOf(b, p.left) + faceOf(b, p.right)),
    0,
  );
  const cap = (p: BoxSolved['spans'][number] | undefined) =>
    p ? width(p) * Math.max(faceOf(b, p.left), faceOf(b, p.right)) : 0;
  const ends = (b.caps.start ? cap(b.spans[0]) : 0) + (b.caps.end ? cap(b.spans.at(-1)) : 0);
  // Příčné čelo v místě, kde se kaslík rozšíří.
  const fronts = boxSteps(b).reduce((a, t) => a + frontArea(b, t), 0);
  return { length: spanLength(b), area: long + ends + fronts };
}

/** Šířka do popisu; kaslík s různou šířkou má všechny od nejmenší („205 / 365“). */
export const boxWidthText = (b: BoxSolved): string =>
  [...new Set(b.widths.map((w) => Math.round(w)))].join(' / ');

/** Podíly kaslíku v místnostech (dohromady 1); prázdné = v žádné není. */
export function boxRooms(m: Model, b: BoxSolved): { roomId: Id; share: number }[] {
  const own = boxOutlines(b).flatMap(planePolygon);
  const parts = Object.values(m.rooms).flatMap((r) => {
    if (!sharesSpace(b.box, r)) return [];
    const area = polygonsArea(intersectPolys(roomPolys(m, r), own));
    return area > 1e4 ? [{ roomId: r.id, area }] : [];
  });
  const all = parts.reduce((a, p) => a + p.area, 0);
  return parts.map(({ roomId, area }) => ({ roomId, share: area / all }));
}

/** Kaslík, nebo jeho podíl v jedné místnosti. */
export interface BoxPart {
  readonly solved: BoxSolved;
  readonly share: number;
}

/** Celé kaslíky (součty za projekt, podlaží). */
export const wholeBoxes = (list: readonly BoxSolved[]): BoxPart[] =>
  list.map((solved) => ({ solved, share: 1 }));

/** Řádky výpisu podhledů: kaslíky stejné šířky dohromady, plocha je rozvinutá (čela a dno). */
export function boxQuantities(parts: readonly BoxPart[]): CeilingQuantity[] {
  const out = new Map<string, { length: number; area: number }>();
  for (const { solved, share } of parts) {
    const width = boxWidthText(solved);
    const { length, area } = boxMeasure(solved);
    const was = out.get(width) ?? { length: 0, area: 0 };
    out.set(width, { length: was.length + length * share, area: was.area + area * share });
  }
  return [...out].map(([width, sum]) => ({
    ...{ kind: 'box' as const, mark: 'KT', text: `Kaslík na trám, šířka ${width}` },
    ...sum,
  }));
}
