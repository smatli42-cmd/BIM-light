// Kóty navázané na 2D kresbu, jejichž úsek nebo bod už neexistuje (smazaná čára, oříznutí změnilo počet
// úseků), se smažou – v půdorysu jako kóty na hrany smazané desky (pruneOutlineDimensions), v řezu výškové
// kóty a kóty v řezu na body kresby řezu, pomocné kóty razítka.
import { pruneOutlineDimensions } from '../../dimension/outline-ref.ts';
import type { LevelRef } from '../../level-dim/types.ts';
import { draftPoint } from '../../level-dim/value.ts';
import type { Model } from '../../model/types.ts';
import { pruneBlockDims } from '../../sheet/block-dims.ts';
import type { SectionDimRef } from '../../section-dim/types.ts';

/** Odkaz na bod 2D kresby, který už neexistuje. */
function lost(m: Model, r: LevelRef | SectionDimRef): boolean {
  if (r.kind === 'draft') return !draftPoint(m, r.draftId, r.vertex);
  return r.kind === 'side' && r.side === 'draft' && !draftPoint(m, r.elementId, r.vertex ?? 0);
}

const keep = <T>(rec: Readonly<Record<string, T>>, ok: (x: T) => boolean) =>
  Object.fromEntries(Object.entries(rec).filter(([, x]) => ok(x)));

export function pruneDraftDims(model: Model): Model {
  const m = pruneBlockDims(pruneOutlineDimensions(model));
  return {
    ...m,
    levelDims: keep(m.levelDims, (d) => !lost(m, d.ref)),
    sectionDims: keep(m.sectionDims, (d) => !lost(m, d.a) && !lost(m, d.b)),
  };
}
