// Stínění v pohledu na fasádu a za rovinou řezu (návrh venkovních žaluzií, Kresba a příklad 7): spuštěná žaluzie
// s lamelami, vodicí lišty a přiznaný kastlík v rovině okna (x, z nad spodkem otvoru). Kastlík za obkladem ani pod
// omítkou vidět není. Jen geometrie; čáry a zakrývání dělá section/shading-view.ts.
import type { Vec2 } from '../../geometry/index.ts';
import type { ShadingBox } from './box.ts';
import { RAIL, RAIL_CASE } from './library.ts';
import { blindParts } from './parts.ts';

export interface ShadingFace {
  readonly role: 'box' | 'blind' | 'rail';
  readonly ring: readonly Vec2[];
  /** Lamely jako vodorovné čáry. */
  readonly lines: readonly (readonly Vec2[])[];
}

const rect = (x0: number, x1: number, z0: number, z1: number): Vec2[] => [
  { x: x0, y: z0 },
  { x: x1, y: z0 },
  { x: x1, y: z1 },
  { x: x0, y: z1 },
];

/** Vodicí lišty na šířku [x0, x1]: přiznané před ostěním, zapuštěné v něm, lanko kousek od kraje. */
export function railSpans(b: ShadingBox): readonly (readonly [number, number])[] {
  const [x0, x1] = b.blind;
  if (b.values.rails === 'recessed') {
    const w = RAIL_CASE[0];
    return [
      [x0 - w, x0],
      [x1, x1 + w],
    ];
  }
  const [from, w] = b.values.rails === 'cable' ? [RAIL[0] * 2, 3] : [0, RAIL[0]];
  return [
    [x0 + from, x0 + from + w],
    [x1 - from - w, x1 - from],
  ];
}

/** Šířka lamel mezi lištami. */
export function slatSpan(b: ShadingBox): readonly [number, number] {
  const [left, right] = railSpans(b);
  const inner = b.values.rails === 'surface';
  return [inner && left ? left[1] : b.blind[0], inner && right ? right[0] : b.blind[1]];
}

/** Plochy stínění viděné zvenku; spuštěná žaluzie zakryje okno od kastlíku dolů. */
export function shadingFaces(b: ShadingBox): ShadingFace[] {
  const out: ShadingFace[] = [];
  const add = (role: ShadingFace['role'], ring: Vec2[], lines: Vec2[][] = []) =>
    out.push({ role, ring, lines });
  if (b.mount === 'exposed') add('box', rect(...b.length, b.bottom, b.top));
  const blind = blindParts(b);
  const [x0, x1] = slatSpan(b);
  const low = Math.min(b.bottom, blind?.bottom ?? b.bottom);
  if (blind && b.bottom - low > 0.5) {
    const seen = [...blind.slats, blind.bar.z1].filter((z) => z < b.bottom - 0.5 && z > low + 0.5);
    const line = (z: number): Vec2[] => [
      { x: x0, y: z },
      { x: x1, y: z },
    ];
    add('blind', rect(x0, x1, low, b.bottom), seen.map(line));
  }
  // Zapuštěnou lištu zakrývá ostění; přiznaná je vidět po celé výšce, lanko až pod žaluzií.
  const top = b.values.rails === 'cable' ? low : b.bottom;
  if (b.values.rails !== 'recessed' && top > 0.5)
    for (const [a, c] of railSpans(b)) add('rail', rect(a, c, 0, top));
  return out;
}
