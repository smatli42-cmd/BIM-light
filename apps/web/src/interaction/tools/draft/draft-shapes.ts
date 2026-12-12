// Tvar 2D kresby z kliknutých bodů podle metody (Archicad: Oblouk třemi body / středem, Kružnice středem
// a poloměrem / třemi body, Obdélník dvěma rohy / natočený, Šrafa mnohoúhelníkem / obdélníkem). Jen výpočet.
import { circleCenter, DRAFT_TEXT_HEIGHT, type DraftPath, type DraftShape, type Vec2 } from '@bim-light/core';
import type { DraftDefaults } from '../../../session/draft-defaults.ts';
import type { DraftToolKind } from './draft-kinds.ts';

const ang = (c: Vec2, p: Vec2) => Math.atan2(p.y - c.y, p.x - c.x);
const d2 = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.y - a.y);

/** Kolik bodů metoda potřebuje (řetězová čára a šrafa mnohoúhelníkem = neomezeně, 0). */
export function pointsNeeded(kind: DraftToolKind, d: DraftDefaults): number {
  if (kind === 'text') return 1;
  if (kind === 'line' || kind === 'label') return 2;
  if (kind === 'arc') return 3;
  if (kind === 'circle') return d.circle === 'center' ? 2 : 3;
  if (kind === 'rect') return d.rect === '2pt' ? 2 : 3;
  if (kind === 'hatch') return d.hatch === 'rect' ? 2 : d.hatch === 'rotated' ? 3 : 0;
  return 0;
}

/** Oblouk třemi body: začátek, bod na oblouku, konec (proti směru hodin podle polohy bodu na oblouku). */
function arc3(a: Vec2, b: Vec2, c: Vec2): DraftShape | null {
  const center = circleCenter(a, b, c);
  if (!center) return null;
  const turn = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  const [s, e] = turn > 0 ? [a, c] : [c, a];
  return { kind: 'arc', center, radius: d2(center, a), start: ang(center, s), end: ang(center, e) };
}

/** Obdélník dvěma rohy (osově), nebo natočený: základna a → b, výška k bodu c. */
export function rectPath(a: Vec2, b: Vec2, c?: Vec2): DraftPath | null {
  let pts: Vec2[];
  if (!c) {
    if (Math.abs(b.x - a.x) < 1 || Math.abs(b.y - a.y) < 1) return null;
    pts = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  } else {
    const l = d2(a, b);
    if (l < 1) return null;
    const n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
    const h = (c.x - a.x) * n.x + (c.y - a.y) * n.y;
    if (Math.abs(h) < 1) return null;
    pts = [a, b, { x: b.x + n.x * h, y: b.y + n.y * h }, { x: a.x + n.x * h, y: a.y + n.y * h }];
  }
  return { points: pts, bulges: [0, 0, 0, 0], closed: true };
}

/** Šrafa s obrysem a výchozím nastavením. */
export const hatchShape = (boundary: DraftPath, d: DraftDefaults): DraftShape => ({
  kind: 'hatch',
  boundary,
  holes: [],
  hatchId: d.hatchId,
  hatchPen: d.hatchPen,
  fillColor: d.fillColor,
  outline: d.outline,
});

/** Tvar z pevného počtu bodů (čára, oblouk, kružnice, obdélník, šrafa obdélníkem); null = zatím nejde. */
export function shapeFromPoints(
  kind: DraftToolKind,
  d: DraftDefaults,
  p: readonly Vec2[],
): DraftShape | null {
  const [a, b, c] = p;
  // Text a popiska: text doplní pole po posledním kliku (náhled s „…“).
  if (kind === 'text' && a) return { kind: 'text', at: a, text: '…', height: DRAFT_TEXT_HEIGHT };
  if (!a || !b || d2(a, b) < 1) return null;
  if (kind === 'label') return { kind: 'label', tip: a, elbow: b, text: '…', height: DRAFT_TEXT_HEIGHT };
  if (kind === 'line') return { kind: 'line', a, b };
  if (kind === 'circle' && d.circle === 'center') return { kind: 'circle', center: a, radius: d2(a, b) };
  if (kind === 'rect' || kind === 'hatch') {
    const path = rectPath(a, b, (kind === 'rect' ? d.rect : d.hatch) === 'rotated' ? c : undefined);
    if (!path || ((kind === 'rect' ? d.rect : d.hatch) === 'rotated' && !c)) return null;
    return kind === 'rect' ? { kind: 'polyline', path } : hatchShape(path, d);
  }
  if (!c) return null;
  if (kind === 'circle') {
    const center = circleCenter(a, b, c);
    return center ? { kind: 'circle', center, radius: d2(center, a) } : null;
  }
  if (d.arc === 'center')
    return { kind: 'arc', center: a, radius: d2(a, b), start: ang(a, b), end: ang(a, c) };
  return arc3(a, b, c);
}

/** Náhled rozpracovaného tvaru (např. kružnice třemi body po dvou bodech = úsečka). */
export function partialShape(kind: DraftToolKind, d: DraftDefaults, p: readonly Vec2[]): DraftShape | null {
  const full = shapeFromPoints(kind, d, p);
  if (full) return full;
  const [a, b] = p;
  if (!a || !b || d2(a, b) < 1) return null;
  if (kind === 'arc' && d.arc === 'center') return { kind: 'circle', center: a, radius: d2(a, b) };
  return { kind: 'line', a, b };
}
