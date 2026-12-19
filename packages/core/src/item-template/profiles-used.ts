// Profily projektu, které vlastní šablona používá (navrh-p2b-sablony 9, PS8): vytažený obrys z profilu
// a profil po dráze. Jeden zdroj pro kontrolu celistvosti (schránka přinese profil), mazání profilu a export.
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef, PartShape } from './custom-types.ts';

function shapeProfile(s: PartShape): Id | undefined {
  if (s.kind === 'pathProfile') return s.profileId;
  if (s.kind === 'extrusion' && 'profileId' in s.contour) return s.contour.profileId;
  return undefined;
}

/** Odkazy na profily po dílech: cesta pole (pro hlášky) a id profilu. */
export function templateProfileRefs(t: CustomTemplateDef): { field: string; id: Id }[] {
  return t.parts.flatMap((p, i) => {
    const id = shapeProfile(p.shape);
    if (!id) return [];
    const field = p.shape.kind === 'pathProfile' ? 'shape.profileId' : 'shape.contour.profileId';
    return [{ field: `parts[${i}].${field}`, id }];
  });
}

/** Id profilů šablony bez opakování. */
export const templateProfileIds = (t: CustomTemplateDef): Id[] => [
  ...new Set(templateProfileRefs(t).map((r) => r.id)),
];
