// Profily projektu, které vlastní šablona používá (navrh-p2b-sablony 9, PS8): vytažený obrys z profilu
// a profil po dráze. Jeden zdroj pro kontrolu celistvosti (schránka přinese profil), mazání profilu a export.
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef, PartShape } from './custom-types.ts';

function shapeProfile(s: PartShape): Id | undefined {
  if (s.kind === 'pathProfile') return s.profileId;
  if (s.kind === 'extrusion' && 'profileId' in s.contour) return s.contour.profileId;
  if (s.kind === 'revolve' && 'profileId' in s.profile) return s.profile.profileId;
  return undefined;
}

const FIELD: Partial<Readonly<Record<PartShape['kind'], string>>> = {
  pathProfile: 'shape.profileId',
  extrusion: 'shape.contour.profileId',
  revolve: 'shape.profile.profileId',
};

/** Odkazy na profily po dílech: cesta pole (pro hlášky) a id profilu. */
export function templateProfileRefs(t: CustomTemplateDef): { field: string; id: Id }[] {
  return t.parts.flatMap((p, i) => {
    const id = shapeProfile(p.shape);
    if (!id) return [];
    return [{ field: `parts[${i}].${FIELD[p.shape.kind] ?? 'shape'}`, id }];
  });
}

/** Id profilů šablony bez opakování. */
export const templateProfileIds = (t: CustomTemplateDef): Id[] => [
  ...new Set(templateProfileRefs(t).map((r) => r.id)),
];

function remapShape(s: PartShape, map: ReadonlyMap<Id, Id>): PartShape {
  const to = (id: Id) => map.get(id) ?? id;
  if (s.kind === 'pathProfile') return { ...s, profileId: to(s.profileId) };
  if (s.kind === 'extrusion' && 'profileId' in s.contour)
    return { ...s, contour: { profileId: to(s.contour.profileId) } };
  if (s.kind === 'revolve' && 'profileId' in s.profile)
    return { ...s, profile: { profileId: to(s.profile.profileId) } };
  return s;
}

/** Šablona s odkazy na profily přepsanými podle `map` (import souboru: id ze souboru → id v projektu). */
export function withProfileIds<T extends CustomTemplateDef>(t: T, map: ReadonlyMap<Id, Id>): T {
  return { ...t, parts: t.parts.map((p) => ({ ...p, shape: remapShape(p.shape, map) })) };
}
