// Značka předmětu na společné ploše 2D tvarů (atyp A3a, navrh-atyp-nabytek-2 Rozhodl Code 5 – převod RK5):
// tvar z motoru 2D kresby → tvar značky (čára, oblouk, výplň) a zpět tvar značky → lomená čára s oblouky pro
// kresbu a přichycení. Zrcadlení podle vodorovné osy převádí soustavu značky (y od zad dopředu, čelo dole
// na obrazovce) na plochu s osou y nahoru.
import { pathPoints } from '../drafting/path.ts';
import type { DraftPath, DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { SymbolLineRole, SymbolShape } from './types.ts';

const DEG = 180 / Math.PI;
const polar = (c: Vec2, r: number, deg: number): Vec2 => ({
  x: c.x + r * Math.cos(deg / DEG),
  y: c.y + r * Math.sin(deg / DEG),
});

/** Tvar značky jako lomená čára (oblouk = úsek s vyboulením, plný kruh = dva půloblouky). */
export function symbolPath(s: SymbolShape): DraftPath {
  if (s.kind === 'fill') return { points: s.points, bulges: s.points.map(() => 0), closed: true };
  if (s.kind !== 'arc') return { points: s.points, bulges: s.points.map(() => 0), closed: s.closed };
  const sweep = s.to - s.from;
  if (Math.abs(sweep) >= 359.99) {
    const b = sweep > 0 ? 1 : -1;
    return {
      points: [polar(s.center, s.r, s.from), polar(s.center, s.r, s.from + 180)],
      bulges: [b, b],
      closed: true,
    };
  }
  const bulge = Math.tan(sweep / DEG / 4);
  return {
    points: [polar(s.center, s.r, s.from), polar(s.center, s.r, s.to)],
    bulges: [bulge],
    closed: false,
  };
}

/** Tvar 2D kresby jako tvary značky (oblouky lomené čáry se rozloží na body); text a popiska nic. */
export function symbolFromDraft(sh: DraftShape, role: SymbolLineRole): SymbolShape[] {
  switch (sh.kind) {
    case 'line':
      return [{ kind: 'line', points: [sh.a, sh.b], closed: false, role }];
    case 'polyline': {
      const straight = sh.path.bulges.every((b) => Math.abs(b) < 1e-12);
      const points = straight ? [...sh.path.points] : pathPoints(sh.path);
      return [{ kind: 'line', points, closed: sh.path.closed, role }];
    }
    case 'arc': {
      const sweep = (((sh.end - sh.start) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
      return [
        {
          kind: 'arc',
          center: sh.center,
          r: sh.radius,
          from: sh.start * DEG,
          to: (sh.start + sweep) * DEG,
          role,
        },
      ];
    }
    case 'circle':
      return [{ kind: 'arc', center: sh.center, r: sh.radius, from: 0, to: 360, role }];
    case 'hatch':
      return [{ kind: 'fill', points: pathPoints(sh.boundary) }];
    default:
      return [];
  }
}

/** Zrcadlení tvaru značky podle vodorovné osy y = depth / 2 (y → depth − y); dvakrát = původní tvar. */
export function mirrorSymbolShape(s: SymbolShape, depth: number): SymbolShape {
  const m = (p: Vec2): Vec2 => ({ x: p.x, y: depth - p.y });
  if (s.kind === 'arc') return { ...s, center: m(s.center), from: -s.from, to: -s.to };
  return { ...s, points: s.points.map(m) };
}

/** Tvar značky s vrcholem `index` (čára, výplň) posunutým na `p`; oblouk se nemění. */
export function symbolWithVertex(s: SymbolShape, index: number, p: Vec2): SymbolShape {
  if (s.kind === 'arc') return s;
  return { ...s, points: s.points.map((q, i) => (i === index ? p : q)) };
}
