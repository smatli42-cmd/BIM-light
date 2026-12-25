// Přípojky v situaci (navrh-situace 4.3, maketa SI1): pás ochranného pásma, čára s bílým lemem a kroužek napojení na řad.
import { unionRings } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { NetworkLayer, SiteUtility } from '../terrain/types.ts';
import { faded, netAreas, numberOption, seeThrough, type SiteCtx } from './draw-context.ts';
import { toPlan } from './frame.ts';
import { siteHouse } from './house.ts';
import type { Backdrop } from './types.ts';
import { bandHalf } from './zones.ts';

export const UTILITY_ITEM = {
  power: 'site.linePower',
  telecom: 'site.lineTelecom',
  water: 'site.lineWater',
  sewer: 'site.lineSewer',
  gas: 'site.lineGas',
  heat: 'site.lineHeat',
} as const satisfies Record<NetworkLayer, string>;

export const UTILITY_ROLE = { line: 'přípojka', casing: 'lem přípojky', zone: 'ochranné pásmo', end: 'napojení na řad' } as const; // prettier-ignore

/** Poloměr kroužku napojení na papíře (mm). */
const RING = 1.5;

const circle = (c: Vec2, r: number, n = 20): Vec2[] =>
  Array.from({ length: n }, (_, i) =>
    vec(c.x + r * Math.cos((i * 2 * Math.PI) / n), c.y + r * Math.sin((i * 2 * Math.PI) / n)),
  );

/** Pás šířky `half` na obě strany trasy: na koncích rovný, v lomech zaoblený. */
export function zoneBand(points: readonly Vec2[], half: number): (readonly Vec2[])[] {
  const strips = points.slice(1).flatMap((b, i): Vec2[][] => {
    const a = points[i] as Vec2;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (!l) return [];
    const [nx, ny] = [(-(b.y - a.y) / l) * half, ((b.x - a.x) / l) * half];
    return [[vec(a.x + nx, a.y + ny), vec(a.x - nx, a.y - ny), vec(b.x - nx, b.y - ny), vec(b.x + nx, b.y + ny)]];
  }); // prettier-ignore
  if (strips.length < 2) return strips;
  const bends = points.slice(1, -1).map((p) => circle(p, half, 24));
  return unionRings([...strips, ...bends]).flatMap((p) => netAreas([p.outer, ...p.holes]));
}

const route = ({ g }: Pick<SiteCtx, 'g'>, u: SiteUtility): Vec2[] => u.points.map((p) => toPlan(g, p));

/** Ochranná pásma všech přípojek. */
export function zones(c: SiteCtx, b: Backdrop): Primitive[] {
  return (c.m.site?.utilities ?? []).flatMap((u) => {
    const item = c.gx.item(UTILITY_ITEM[u.kind]);
    const half = bandHalf(u) * 1000;
    if (!item || !half) return [];
    const transparency = seeThrough(numberOption(item, 'cover', 16), b.strength);
    return zoneBand(route(c, u), half).map((polygon): Primitive => ({
      kind: 'fill',
      polygon,
      color: item.stroke.color,
      transparency,
      source: { elementId: u.id, role: UTILITY_ROLE.zone },
    }));
  });
}

/** Konec napojený na řad: ten dál od stavby; bez stavby poslední bod trasy. */
export function mainEnd(points: readonly Vec2[], house: readonly Vec2[]): Vec2 | undefined {
  const [a, b] = [points[0], points.at(-1)];
  if (!a || !b || !house.length) return b;
  const far = (p: Vec2) => Math.min(...house.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
  return far(a) > far(b) ? a : b;
}

/** Přípojky: lem, čára a kroužek na řadu. */
export function utilities(c: SiteCtx, b: Backdrop): Primitive[] {
  const casing = c.gx.item('site.lineCasing')?.stroke;
  const paper = c.gx.item('site.numberPad')?.stroke.color;
  const house = siteHouse(c.m, c.g)?.outlines.flat() ?? [];
  return (c.m.site?.utilities ?? []).flatMap((u): Primitive[] => {
    const own = c.gx.item(UTILITY_ITEM[u.kind])?.stroke;
    if (!own) return [];
    const stroke = faded(own, b.strength);
    const points = route(c, u);
    const source = (role: string) => ({ elementId: u.id, role });
    const end = mainEnd(points, house);
    const ring = end && circle(end, RING * c.view.scale);
    return [
      ...(casing ? [{ kind: 'line' as const, points, closed: false, stroke: casing, source: source(UTILITY_ROLE.casing) }] : []),
      { kind: 'line', points, closed: false, stroke, source: source(UTILITY_ROLE.line) },
      ...(ring && paper ? [{ kind: 'fill' as const, polygon: ring, color: paper, transparency: 0, source: source(UTILITY_ROLE.end) }] : []),
      ...(ring ? [{ kind: 'line' as const, points: ring, closed: true, stroke: { ...stroke, lineType: 'solid' as const }, source: source(UTILITY_ROLE.end) }] : []),
    ];
  }); // prettier-ignore
}
