// Obrys výřezu jako mnohoúhelník (kresba, 3D otvor přes platePieces): obdélník se zaoblenými rohy po 4 úsecích
// na čtvrtoblouk, kruh 32 úseků. Výsledek proti směru hodin v rovině hostitele.
import type { Vec2 } from '../geometry/index.ts';
import type { Cutout } from './types.ts';

const ARC = 4;
const CIRCLE = 32;

function roundedRect(w: number, d: number, r: number): Vec2[] {
  const rr = Math.max(0, Math.min(r, w / 2, d / 2));
  if (rr < 0.5)
    return [
      { x: -w / 2, y: -d / 2 },
      { x: w / 2, y: -d / 2 },
      { x: w / 2, y: d / 2 },
      { x: -w / 2, y: d / 2 },
    ];
  const corners = [
    { c: { x: w / 2 - rr, y: -d / 2 + rr }, a0: -90 },
    { c: { x: w / 2 - rr, y: d / 2 - rr }, a0: 0 },
    { c: { x: -w / 2 + rr, y: d / 2 - rr }, a0: 90 },
    { c: { x: -w / 2 + rr, y: -d / 2 + rr }, a0: 180 },
  ];
  return corners.flatMap(({ c, a0 }) =>
    Array.from({ length: ARC + 1 }, (_, i) => {
      const a = ((a0 + (90 * i) / ARC) * Math.PI) / 180;
      return { x: c.x + rr * Math.cos(a), y: c.y + rr * Math.sin(a) };
    }),
  );
}

const circle = (d: number): Vec2[] =>
  Array.from({ length: CIRCLE }, (_, i) => {
    const a = (2 * Math.PI * i) / CIRCLE;
    return { x: (d / 2) * Math.cos(a), y: (d / 2) * Math.sin(a) };
  });

/** Obrys výřezu v rovině hostitele. */
export function cutoutPolygon(c: Cutout): Vec2[] {
  const local =
    c.shape === 'polygon'
      ? [...(c.points ?? [])]
      : c.shape === 'circle'
        ? circle(c.width)
        : roundedRect(c.width, c.depth, c.radius);
  const a = (c.angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return local.map((p) => ({ x: c.x + p.x * cos - p.y * sin, y: c.y + p.x * sin + p.y * cos }));
}

/** Otvory výřezů hostitele; tvar bez bodů (poškozený soubor) se vynechá. */
export const cutoutHoles = (cs: readonly Cutout[] = []): Vec2[][] =>
  cs.map(cutoutPolygon).filter((p) => p.length >= 3);

/** Popis výřezu do legendy a výpisu („výřez 560 × 490, R10“, „výřez ⌀ 50“). */
export function cutoutLabel(c: Pick<Cutout, 'shape' | 'width' | 'depth' | 'radius' | 'joint'>): string {
  if (c.joint) return `výřez pro sokl ${Math.round(c.width)} × ${Math.round(c.depth)}`;
  if (c.shape === 'circle') return `výřez ⌀ ${Math.round(c.width)}`;
  if (c.shape === 'polygon') return `výřez tvaru ${Math.round(c.width)} × ${Math.round(c.depth)}`;
  const r = c.radius >= 0.5 ? `, R${Math.round(c.radius)}` : '';
  return `výřez ${Math.round(c.width)} × ${Math.round(c.depth)}${r}`;
}

/**
 * Výřez libovolného tvaru z bodů v rovině hostitele: střed = střed obalového obdélníku, body vůči němu
 * proti směru hodin, width / depth = obalový obdélník.
 */
export function polygonCutout(id: string, pts: readonly Vec2[]): Cutout {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const c = { x: r1((x0 + x1) / 2), y: r1((y0 + y1) / 2) };
  const area = pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    return s + p.x * q.y - q.x * p.y;
  }, 0);
  const ccw = area < 0 ? [...pts].reverse() : pts;
  return {
    id,
    shape: 'polygon',
    x: c.x,
    y: c.y,
    width: r1(x1 - x0),
    depth: r1(y1 - y0),
    radius: 0,
    angle: 0,
    points: ccw.map((p) => ({ x: r1(p.x - c.x), y: r1(p.y - c.y) })),
  };
}

/** Další volné id výřezu (v1, v2…). */
export const nextCutoutId = (cs: readonly Pick<Cutout, 'id'>[]) =>
  `v${Math.max(0, ...cs.map((c) => Number(c.id.replace(/^v/, '')) || 0)) + 1}`;
