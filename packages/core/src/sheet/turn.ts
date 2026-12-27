// Otočená kresba na listu (připomínka uživatele 2026-12-26; Revit „Rotation on Sheet“): obsah se otočí kolem kotvy
// o násobek 90° proti směru hodin, texty a kóty zůstanou čitelné zdola nebo zprava (ČSN 01 3420).
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import { NUMBER_LEADER } from '../section-dim/draw.ts';
import type { SheetDrawing } from './types.ts';

export const SHEET_TURNS = [0, 90, 180, 270] as const;
export type SheetTurn = (typeof SHEET_TURNS)[number];

type Turned = Pick<SheetDrawing, 'anchor' | 'rotation'>;

/** Vektor otočený o `turn` stupňů proti směru hodin (jen celé čtvrtiny, bez zaokrouhlovacího šumu). */
function turnVec(v: Vec2, turn: SheetTurn): Vec2 {
  if (turn === 90) return { x: -v.y, y: v.x };
  if (turn === 180) return { x: -v.x, y: -v.y };
  return turn === 270 ? { x: v.y, y: -v.x } : v;
}

/** Bod pohledu po otočení kresby kolem kotvy. */
export function turnedPoint(d: Turned, p: Vec2): Vec2 {
  if (!d.rotation) return p;
  const q = turnVec({ x: p.x - d.anchor.x, y: p.y - d.anchor.y }, d.rotation);
  return { x: d.anchor.x + q.x, y: d.anchor.y + q.y };
}

/** Zpět: bod otočené kresby na bod pohledu. */
export const unturnedPoint = (d: Turned, p: Vec2): Vec2 =>
  turnedPoint({ anchor: d.anchor, rotation: ((360 - (d.rotation ?? 0)) % 360) as SheetTurn }, p);

/** Úhel textu do čitelného rozsahu (−90°, 90°]; `flipped` = text se musel převrátit. */
function readable(angle: number): { angle: number; flipped: boolean } {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (a > Math.PI / 2 + 1e-6) return { angle: a - Math.PI, flipped: true };
  return a <= -Math.PI / 2 + 1e-6 ? { angle: a + Math.PI, flipped: true } : { angle: a, flipped: false };
}

type Text = Extract<Primitive, { kind: 'text' }>;
type Line = Extract<Primitive, { kind: 'line' }>;
const FLIP = { left: 'right', right: 'left', center: 'center' } as const;

/** Zrcadlový bod podle přímky a–b. */
function mirrored(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  return { x: 2 * (a.x + dx * t) - p.x, y: 2 * (a.y + dy * t) - p.y };
}

/** Nejdál od své čáry leží číslo zdvižené nad sousedy (section-dim/spread.ts), v násobcích výšky písma. */
const NUMBER_REACH = 4;

/** Číslo kóty převráceného textu patří na druhou stranu kótovací čáry (nad ni, ČSN). */
function overLine(t: Text, lines: readonly Line[], reach: number): Vec2 {
  let best: { at: Vec2; d: number } | null = null;
  for (const l of lines) {
    const [a, b] = [l.points[0], l.points.at(-1)];
    if (!a || !b) continue;
    const along = Math.abs(Math.cos(t.angle) * (b.y - a.y) - Math.sin(t.angle) * (b.x - a.x));
    if (along > 1e-3 * Math.hypot(b.x - a.x, b.y - a.y)) continue;
    const at = mirrored(t.at, a, b);
    const d = Math.hypot(at.x - t.at.x, at.y - t.at.y) / 2;
    if (d <= reach && (!best || d < best.d)) best = { at, d };
  }
  return best?.at ?? t.at;
}

function turnedText(t: Text, scale: number, lines: ReadonlyMap<string, Line[]>): Text {
  const { angle, flipped } = readable(t.angle);
  if (!flipped) return { ...t, angle };
  const own = t.source.role === 'číslo kóty' ? lines.get(t.source.dimensionId ?? '') : undefined;
  return {
    ...t,
    angle,
    at: own ? overLine(t, own, NUMBER_REACH * t.heightMm * scale) : t.at,
    ...(t.align && { align: FLIP[t.align] }),
  };
}

/** Čárka k odsunutému číslu, které se převrátilo na druhou stranu kótovací čáry, jde s ním. */
function turnedLeader(p: Line, axis: Line | undefined, turned: boolean): Line {
  const [a, b] = [axis?.points[0], axis?.points.at(-1)];
  return turned && a && b ? { ...p, points: p.points.map((q) => mirrored(q, a, b)) } : p;
}

function turnedPrimitive(p: Primitive, at: (q: Vec2) => Vec2, rad: number): Primitive {
  if (p.kind === 'line') return { ...p, points: p.points.map(at) };
  if (p.kind === 'text') return { ...p, at: at(p.at), angle: p.angle + rad };
  if (p.kind !== 'hatch') return { ...p, polygon: p.polygon.map(at) };
  const { curves, ...h } = p;
  // Rastr šrafy drží směr k papíru, pás přes vrstvu (izolace) se otočí s vrstvou.
  return { ...h, polygon: p.polygon.map(at), origin: at(p.origin), ...(curves && { curves: curves.map((c) => c.map(at)) }) }; // prettier-ignore
}

const cache = new WeakMap<Drawing, Map<string, Drawing>>();

/** Obsah kresby otočený kolem její kotvy; neotočená kresba vrátí tentýž objekt. */
export function turnedDrawing(d: Turned, content: Drawing): Drawing {
  const turn = d.rotation;
  if (!turn) return content;
  const by = cache.get(content) ?? new Map<string, Drawing>();
  cache.set(content, by);
  const key = `${turn}|${d.anchor.x}|${d.anchor.y}`;
  const old = by.get(key);
  if (old) return old;
  const all = content.primitives.map((p) =>
    turnedPrimitive(p, (q) => turnedPoint(d, q), (turn * Math.PI) / 180),
  );
  const lines = new Map<string, Line[]>();
  for (const p of all)
    if (p.kind === 'line' && p.source.dimensionId && p.source.role === 'kótovací čára')
      lines.set(p.source.dimensionId, [...(lines.get(p.source.dimensionId) ?? []), p]);
  const over = new Set(
    all.flatMap((p) => (p.kind === 'text' && readable(p.angle).flipped ? [p.source.dimensionId ?? ''] : [])),
  );
  const primitives = all.map((p) => {
    if (p.kind === 'text') return turnedText(p, content.scale, lines);
    const id = p.source.dimensionId;
    if (p.kind !== 'line' || p.source.role !== NUMBER_LEADER || !id) return p;
    return turnedLeader(p, lines.get(id)?.[0], over.has(id));
  });
  const out = { ...content, primitives };
  by.clear();
  by.set(key, out);
  return out;
}
