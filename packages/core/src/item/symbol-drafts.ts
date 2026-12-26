// Převod půdorysné značky typu předmětu na 2D kresbu bloku a zpět (návrh Značky 2D kap. 13, Z3; z J8): čára /
// lomená čára ↔ řetězová čára, oblouk ↔ oblouk (° ↔ rad), výplň ↔ šrafa bez vzoru. Role čáry z role položky
// kresby, jinak z typu čáry (čárkovaná = zakrytá). Pomocné čáry, texty a kóty se neukládají.
import { pathPoints, straightRing } from '../drafting/path.ts';
import type { DraftItem, DraftRole, DraftShape } from '../drafting/types.ts';
import type { LineType } from '../line-type/library.ts';
import type { SymbolLineRole, SymbolShape } from './types.ts';

const DEG = Math.PI / 180;

/** Tvar kresby, role kresby a typ čáry pro tvar značky. */
export interface SymbolDraft {
  readonly shape: DraftShape;
  readonly role: DraftRole;
  readonly lineType: LineType | null;
}

const ROLE_OF: Readonly<Record<SymbolLineRole, DraftRole>> = {
  outline: 'outline',
  inner: 'inner',
  hidden: 'hidden',
};

/** Tvary značky jako položky kresby bloku (`fillColor` = barva výplně z grafiky). */
export function symbolDrafts(shapes: readonly SymbolShape[], fillColor: string): SymbolDraft[] {
  return shapes.map((s): SymbolDraft => {
    if (s.kind === 'fill') {
      const shape: DraftShape = {
        kind: 'hatch',
        boundary: straightRing(s.points),
        holes: (s.holes ?? []).map(straightRing),
        hatchId: null,
        hatchPen: 1,
        fillColor,
        outline: false,
      };
      return { shape, role: 'fill', lineType: null };
    }
    const lineType = null;
    if (s.kind === 'arc') {
      // Oblouk kresby jde vždy proti směru hodin; značka zadaná po směru (90 → 0) je týž oblouk.
      const full = Math.abs(s.to - s.from) >= 360 - 1e-9;
      const shape: DraftShape = full
        ? { kind: 'circle', center: s.center, radius: s.r }
        : {
            kind: 'arc',
            center: s.center,
            radius: s.r,
            start: Math.min(s.from, s.to) * DEG,
            end: Math.max(s.from, s.to) * DEG,
          };
      return { shape, role: ROLE_OF[s.role], lineType };
    }
    const [a, b, more] = s.points;
    const shape: DraftShape =
      a && b && !more && !s.closed
        ? { kind: 'line', a, b }
        : {
            kind: 'polyline',
            path: {
              points: s.points,
              bulges: s.points.slice(s.closed ? 0 : 1).map(() => 0),
              closed: s.closed,
            },
          };
    return { shape, role: ROLE_OF[s.role], lineType };
  });
}

/** Role čáry značky z položky kresby; null = neukládá se (pomocná, text). */
function lineRole(d: DraftItem): SymbolLineRole | null {
  if (d.role === 'aux' || d.role === 'text') return null;
  if (d.role === 'hidden' || d.lineType?.startsWith('dash')) return 'hidden';
  return d.role === 'inner' ? 'inner' : 'outline';
}

/** Tvary značky z kresby bloku. */
export function draftsSymbol(items: readonly DraftItem[]): SymbolShape[] {
  return items.flatMap((d): SymbolShape[] => {
    const s = d.shape;
    if (s.kind === 'hatch') {
      const pts = pathPoints(s.boundary);
      if (pts.length < 3) return [];
      const holes = s.holes.map(pathPoints).filter((h) => h.length >= 3);
      const fill: SymbolShape = { kind: 'fill', points: pts, ...(holes.length && { holes }) };
      const role = lineRole(d) ?? 'outline';
      return s.outline
        ? [fill, ...[pts, ...holes].map((points) => ({ points, closed: true, role }))]
        : [fill];
    }
    const role = lineRole(d);
    if (!role) return [];
    if (s.kind === 'line') return [{ points: [s.a, s.b], closed: false, role }];
    if (s.kind === 'polyline') return [{ points: pathPoints(s.path), closed: s.path.closed, role }];
    if (s.kind === 'circle') return [{ kind: 'arc', center: s.center, r: s.radius, from: 0, to: 360, role }];
    if (s.kind === 'arc') {
      const to = s.end < s.start ? s.end + 2 * Math.PI : s.end;
      return [{ kind: 'arc', center: s.center, r: s.radius, from: s.start / DEG, to: to / DEG, role }];
    }
    return [];
  });
}
