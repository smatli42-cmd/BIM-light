// Parametry nové 2D kresby z motoru úprav (ED3 kreslení, ED4 kóty): vlastník plochy a vlastnosti z info boxu
// (stejné jako u nástrojů kreslení – session/draft-defaults.ts), aby AI i myš daly stejný výsledek (základ 6).
import { draftOwnerId, type DraftOwner } from '@bim-light/core';
import { draftDefaults } from '../../../session/draft-defaults.ts';
import type { Session } from '../../../session/session.ts';

/** Klíč vlastníka v parametrech příkazu (storeyId, sectionId, sheetId, titleBlockId, blockId). */
export const ownerParam = (o: DraftOwner): Record<string, string> => ({ [`${o.kind}Id`]: draftOwnerId(o) });

export function newDraftParams(s: Session, owner: DraftOwner, hatch = false): Record<string, unknown> {
  const d = draftDefaults(s);
  const look = { pen: d.pen, lineType: d.lineType, color: d.color };
  if (!hatch) return { ...ownerParam(owner), ...look };
  return { ...ownerParam(owner), ...look, hatchId: d.hatchId, hatchPen: d.hatchPen, fillColor: d.fillColor };
}
