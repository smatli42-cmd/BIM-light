// Shodnost (otočení, zrcadlení, posun; z = svisle) pro službu přesunu a kopie (pravidla-interakce: Přesun
// a kopie pro všechny prvky; Skupiny prvků 4). Každý druh prvku dodá „tvarovač“: jak se zobrazí shodností
// na místě a jak se jí zkopíruje. Posun je zvláštní případ – ten dělají posunovače (registry.ts) i s napojením.
import type { CommandContext } from '../commands/types.ts';
import type { Path, Vec2 } from '../geometry/index.ts';
import { apply, cleanPoint, type Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CopyMaps, CopyOut, SelectionIds, SelectionKey } from './types.ts';

export type { Similarity } from '../group/placement.ts';

export interface Shaper {
  readonly key: SelectionKey;
  /** Zobrazí prvky shodností na místě (id zůstanou). */
  transform(model: Model, ids: readonly Id[], t: Similarity, ctx: CommandContext, sel: SelectionIds): Model;
  /** Kopie pro každou shodnost; do `maps[i]` zapíše původní id → id kopie. Null = druh se nekopíruje. */
  copy:
    | ((
        model: Model,
        ids: readonly Id[],
        ts: readonly Similarity[],
        ctx: CommandContext,
        maps: CopyMaps,
        sel: SelectionIds,
      ) => CopyOut)
    | null;
}

/** Bod po shodnosti bez šumu výpočtu (6015,000000000001 mm rozhodí ořezy, RD-90). */
export const mapPt = (t: Similarity, p: Vec2): Vec2 => cleanPoint(apply(t, p));

/** Směr (vektor) po shodnosti – bez posunu. */
export function mapDir(t: Similarity, v: Vec2): Vec2 {
  const [o, p] = [apply(t, { x: 0, y: 0 }), apply(t, v)];
  return { x: p.x - o.x, y: p.y - o.y };
}

/** Obrys proti směru hodin zůstane proti směru hodin (zrcadlení pořadí obrátí). */
export function mapOutline(t: Similarity, pts: readonly Vec2[]): Vec2[] {
  const out = pts.map((p) => mapPt(t, p));
  return t.mirrored ? out.reverse() : out;
}

/** Hrany obrysu `edges[i]` = `outline[i] → outline[i+1]` po obrácení pořadí zrcadlením. */
export function mapEdges<T>(t: Similarity, edges: readonly T[]): T[] {
  const n = edges.length;
  return t.mirrored ? edges.map((_e, j) => edges[(2 * n - 2 - j) % n] as T) : [...edges];
}

/** Oblouk mění při zrcadlení směr vypouklosti. */
export function mapPath(t: Similarity, p: Path): Path {
  const start = mapPt(t, p.start);
  const end = mapPt(t, p.end);
  if (p.kind === 'line') return { kind: 'line', start, end };
  return { kind: 'arc', start, end, bulge: t.mirrored ? -p.bulge : p.bulge };
}

/** Natočení v půdorysu (°, proti směru hodin). */
/** Úhel bez celých otáček: zrcadlení ani otočení nesmí nechat 360° nebo 390° (panel by ho ukázal). */
export const wrapDeg = (deg: number): number => (Math.abs(deg) >= 360 - 1e-9 ? deg % 360 || 0 : deg);

export const mapAngle = (t: Similarity, deg: number): number =>
  t.mirrored ? t.rotationDeg - deg : t.rotationDeg + deg;

export const swapLR = <T extends string>(t: Similarity, v: T): T =>
  !t.mirrored ? v : v === 'left' ? ('right' as T) : v === 'right' ? ('left' as T) : v;
