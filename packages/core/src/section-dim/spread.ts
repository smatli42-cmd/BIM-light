// Rozmístění čísel generovaných řetězů kót (fronta-nalezu VK2612-1): číslo, které by krylo sousední, se zvedne nad ně,
// dá pod kótovací čáru, nebo posune podél ní (ČSN 01 3130, Revit). Kreslí ho stejná funkce jako ručně posunuté číslo
// (section-dim/draw.ts, `textShift`); nic se neukládá (základ 4).
import type { Vec2 } from '../geometry/index.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { sectionDimNumber, type DimLike } from './draw.ts';

export interface ChainDimLine {
  readonly d: DimLike;
  readonly pts: readonly [Vec2, Vec2];
}

/** Mezera mezi čísly nad sebou a vedle sebe (mm na papíře); vedle sebe širší, ať se „2“ a „40“ nečte jako „240“. */
const CLEAR = 0.5;
const BESIDE = 1.5;
/** Cena polohy v mm posunu: pod čarou je o něco horší než nad sousedy; posun podél čáry matí nejvíc. */
const RAISED = 2;
const UNDER = 3;
const SHIFT_COST = 4;
/** Číslo delší než jeho úsek by krylo značky na koncích: s volbou `tight` ustoupí ze svého místa jako před sousedem. */
const TIGHT = 5;

/** Obdélník čísla v souřadnicích podél kótovací čáry (s) a napříč (t, kladně na stranu čísla). */
interface Box {
  readonly s: number;
  readonly t: number;
  readonly half: number;
}

interface Spot {
  readonly shift: number;
  readonly lift: number;
  readonly cost: number;
}

/** Posuny podél čáry, při kterých číslo v dané výšce nic nekryje: střed a místa těsně vedle překážek. */
function freeShifts(own: Box, t: number, taken: readonly Box[], high: number): number[] {
  const near = taken.filter((b) => Math.abs(b.t - t) < high - 1e-6);
  const free = (s: number) => near.every((b) => Math.abs(b.s - s) >= b.half + own.half - 1e-6);
  return [own.s, ...near.flatMap((b) => [b.s - b.half - own.half, b.s + b.half + own.half])]
    .filter(free)
    .map((s) => s - own.s);
}

/** Odsunuté kóty jednoho směru; nejdelší úseky drží číslo uprostřed. */
function spreadOne(
  list: readonly ChainDimLine[],
  set: DimensionSettings,
  scale: number,
  tight: boolean,
): Map<string, DimLike> {
  const high = (set.textHeight + CLEAR) * scale;
  const step = high;
  const under = -(2 * set.textGap + set.textHeight) * scale;
  const length = ({ pts: [a, b] }: ChainDimLine) => Math.hypot(b.x - a.x, b.y - a.y);
  const taken: Box[] = [];
  const out = new Map<string, DimLike>();
  for (const x of [...list].sort((a, b) => length(b) - length(a))) {
    const { at, text } = sectionDimNumber(x.d, x.pts, set, scale);
    const half = ((textWidth(text, set.textHeight) + BESIDE) * scale) / 2;
    const own = x.d.orientation === 'vertical' ? { s: at.y, t: -at.x, half } : { s: at.x, t: at.y, half };
    const narrow = tight && length(x) < 2 * half;
    const spots = [
      { lift: 0, cost: narrow ? TIGHT : 0 },
      { lift: step, cost: RAISED },
      { lift: under, cost: UNDER },
    ].flatMap(({ lift, cost }) =>
      freeShifts(own, own.t + lift, taken, high).map((shift): Spot => ({
        shift,
        lift,
        cost: cost + (SHIFT_COST * Math.abs(shift)) / scale,
      })),
    );
    const best = spots.reduce((p, q) => (q.cost < p.cost ? q : p));
    taken.push({ s: own.s + best.shift, t: own.t + best.lift, half });
    if (best.cost > 0) out.set(x.d.id, { ...x.d, textShift: best.shift, textLift: best.lift });
  }
  return out;
}

/** Kóty, jejichž číslo musí ze středu, s novým místem čísla (klíč = id kóty); svislé a vodorovné řady se nepotkají. */
export function spreadNumbers(
  list: readonly ChainDimLine[],
  set: DimensionSettings,
  scale: number,
  tight = false,
): ReadonlyMap<string, DimLike> {
  const along = (o: DimLike['orientation']) => list.filter((x) => x.d.orientation === o);
  return new Map([
    ...spreadOne(along('horizontal'), set, scale, tight),
    ...spreadOne(along('vertical'), set, scale, tight),
  ]);
}
