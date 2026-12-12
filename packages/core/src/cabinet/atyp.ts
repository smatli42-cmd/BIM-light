// Pohledy výkresu atypu skříně (návrh nábytku N2a, navrh-nabytek-na-miru 3a, STAV-nabytek 82): půdorys
// oříznutý kolem skříně, pohled A na čelo a svislý řez B středem skříně – uložené pohledy modelu s okolím
// (stěny, podlaha, strop), měřítko 1 : 25 (odpověď uživatele 2026-12-04). Silueta člověka pro měřítko
// (výška 1750 mm) a ustálené poznámky ze vzoru výkresu. Jen geometrie a texty; příkaz commands/cabinet/drawing.ts.
import type { DraftPath } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { SectionRange } from '../section/types.ts';
import { sectionFrame, toFrame } from '../section/frame.ts';
import { cabinetBox, cabinetFrame, toPlan } from './frame.ts';
import type { Cabinet } from './types.ts';

export const ATYP_SCALE = 25;
export const ATYP_FOLDER = 'Atypy';
/** Okraj výřezu půdorysu kolem skříně a přesah čar pohledu / řezu za skříň (mm). */
export const ATYP_MARGIN = 600;
/** Rovina pohledu A před čelem (mm). */
const AHEAD = 900;

/** Ustálené poznámky výkresu atypu (vzor uživatele, navrh-nabytek-na-miru 3a). */
export const ATYP_NOTES: readonly string[] = [
  'Výkres nenahrazuje výrobní dokumentaci dodavatele.',
  'Barevnost, kování a kotvení upřesnit s výrobcem.',
  'Rozměry ověřit na stavbě před výrobou.',
];

/** Rohy skříně v půdorysu. */
function corners(m: Model, c: Cabinet): Vec2[] {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  return [
    toPlan(f, k.x, k.y),
    toPlan(f, k.x + k.dx, k.y),
    toPlan(f, k.x + k.dx, k.y + k.dy),
    toPlan(f, k.x, k.y + k.dy),
  ];
}

/** Výřez půdorysu atypu: obálka skříně + okraj. */
export function atypPlanCrop(m: Model, c: Cabinet): { min: Vec2; max: Vec2 } {
  const ps = corners(m, c);
  const xs = ps.map((p) => p.x);
  const ys = ps.map((p) => p.y);
  return {
    min: { x: Math.min(...xs) - ATYP_MARGIN, y: Math.min(...ys) - ATYP_MARGIN },
    max: { x: Math.max(...xs) + ATYP_MARGIN, y: Math.max(...ys) + ATYP_MARGIN },
  };
}

/** Výškový rozsah pohledu a řezu: podlaží od −300 do stropu podlaží + 300. */
function rangeOf(m: Model, c: Cabinet): SectionRange {
  const st = m.storeys[c.storeyId];
  const z0 = st?.elevation ?? 0;
  return { bottom: z0 - 300, top: z0 + (st?.height ?? 3000) + 300 };
}

export interface AtypShape {
  readonly start: Vec2;
  readonly end: Vec2;
  readonly depth: number;
  readonly direction: 'left';
  readonly range: SectionRange;
}

/** Pohled A: rovina před čelem, díváme se na čelo; hloubka až za záda ke stěně. */
export function atypFrontShape(m: Model, c: Cabinet): AtypShape {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  return {
    start: toPlan(f, k.x - ATYP_MARGIN, k.y - AHEAD),
    end: toPlan(f, k.x + k.dx + ATYP_MARGIN, k.y - AHEAD),
    depth: AHEAD + k.dy + ATYP_MARGIN,
    direction: 'left',
    range: rangeOf(m, c),
  };
}

/** Řez B: svisle středem šířky skříně, díváme se doprava (na pravou polovinu skříně). */
export function atypSectionShape(m: Model, c: Cabinet): AtypShape {
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const x = k.x + k.dx / 2;
  return {
    start: toPlan(f, x, k.y + k.dy + ATYP_MARGIN),
    end: toPlan(f, x, k.y - ATYP_MARGIN),
    depth: k.dx / 2 + 300,
    direction: 'left',
    range: rangeOf(m, c),
  };
}

/** Obrys siluety člověka (stojící postava zepředu, výška 1750, šířka ramen 450) – body (x, výška). */
const FIGURE: readonly (readonly [number, number])[] = [
  [-60, 0],
  [-80, 820],
  [-200, 860],
  [-230, 1300],
  [-215, 1420],
  [-150, 1470],
  [-60, 1480],
  [-55, 1530],
  [-90, 1610],
  [-75, 1710],
  [0, 1750],
  [75, 1710],
  [90, 1610],
  [55, 1530],
  [60, 1480],
  [150, 1470],
  [215, 1420],
  [230, 1300],
  [200, 860],
  [80, 820],
  [60, 0],
  [10, 0],
  [0, 780],
  [-10, 0],
];

/** Silueta v pohledu A vlevo od skříně (x = po výkrese, y = výška nad ±0); `stand` = podlaha. */
export function atypSilhouette(m: Model, c: Cabinet, front: AtypShape): DraftPath {
  const s = sectionFrame({
    points: [front.start, front.end],
    direction: front.direction,
    depth: front.depth,
  });
  const f = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const left = toFrame(s, toPlan(f, k.x, k.y)).u;
  const right = toFrame(s, toPlan(f, k.x + k.dx, k.y)).u;
  const u = Math.min(left, right) - 450;
  const z0 = m.storeys[c.storeyId]?.elevation ?? 0;
  return {
    points: FIGURE.map(([x, y]) => ({ x: u + x, y: z0 + y })),
    bulges: FIGURE.map(() => 0),
    closed: true,
  };
}
