// Pomocníci pro testy šedého řezu (section/one-tone.ts): čáry a výplně stavby v řezu, čáry uvnitř šedé plochy
// a shoda dvou kreseb. Vymyšlená data.
import { pointInPolygon } from '../geometry/inside.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';

const SOLID = new Set(['wall', 'slab', 'roof', 'beam']);

export interface ToneLine {
  readonly role: string;
  readonly id: Id;
  readonly a: Vec2;
  readonly b: Vec2;
}
export interface ToneDrawing {
  readonly fills: readonly { readonly id: Id; readonly ring: readonly Vec2[]; readonly tone: string }[];
  readonly lines: readonly ToneLine[];
}

/** Řez v dané sadě: výplně a čáry stěn, desek, střech a trámů. */
export function toneDrawing(m: Model, sectionId: Id, style: string): ToneDrawing {
  const styleId = Object.values(m.display.styles).find((x) => x.name === style)?.id;
  const sec = m.sections[sectionId];
  if (!sec || !styleId) throw new Error(`Řez ${sectionId} nebo sada ${style} neexistuje`);
  // Čistá sada: místní úpravy řezu (detail schodiště s vrstvami) by hranice zase zapnuly.
  const s = { ...sec, styleId, local: {} };
  const ps = drawSection({ ...m, sections: { ...m.sections, [sectionId]: s } }, sectionId).primitives;
  const solid = (id?: Id): id is Id => SOLID.has(m.elements[id ?? '']?.category ?? '');
  const fills = ps.flatMap((p) =>
    p.kind === 'fill' && p.source.role === 'výplň řezu' && solid(p.source.elementId)
      ? [{ id: p.source.elementId, ring: p.polygon, tone: `${p.color}|${p.transparency}` }]
      : [],
  );
  const lines = ps.flatMap((p): ToneLine[] => {
    const { role, elementId } = p.source;
    if (p.kind !== 'line' || !solid(elementId)) return [];
    const pts = p.closed ? [...p.points, p.points[0] as Vec2] : p.points;
    return pts.slice(1).map((b, i) => ({ role, id: elementId, a: pts[i] as Vec2, b }));
  });
  return { fills, lines };
}

const OUTLINES = new Set(['obrys', 'pohledová hrana', 'zakrytá hrana', 'hrana tvaru']);
const STEPS = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20);
const at01 = (l: ToneLine, t: number): Vec2 => ({
  x: l.a.x + (l.b.x - l.a.x) * t,
  y: l.a.y + (l.b.y - l.a.y) * t,
});
const length = (l: ToneLine) => Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
const text = (l: ToneLine) =>
  `${l.role} ${l.a.x.toFixed()},${l.a.y.toFixed()} → ${l.b.x.toFixed()},${l.b.y.toFixed()}`;

/**
 * Čáry, které mají aspoň 1 mm délky po obou stranách výplň prvků z `ids` (výchozí všechny), zkouší se po dvacetinách.
 */
export function innerLines({ fills, lines }: ToneDrawing, ids?: readonly Id[]): string[] {
  const rings = fills.filter((f) => !ids || ids.includes(f.id)).map((f) => f.ring);
  const filled = (q: Vec2) => rings.some((r) => pointInPolygon(q, r));
  return lines.flatMap((l) => {
    const len = length(l);
    if (len < 0.1 || l.role === 'dělicí čára') return [];
    const n = { x: (-(l.b.y - l.a.y) / len) * 0.4, y: ((l.b.x - l.a.x) / len) * 0.4 };
    const hits = STEPS.map((t) => at01(l, t)).filter(
      (q) => filled({ x: q.x + n.x, y: q.y + n.y }) && filled({ x: q.x - n.x, y: q.y - n.y }),
    ).length;
    return (hits * len) / 20 < 1 ? [] : [text(l)];
  });
}

/** Mezera mezi dvěma plochami (mm), která je na výkrese tenčí než čára: krátká čára kolem ní je jen tečka. */
const CRACK = 2;
/** Kratší čára (mm) se posuzuje i proti ploše za skulinou. */
const SHORT = 5;

/**
 * Čáry uvnitř souvislé plochy stejné výplně, i kratší než 5 mm. Záměrné nejsou: obrys trámu a podlahy, hranice desek
 * a střech různých etap. Plocha jiného druhu (vrstvy, šrafa) má jinou výplň.
 */
export function strayLines(m: Model, { fills, lines }: ToneDrawing): string[] {
  const zones = fills.map((f) => {
    const el = m.elements[f.id];
    const own = el?.category === 'beam';
    const floor = el?.category === 'slab' && el.slabFunction === 'floor';
    const xs = f.ring.map((q) => q.x);
    const range = [Math.min(...xs), Math.max(...xs)] as const;
    return { ...f, own, floor, range, phase: el?.category === 'wall' ? null : (el?.status ?? null) };
  });
  const at = (q: Vec2) =>
    zones.filter((z) => q.x >= z.range[0] && q.x <= z.range[1] && pointInPolygon(q, z.ring));
  type Side = ReturnType<typeof at>;
  const joins = (a: Side, b: Side): boolean => {
    const solid = (s: Side) => (s.some((z) => !z.floor) ? s.filter((z) => !z.floor) : s);
    const [x, y] = [solid(a), solid(b)];
    const key = (s: Side, of: (z: Side[number]) => unknown) => [...new Set(s.map(of))].sort().join();
    const wall = [x, y].some((s) => s.some((z) => z.phase === null));
    return (
      ![...a, ...b].some((z) => z.own) &&
      key(x, (z) => z.floor) === key(y, (z) => z.floor) &&
      key(x, (z) => z.tone) === key(y, (z) => z.tone) &&
      (wall || key(x, (z) => z.phase) === key(y, (z) => z.phase))
    );
  };
  return lines.flatMap((l) => {
    const len = length(l);
    if (len < 0.1 || !OUTLINES.has(l.role)) return [];
    const u = { x: -(l.b.y - l.a.y) / len, y: (l.b.x - l.a.x) / len };
    const hits = STEPS.filter((t) => {
      const q = at01(l, t);
      const side = (d: number) => at({ x: q.x + u.x * d, y: q.y + u.y * d });
      const [a, b] = [side(0.4), side(-0.4)];
      if (a.length && b.length) return joins(a, b);
      if (len >= SHORT || (!a.length && !b.length)) return false;
      // Krátká čára na kraji skuliny: za ní hned pokračuje jiná plocha. Hrana samotného trámu je jeho obrys.
      if ([...a, ...b].every((z) => z.own)) return false;
      return side(a.length ? -CRACK : CRACK).length > 0;
    }).length;
    return (hits * len) / 20 < Math.min(1, len / 2) ? [] : [text(l)];
  });
}

/** Leží bod na některé čáře? */
export const onLine = (d: ToneDrawing, q: Vec2, tol = 0.1): boolean =>
  d.lines.some((l) => {
    const len = length(l);
    if (!len) return false;
    const u = { x: (l.b.x - l.a.x) / len, y: (l.b.y - l.a.y) / len };
    const t = (q.x - l.a.x) * u.x + (q.y - l.a.y) * u.y;
    const off = Math.abs((q.x - l.a.x) * u.y - (q.y - l.a.y) * u.x);
    return t > -tol && t < len + tol && off < tol;
  });

/** Čáry kresby `a`, které kresba `b` nemá (bez ohledu na to, po jakých kusech a pod kterým prvkem jsou). */
export const missingLines = (a: ToneDrawing, b: ToneDrawing): string[] =>
  a.lines.filter((l) => length(l) >= 1 && STEPS.some((t) => !onLine(b, at01(l, t), 0.6))).map(text);

/** Zrcadlená kresba podle svislé osy x = 0. */
export const mirrored = (d: ToneDrawing): ToneDrawing => {
  const flip = (q: Vec2): Vec2 => ({ x: -q.x, y: q.y });
  return {
    fills: d.fills.map((f) => ({ ...f, ring: f.ring.map(flip) })),
    lines: d.lines.map((l) => ({ ...l, a: flip(l.a), b: flip(l.b) })),
  };
};

/** Tatáž data s prvky uloženými v opačném pořadí. */
export const reversed = (m: Model): Model => ({
  ...m,
  elements: Object.fromEntries(Object.entries(m.elements).reverse()),
});
