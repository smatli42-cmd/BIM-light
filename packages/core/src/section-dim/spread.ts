// Rozmístění čísel generovaných řetězů kót (fronta-nalezu VK2612-1): číslo, které by krylo sousední, se zvedne nad ně,
// dá pod kótovací čáru, nebo posune podél ní (ČSN 01 3130, Revit). Kreslí ho stejná funkce jako ručně posunuté číslo
// (section-dim/draw.ts, `textShift`); nic se neukládá (základ 4).
import { dot, type Vec2 } from '../geometry/index.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { DimensionSettings } from '../style/dimension-settings.ts';
import { sectionDimAxis, sectionDimNumber, type DimLike } from './draw.ts';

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
  /** Polovina rozměru napříč. */
  readonly tall: number;
}

interface Spot {
  readonly shift: number;
  readonly lift: number;
  readonly cost: number;
}

/** Posuny podél čáry, při kterých číslo v dané výšce nic nekryje: střed a místa těsně vedle překážek. */
function freeShifts(own: Box, t: number, taken: readonly Box[]): number[] {
  const near = taken.filter((b) => Math.abs(b.t - t) < b.tall + own.tall - 1e-6);
  const free = (s: number) => near.every((b) => Math.abs(b.s - s) >= b.half + own.half - 1e-6);
  return [own.s, ...near.flatMap((b) => [b.s - b.half - own.half, b.s + b.half + own.half])]
    .filter(free)
    .map((s) => s - own.s);
}

/** Číslo v řadě: poloha středu podél čáry a napříč (mm modelu), text a délka kótovaného úseku. */
export interface RowNumber {
  readonly id: string;
  readonly s: number;
  readonly t: number;
  readonly text: string;
  readonly length: number;
}

/** Obsazené místo v řadě (číslo posunuté rukou, výška otvoru pod čarou): střed a text. */
export type RowText = Omit<RowNumber, 'id' | 'length'> & {
  /** Natočení textu proti řadě v radiánech (kóta jiného směru); chybí = souběžný. */
  readonly turn?: number;
  /** Rozměr podél a napříč v mm na papíře, když to není číslo kóty (písmeno a šipka řezu). */
  readonly size?: readonly [number, number];
};

/** Posun čísla podél čáry a od ní (mm modelu). */
export interface NumberMove {
  readonly shift: number;
  readonly lift: number;
}

/** Čísla řady, která musí ze středu, s posunem (klíč = id kóty); nejdelší úseky drží číslo uprostřed. */
export function spreadRow(
  list: readonly RowNumber[],
  set: DimensionSettings,
  scale: number,
  opts: {
    readonly tight?: boolean;
    readonly fixed?: readonly RowText[];
    /** Čísla sousedních řad: kvůli nim číslo ze středu neuhýbá, ale když už ustoupí, nesmí na ně. */
    readonly beside?: readonly RowText[];
  } = {},
): Map<string, NumberMove> {
  const high = (set.textHeight + CLEAR) * scale;
  const under = -(2 * set.textGap + set.textHeight) * scale;
  const box = (x: RowText): Box => {
    const [wide, tall] = x.size ?? [textWidth(x.text, set.textHeight) + BESIDE - CLEAR, set.textHeight];
    const [w, h] = [((wide + CLEAR) * scale) / 2, ((tall + CLEAR) * scale) / 2];
    const [cos, sin] = [Math.abs(Math.cos(x.turn ?? 0)), Math.abs(Math.sin(x.turn ?? 0))];
    return { s: x.s, t: x.t, half: cos * w + sin * h, tall: sin * w + cos * h };
  };
  const taken: Box[] = (opts.fixed ?? []).map(box);
  const beside = (opts.beside ?? []).map(box);
  const out = new Map<string, NumberMove>();
  for (const x of [...list].sort((a, b) => b.length - a.length)) {
    const own = box(x);
    const narrow = opts.tight && x.length < 2 * own.half;
    if (!narrow && freeShifts(own, own.t, taken)[0] === 0) {
      taken.push(own);
      continue;
    }
    const spots = [
      { lift: 0, cost: narrow ? TIGHT : 0 },
      { lift: high, cost: RAISED },
      { lift: under, cost: UNDER },
    ].flatMap(({ lift, cost }) =>
      freeShifts(own, own.t + lift, [...taken, ...beside]).map((shift): Spot => ({
        shift,
        lift,
        cost: cost + (SHIFT_COST * Math.abs(shift)) / scale,
      })),
    );
    const best = spots.reduce((p, q) => (q.cost < p.cost ? q : p));
    taken.push({ s: own.s + best.shift, t: own.t + best.lift, half: own.half, tall: own.tall });
    if (best.cost > 0) out.set(x.id, { shift: best.shift, lift: best.lift });
  }
  return out;
}

/** Odsunuté kóty jednoho směru. */
function spreadOne(
  list: readonly ChainDimLine[],
  set: DimensionSettings,
  scale: number,
  tight: boolean,
): Map<string, DimLike> {
  const row = list.map((x): RowNumber => {
    const { at, text } = sectionDimNumber(x.d, x.pts, set, scale);
    const [a, b] = x.pts;
    const t = sectionDimAxis(x.d, x.pts);
    return {
      id: x.d.id,
      s: dot(at, t),
      t: dot(at, { x: -t.y, y: t.x }),
      text,
      length: Math.hypot(b.x - a.x, b.y - a.y),
    };
  });
  const moves = spreadRow(row, set, scale, { tight });
  return new Map(
    list.flatMap(({ d }) => {
      const v = moves.get(d.id);
      return v ? [[d.id, { ...d, textShift: v.shift, textLift: v.lift }] as const] : [];
    }),
  );
}

/** Kóty, jejichž číslo musí ze středu, s novým místem čísla (klíč = id kóty); řady různých směrů se nepotkají. */
export function spreadNumbers(
  list: readonly ChainDimLine[],
  set: DimensionSettings,
  scale: number,
  tight = false,
): ReadonlyMap<string, DimLike> {
  const byAngle = new Map<string, ChainDimLine[]>();
  for (const x of list) {
    const t = sectionDimAxis(x.d, x.pts);
    const k = `${t.x.toFixed(3)}/${t.y.toFixed(3)}`;
    byAngle.set(k, [...(byAngle.get(k) ?? []), x]);
  }
  return new Map([...byAngle.values()].flatMap((row) => [...spreadOne(row, set, scale, tight)]));
}
