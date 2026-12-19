// Úrovně podlaží v řezu a pohledu (rozhodnutí 19, ČSN 01 3420, vzor Revit Levels – schváleno 2026-12-19):
// tenká čárkovaná čára úrovně podlaží přes celý výkres a na jejích koncích mimo budovu praporek se dvěma řádky
// „2.NP“ / „+3,000“ (section/storey-mark.ts); konce určuje styl (`storeyLevelEnds`, chybí = oba). Navíc kóta
// nejvyššího bodu konstrukcí vlevo. Velikosti na papíře
// (základ 29: `paperSizes.levelMark`, `levelText`), pero a barva z funkce grafiky (kategorie kót, základ 11);
// čára úrovně je položka kresby section.levelLine.
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { drawLevelSymbol, LEVEL_ARM, levelMarkSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { Model, Storey } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import type { PaperSizes } from '../style/types.ts';
import type { SectionRange } from './types.ts';
import { drawStoreyMark, type StoreyLevelEnds } from './storey-mark.ts';

export interface LevelsInput {
  /** Šířka kresby (mm modelu) – čáry podlaží ji přesahují. */
  readonly u0: number;
  readonly u1: number;
  /** Nejvyšší bod konstrukcí (kóta navíc), null = žádné prvky. */
  readonly top: number | null;
  readonly range: SectionRange | null;
  readonly scale: number;
  readonly sizes: PaperSizes;
  readonly g: ElementGraphics;
  /** Styl vyplňuje i relativní kóty (Ardit); ČSN = nevyplněné. */
  readonly filled: boolean;
  /** Konce čáry se značkou podlaží (styl pohledu). */
  readonly ends: StoreyLevelEnds;
}

/** Přesah čáry úrovně vlevo za kresbu (mm na papíře): místo pro praporek a text „2.NP +3,000“. */
export const LEVEL_LEFT = 18;
/** Přesah čáry úrovně vpravo za kresbu bez značky vpravo (mm na papíře); se značkou jako vlevo. */
export const LEVEL_RIGHT = 4;
/** Role čáry úrovně podlaží v kresbě řezu (zdroj nese id podlaží – tažení a přejmenování v řezu). */
export const STOREY_LEVEL_ROLE = 'úroveň podlaží';

const inRange = (z: number, r: SectionRange | null) => !r || (z >= r.bottom - 1e-6 && z <= r.top + 1e-6);

const mark = (i: LevelsInput, x: number, z: number, text: string) =>
  drawLevelSymbol({ x, z, text, below: false, filled: i.filled }, i.sizes, i.scale, i.g.effect, {
    role: 'výšková kóta',
  });

interface Ends {
  readonly x0: number;
  readonly x1: number;
  readonly sides: readonly ('left' | 'right')[];
  readonly bpv: number | null;
}

/** Čára úrovně jednoho podlaží a značky na jejích koncích; vypnutá položka grafiky skryje obojí. */
function storeyLevel(st: Storey, i: LevelsInput, e: Ends, stroke: Stroke): Primitive[] {
  const z = st.elevation;
  const k = i.scale;
  const points = [
    { x: e.x0, y: z },
    { x: e.x1, y: z },
  ];
  const source = { elementId: st.id, role: STOREY_LEVEL_ROLE };
  const out: Primitive[] = [{ kind: 'line', points, closed: false, stroke, source }];
  for (const side of e.sides) {
    const x = side === 'left' ? e.x0 + (LEVEL_LEFT / 2) * k : e.x1 - (LEVEL_LEFT / 2) * k;
    const m = { storeyId: st.id, name: st.name, z, x, side, bpv: e.bpv };
    out.push(...drawStoreyMark(m, i.sizes, k, i.g.effect, i.filled));
  }
  return out;
}

/** Čáry a kóty úrovní všech podlaží v rozsahu výšky řezu. */
export function drawLevels(model: Model, i: LevelsInput): Primitive[] {
  const k = i.scale;
  const x0 = i.u0 - LEVEL_LEFT * k;
  const right = i.ends !== 'left';
  const sides = [...(i.ends !== 'right' ? (['left'] as const) : []), ...(right ? (['right'] as const) : [])];
  const bpv0 = model.project.georef.elevationBpv;
  const e: Ends = { x0, x1: i.u1 + (right ? LEVEL_LEFT : LEVEL_RIGHT) * k, sides, bpv: bpv0 ? bpv0 : null };
  const markX = x0 + (LEVEL_LEFT / 2) * k;
  const line = i.g.item('section.levelLine');
  const storeys = Object.values(model.storeys).sort((a, b) => a.elevation - b.elevation);
  const out: Primitive[] = line
    ? storeys
        .filter((st) => inRange(st.elevation, i.range))
        .flatMap((st) => storeyLevel(st, i, e, line.stroke))
    : [];
  const top = i.top;
  if (top !== null && inRange(top, i.range) && !storeys.some((s) => Math.abs(s.elevation - top) < 1)) {
    const points = [
      { x: markX - levelMarkSize(i.sizes) * LEVEL_ARM * k, y: top },
      { x: i.u0, y: top },
    ];
    const g = i.g.effect;
    const stroke: Stroke = { pen: g.projectionPen, color: g.lineColor, lineType: 'solid' };
    out.push({ kind: 'line', points, closed: false, stroke, source: { role: 'úroveň vrcholu' } });
    out.push(...mark(i, markX, top, elevationText(top)));
  }
  return out;
}
