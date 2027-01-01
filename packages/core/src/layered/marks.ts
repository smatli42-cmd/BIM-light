// Čára vrstvy (`WallLayer.line`): která hrana kterého kusu řezu ji nese. Archicad má vlastní pero pro každou hranici
// vrstev kompozitu; tady ji drží vrstva a platí i tam, kde se soused vrstvy změní (překlad, strop, druhá střecha).
import { arcData, dot, leftNormal, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';
import type { LayerEdge, WallLayer } from '../wall-type/types.ts';

/** Tenčí vrstva (fólie, pás hydroizolace) s čarou je v řezu jedna čára, ne dvě na sobě (mm). */
export const LINE_SHEET = 5;

/** Kolmice od vnitřní / spodní strany skladby k vnější / horní v daném místě kresby; null = vrstvy tu řez nedělí. */
export type Outward = (at: Vec2) => Vec2 | null;

/** Čára na hranách jednoho kusu řezu. */
export interface LayerMark {
  /** Pořadí vrstvy ve skladbě a výškový pás stěny. */
  readonly order: number;
  readonly band: number;
  /** Vlastní čára vrstvy. */
  readonly own: LayerEdge | null;
  /** Čára od sousední vrstvy; platí jen tam, kde vrstva ve směru čáry nesousedí s tou, která ji nese. */
  readonly inner: boolean;
  readonly outer: boolean;
  /** Tloušťka tenké vrstvy s čarou, jinak 0. */
  readonly sheet: number;
  /** Povrch u líce a vrstva zalomená do ostění: čára jde s vrstvou i za roh. */
  readonly bends: boolean;
  readonly outward: Outward;
}

/** Čáry vrstev jedné skladby; null = žádná vrstva čáru nemá (kresba se nemění). */
export function layerMarks(
  layers: readonly WallLayer[],
  outward: Outward,
  band = 0,
): readonly LayerMark[] | null {
  if (!layers.some((l) => l.line)) return null;
  const last = layers.length - 1;
  return layers.map((l, order) => ({
    order,
    band,
    own: l.line ?? null,
    inner: l.line === 'inner' || layers[order - 1]?.line === 'outer',
    outer: l.line === 'outer' || layers[order + 1]?.line === 'inner',
    sheet: l.line && l.thickness <= LINE_SHEET ? l.thickness : 0,
    bends: l.reveal === 'wrap' || (!l.reveal && l.function === 'finish' && (order === 0 || order === last)),
    outward,
  }));
}

/** Kolmice stěny v půdorysu: od referenční strany ke straně tloušťky (oblouk v každém místě jinak). */
export function wallOutward(path: Path, side: 'left' | 'right'): Outward {
  const s = side === 'left' ? 1 : -1;
  if (path.kind === 'arc' && Math.abs(path.bulge) > 1e-9) {
    const { center, sweep } = arcData(path);
    const to = sweep > 0 ? -s : s;
    return (at) => {
      const r = norm(sub(at, center));
      return { x: r.x * to, y: r.y * to };
    };
  }
  const n = leftNormal(norm(sub(path.end, path.start)));
  const out = { x: n.x * s, y: n.y * s };
  return () => out;
}

/** Kolmice vodorovné nebo šikmé skladby v řezu: nahoru, kolmo k pásu vrstvy. */
export function bandOutward(path: Path): Outward {
  const n = leftNormal(norm(sub(path.end, path.start)));
  const out = n.y < 0 ? { x: -n.x, y: -n.y } : n;
  return () => out;
}

/** Od jakého sklonu k pásu je hrana ještě jeho líc, ne čelo (kosinus úhlu). */
const FACE = 0.75;
/** Proti jinému prvku jen skoro rovnoběžná hrana: šikmý zářez cizí skladby není líc vrstvy. */
const FACE_OTHER = 0.95;

/** Na které straně vrstvy leží hrana s vnější kolmicí `n`; null = čelo. */
export function sideOf(m: LayerMark, n: Vec2, at: Vec2, face = FACE): LayerEdge | null {
  const out = m.outward(at);
  const d = out ? dot(out, n) : 0;
  return d > face ? 'outer' : d < -face ? 'inner' : null;
}

/**
 * Nese kus `m` čáru na hraně s kolmicí `n`? `q` = čára souseda z téhož prvku (díl mimo skladbu, třeba překlad, ji nemá),
 * null = soused je jiný prvek. 2 = vlastní čára, 1 = čára sousední vrstvy, 0 = ne.
 */
export function carries(m: LayerMark, q: LayerMark | undefined | null, n: Vec2, at: Vec2): 0 | 1 | 2 {
  const step = q && q.band === m.band ? q.order - m.order : null;
  if (step === 0) return 0;
  const side = step === null ? null : step > 0 ? 'outer' : 'inner';
  if (m.own && m.bends && side === m.own) return 2;
  const face = sideOf(m, n, at, q === null ? FACE_OTHER : FACE);
  if (!face || (side && side !== face)) return 0;
  return m.own === face ? 2 : m[face] ? 1 : 0;
}
