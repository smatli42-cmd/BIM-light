// Kóty navázané na 2D kresbu, jejichž úsek nebo bod už neexistuje (smazaná čára, oříznutí změnilo počet
// úseků), se smažou – v půdorysu jako kóty na hrany smazané desky (pruneOutlineDimensions), v řezu výškové
// kóty a kóty v řezu na body kresby řezu, pomocné kóty razítka.
import { pruneOutlineDimensions } from '../../dimension/outline-ref.ts';
import { detachDims } from '../../drafting/dim2d-live.ts';
import type { OutlineRef } from '../../dimension/types.ts';
import type { Id } from '../../ids/index.ts';
import type { LevelRef } from '../../level-dim/types.ts';
import { draftPoint } from '../../level-dim/value.ts';
import type { Model } from '../../model/types.ts';
import { omitIds } from '../../model/update.ts';
import { pruneBlockDims } from '../../sheet/block-dims.ts';
import type { SectionDimRef } from '../../section-dim/types.ts';
import { fail } from '../types.ts';

/** Odkaz na bod 2D kresby, který už neexistuje. */
function lost(m: Model, r: LevelRef | SectionDimRef): boolean {
  if (r.kind === 'draft') return !draftPoint(m, r.draftId, r.vertex);
  return r.kind === 'side' && r.side === 'draft' && !draftPoint(m, r.elementId, r.vertex ?? 0);
}

const keep = <T>(rec: Readonly<Record<string, T>>, ok: (x: T) => boolean) =>
  Object.fromEntries(Object.entries(rec).filter(([, x]) => ok(x)));

export function pruneDraftDims(model: Model): Model {
  // Přečíslovanou hranu kresby, která dál existuje, najde navázaný přepočet (dimension/outline-follow.ts).
  const alive = (r: OutlineRef) => r.outline === 'draft' && !!model.drafts[r.ownerId];
  const m = pruneBlockDims(pruneOutlineDimensions(model, alive));
  return {
    ...m,
    levelDims: keep(m.levelDims, (d) => !lost(m, d.ref)),
    sectionDims: keep(m.sectionDims, (d) => !lost(m, d.a) && !lost(m, d.b)),
  };
}

/** Smaže 2D kresbu: zamčenou odmítne, kóty 2D na ni navázané odpojí a ostatní kóty na ni uklidí. */
export function deleteDrafts(model: Model, ids: readonly Id[]): Model {
  if (!ids.length) return model;
  if (ids.some((id) => model.drafts[id]?.locked)) fail('lock-violation', '2D kresba je zamčená');
  const kept = detachDims(model, ids);
  return pruneDraftDims({ ...kept, drafts: omitIds(kept.drafts, ids) });
}
