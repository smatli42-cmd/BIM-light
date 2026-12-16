// Profil a jeho blok v Editoru 2D (ED5, STAV-editor-2d Rozhodl Code 45–47): kreslený profil se kreslí v bloku
// účelu Profil; kontrola obrysu čte kresbu bloku živě, obrys profilu se uloží až při Použít (profile.apply).
// Opačný směr: obrys (šablona, parametrický tvar, AI) jako tvary kresby bloku.
import type { DraftShape } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';
import { contourRings } from './contour.ts';
import { contourFromDrafts, type ContourResult } from './from-drafts.ts';
import type { Contour, ProfileDef } from './types.ts';

/** Profil, který se kreslí v bloku `blockId`; null = blok není profil. */
export function profileOfBlock(m: Model, blockId: Id): ProfileDef | null {
  for (const p of Object.values(m.profiles ?? {}))
    if (p.shape.kind === 'drawn' && p.shape.blockId === blockId) return p;
  return null;
}

/** Kontrola obrysu z aktuální kresby bloku profilu (živě, nic neukládá). */
export function profileCheck(m: Model, p: ProfileDef): ContourResult | null {
  if (p.shape.kind !== 'drawn') return null;
  return contourFromDrafts(paperDrafts(m, 'block', p.shape.blockId));
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** Kruh obrysu jako tvar kresby: celý kruh = kružnice (kóta průměru, ED4), jinak uzavřená křivka. */
export function ringShape(r: Contour): DraftShape {
  const [a, b] = r.points;
  if (a && b && r.points.length === 2 && Math.abs(Math.abs(r.bulges[0] ?? 0) - 1) < 1e-9) {
    const center = { x: round((a.x + b.x) / 2), y: round((a.y + b.y) / 2) };
    return { kind: 'circle', center, radius: round(Math.hypot(a.x - b.x, a.y - b.y) / 2) };
  }
  return {
    kind: 'polyline',
    path: { points: r.points, bulges: r.points.map((_, i) => r.bulges[i] ?? 0), closed: true },
  };
}

/** Obrys s otvory jako tvary kresby bloku. */
export const contourShapes = (c: Contour): DraftShape[] => contourRings(c).map(ringShape);
