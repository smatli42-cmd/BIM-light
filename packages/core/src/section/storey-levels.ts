// Úrovně podlaží v řezu jako ovladatelné čáry (správa podlaží 2026-12-01, vzor Revit Levels): čára úrovně
// se chytá vlevo u praporku a textu „2.NP +3,000“ (mimo budovu, kde nic jiného není). Tažení mění úroveň
// podlaží (storey.update elevation), dvojklik přejmenuje (storey.update name) – jen příkazy, stejně jako AI.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { levelMarkSize } from '../level-dim/symbol.ts';
import { drawSection } from './draw.ts';
import { LEVEL_LEFT, STOREY_LEVEL_ROLE } from './levels.ts';

export interface StoreyLevelHit {
  readonly storeyId: Id;
  /** Úroveň podlaží (mm nad ±0,000) = výška čáry na výkrese. */
  readonly z: number;
  /** Začátek čáry vlevo (mm výkresu) – kreslení náhledu při tažení. */
  readonly x0: number;
  readonly x1: number;
}

/** Úrovně podlaží, které řez kreslí (čáry přes celý výkres). */
export function sectionStoreyLevels(model: Model, sectionId: Id): StoreyLevelHit[] {
  const out: StoreyLevelHit[] = [];
  for (const p of drawSection(model, sectionId).primitives) {
    if (p.kind !== 'line' || p.source.role !== STOREY_LEVEL_ROLE || !p.source.elementId) continue;
    const [a, b] = p.points;
    if (a && b) out.push({ storeyId: p.source.elementId, z: a.y, x0: a.x, x1: b.x });
  }
  return out;
}

/** Čára úrovně podlaží pod bodem `p` v pásu praporku vlevo (tolerance `tol` v mm výkresu), nebo null. */
export function sectionStoreyLevelAt(
  model: Model,
  sectionId: Id,
  p: Vec2,
  tol: number,
): StoreyLevelHit | null {
  const scale = model.sections[sectionId]?.scale ?? 100;
  const above = Math.max(3 * tol, levelMarkSize(model.display.paperSizes) * scale * 2);
  let best: StoreyLevelHit | null = null;
  for (const l of sectionStoreyLevels(model, sectionId)) {
    const inX = p.x >= l.x0 - tol && p.x <= l.x0 + LEVEL_LEFT * scale;
    // Praporek a text leží nad čarou: pás sahá i kousek nad ni.
    const inZ = p.y >= l.z - tol && p.y <= l.z + above;
    if (inX && inZ && (!best || Math.abs(p.y - l.z) < Math.abs(p.y - best.z))) best = l;
  }
  return best;
}
