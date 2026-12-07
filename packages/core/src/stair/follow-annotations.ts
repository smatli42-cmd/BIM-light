// Anotace navázané na schodiště po příkazu (K5, základ 4, 28): kóty na hrany schodiště a výškové kóty podest
// (v půdorysu i v řezu) jdou se schodištěm samy, protože se počítají z modelu. Když hrana nebo podesta zmizí
// (smazané schodiště, ubraná zóna, podesta změněná na rameno), anotace se smaže – jako kóta na hranu smazané
// desky (pruneOutlineDimensions). Zamčené se mažou také: odkaz už nemá na co ukazovat.
import { isOutlineRef, type DimRef, type OutlineRef } from '../dimension/types.ts';
import { pruneOutlineDimensions } from '../dimension/outline-ref.ts';
import type { LevelRef } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { SectionDimRef } from '../section-dim/types.ts';
import { stairDimEdgesKnown } from './dim-edges.ts';

const badLevel = (m: Model, r: LevelRef | SectionDimRef) =>
  r.kind === 'stair' && m.stairs?.[r.stairId]?.footprint[r.zone]?.kind !== 'landing';

const keep = <T extends { readonly id: string }>(
  rec: Readonly<Record<string, T>>,
  bad: (x: T) => boolean,
) => {
  const gone = Object.values(rec).filter(bad);
  return gone.length ? Object.fromEntries(Object.entries(rec).filter(([, x]) => !bad(x))) : rec;
};

const stairRef = (r: DimRef) => isOutlineRef(r) && r.outline === 'stair';

/** Smaže anotace, jejichž hrana nebo podesta schodiště už neexistuje. */
export function pruneStairAnnotations(m: Model): Model {
  const dims = Object.values(m.dimensions).some(
    (d) => (d.kind === 'linear' && d.refs.some(stairRef)) || (d.kind === 'length' && stairRef(d.ref)),
  );
  // Schodiště, které teď nejde postavit, hrany podest nezná – jeho kóty zůstanou (oprava nebo Undo je vrátí).
  const unknown = (r: OutlineRef) => {
    const st = r.outline === 'stair' ? m.stairs?.[r.ownerId] : undefined;
    return !!st && !stairDimEdgesKnown(m, st);
  };
  const out = dims ? pruneOutlineDimensions(m, unknown) : m;
  const levelDims = keep(out.levelDims, (d) => badLevel(out, d.ref));
  const planLevelDims = keep(out.planLevelDims, (d) => badLevel(out, d.ref));
  const sectionDims = keep(out.sectionDims, (d) => badLevel(out, d.a) || badLevel(out, d.b));
  if (levelDims === out.levelDims && planLevelDims === out.planLevelDims && sectionDims === out.sectionDims)
    return out;
  return { ...out, levelDims, planLevelDims, sectionDims };
}
