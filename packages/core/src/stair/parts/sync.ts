// Skladba ↔ dosavadní pole typu (K2): kdo čte konstrukci typu (kontrola konzolového, kotvení zábradlí k boční
// schodnici, IFC, zabíhavá ramena, otvor ve stropě – tloušťka desky), dostane hodnoty odvozené ze skladby.
// Skladba je zdroj pravdy; pole `structure`, `slabThickness`, `treads`, `stringers`, `landing` se z ní dopočítají
// při každé změně skladby (příkazy assembly.ts).
import { STAIR_STRUCTURE_NAMES, type StairStructure, type StairType } from '../types.ts';
import { flightBody, isLandingOnly, partsOfKind, type StairAssembly } from './types.ts';

/** Konstrukce odpovídající skladbě (boční schodnice > pod stupni > těleso > jen stupnice = konzolové). */
export function structureOf(asm: StairAssembly): StairStructure {
  const st = partsOfKind(asm.parts, 'stringer');
  if (st.some((s) => s.position === 'side')) return 'stringers';
  if (st.length) return 'carriage';
  if (flightBody(asm.parts)) return 'slab';
  return 'cantilever';
}

/** Typ s poli odvozenými ze skladby (materiál typu = materiál prvního nosného dílu). */
export function syncLegacy(t: StairType, asm: StairAssembly): StairType {
  const body = flightBody(asm.parts);
  const plate = partsOfKind(asm.parts, 'body').find(isLandingOnly);
  const stringer = partsOfKind(asm.parts, 'stringer')[0];
  const tread = partsOfKind(asm.parts, 'tread')[0];
  const riser = partsOfKind(asm.parts, 'riser')[0];
  const bearing = body ?? stringer ?? tread;
  return {
    ...t,
    assembly: asm,
    structure: structureOf(asm),
    slabThickness: (body ?? plate)?.thickness ?? t.slabThickness,
    materialId: bearing?.materialId ?? t.materialId,
    treads: {
      open: !riser,
      thickness: body ? 0 : (tread?.thickness ?? t.treads.thickness),
      nosing: tread?.nosing ?? 0,
      materialId: tread?.materialId ?? null,
    },
    stringers: stringer
      ? {
          layout: stringer.position === 'side' || stringer.count > 1 ? 'sides' : 'center',
          shape: stringer.shape,
          width: stringer.width,
          depth: stringer.depth,
          inset: stringer.offset,
          materialId: stringer.materialId,
        }
      : t.stringers,
    landing: body?.landings || plate ? 'slab' : stringer?.landings ? 'frame' : t.landing,
  };
}

/** Název typu podle skladby / konstrukce a stupně: „Monolitické 170/290“ (mění se s typem, dokud ho uživatel
 * nepřejmenuje). */
export const stairTypeName = (
  t: Pick<StairType, 'riserMax' | 'treadMin' | 'structure' | 'assembly'>,
): string =>
  `${t.assembly?.name ?? STAIR_STRUCTURE_NAMES[t.structure] ?? 'Schodiště'} ${t.riserMax}/${t.treadMin}`;
