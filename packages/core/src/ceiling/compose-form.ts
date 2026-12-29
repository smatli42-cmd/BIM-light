// Úrovně hotového podhledu ve tvaru parametru levels příkazu ceiling.compose: co ceiling.context přečte, jde poslat
// zpátky beze změny.
import type { Model } from '../model/types.ts';
import { ownEdges } from './describe.ts';
import { edgeRows, type EdgeSummary } from './edge-rows.ts';
import type { CeilingSolved } from './solve.ts';
import type { CeilingLevel } from './types.ts';

const heightOf = ({ height: h }: CeilingLevel) =>
  h.from === 'slab' ? { drop: h.value } : { clearHeight: h.value };

function shapeOf({ shape }: CeilingLevel) {
  if (shape.kind === 'band') return { width: shape.width };
  const { points, bulges, radius } = shape;
  return { points, ...(bulges && { bulges }), ...(radius && { radius }) };
}

/** Tvar hrany, jen když ho má úroveň dokola celá; různé strany popis nezjednodušuje. */
function edgeOf(m: Model, rows: readonly EdgeSummary[], id: string) {
  const [first, ...rest] = ownEdges(rows, id);
  if (!first || first.type.kind === 'straight' || rest.some((e) => e.type.id !== first.type.id)) return {};
  return { edge: m.ceilingEdgeTypes[first.type.id] ? first.type.id : first.type.kind };
}

export function composeLevels(m: Model, s: CeilingSolved) {
  const rows = edgeRows(m, s);
  return (s.ceiling.levels ?? []).map((l) => ({
    ...{ id: l.id, kind: l.kind, name: l.name, ...shapeOf(l), ...heightOf(l) },
    ...(l.typeId && { typeId: l.typeId }),
    ...edgeOf(m, rows, l.id),
  }));
}
