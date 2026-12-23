// Kam patří nová popiska nábytku (zadání uživatele 2026-12-22): kolečko na střed kusu, bez odkazové čáry.
// Kus s popiskou další nedostane – posuzuje se pro každý výkres zvlášť (Revit Tag All: popisky aktivního pohledu).
import type { DraftOwner } from '../drafting/types.ts';
import { ownedBy } from '../drafting/draw.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { sectionLabeling } from '../section/draw.ts';
import { pieceSeen } from '../section-label/section.ts';
import { allFurnitureFacts } from './facts.ts';
import { pieceOutline } from './piece-outline.ts';
import { tagOutside } from './tag.ts';

/** Kusy, které na výkrese `owner` už navázanou popisku mají; bez něj kusy s popiskou v kterémkoli půdorysu. */
export function labeledFurniture(m: Model, owner?: DraftOwner): ReadonlySet<Id> {
  const out = new Set<Id>();
  for (const d of Object.values(m.drafts)) {
    if (owner ? !ownedBy(d, owner) : d.owner.kind !== 'storey') continue;
    if (d.shape.kind === 'label' && d.shape.link) out.add(d.shape.link.elementId);
  }
  return out;
}

/** Střed kolečka po kliknutí do `p`: uvnitř kusu na jeho střed, mimo kus tam, kam se kliklo. */
export function labelCenter(m: Model, id: Id, owner: DraftOwner, p: Vec2): Vec2 {
  const piece = pieceOutline(m, id, owner);
  return piece && !tagOutside(p, piece) ? piece.center : p;
}

/** Kusy nábytku, které řez / pohled opravdu ukazuje (ne za stěnou ani mimo hloubku pohledu). */
export const furnitureInSection = modelMemo(
  (sectionId: Id) => sectionId,
  (m: Model, sectionId: Id): Id[] => {
    const s = m.sections[sectionId];
    if (!s) return [];
    const { sight } = sectionLabeling(m, sectionId);
    return allFurnitureFacts(m).flatMap((f) =>
      sight.has(f.id) && pieceSeen(m, s, f.id, sight) ? [f.id] : [],
    );
  },
);

/** Kus pod bodem výkresu řezu / pohledu (nejmenší obrys vyhraje); null = žádný. */
export function furnitureAtSection(m: Model, sectionId: Id, p: Vec2): Id | null {
  const owner = { kind: 'section', sectionId } as const;
  let best: { id: Id; size: number } | null = null;
  for (const id of furnitureInSection(m, sectionId)) {
    const piece = pieceOutline(m, id, owner);
    if (!piece || tagOutside(p, piece)) continue;
    const xs = piece.outline.map((q) => q.x);
    const ys = piece.outline.map((q) => q.y);
    const size = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (!best || size < best.size) best = { id, size };
  }
  return best?.id ?? null;
}
