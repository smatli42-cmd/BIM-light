// Komu patří úseky společné čáry (skrýt čáru, rozhodl Code 2). Obrys napojených stěn se kreslí jednou čarou přes
// všechny a primitivum nese jen první z nich. Skutečné vlastníky drží vedlejší tabulka podle zdroje čáry: kresba
// ani její otisk se tím nemění a tabulka platí i pro čáru později rozdělenou (zdroj se s ní nese dál).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { PrimitiveSource } from './primitives.ts';

/** Úsek čáry a prvky, na jejichž hraně leží (na spáře dva). */
export interface OwnedEdge {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly elementIds: readonly Id[];
}

const OWNERS = new WeakMap<PrimitiveSource, readonly OwnedEdge[]>();

/** Zapíše vlastníky úseků, jen když čára patří víc prvkům než tomu ve zdroji. */
export function setEdgeOwners(source: PrimitiveSource, edges: readonly OwnedEdge[]): void {
  const single = edges.every((e) => e.elementIds.length === 1 && e.elementIds[0] === source.elementId);
  if (!single) OWNERS.set(source, edges);
}

/** Vlastníci úseků; null = celá čára patří prvku ze zdroje. */
export const edgeOwners = (source: PrimitiveSource): readonly OwnedEdge[] | null =>
  OWNERS.get(source) ?? null;
