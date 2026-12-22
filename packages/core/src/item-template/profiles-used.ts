// Profily projektu, které vlastní šablona používá (navrh-p2b-sablony 9, PS8): obrysy tvarů z profilu
// a profil po dráze. Jeden zdroj pro kontrolu celistvosti (schránka přinese profil), mazání profilu a export.
import type { Id } from '../ids/index.ts';
import type { CustomTemplateDef, PartShape } from './custom-types.ts';
import { mapContours } from './shape-contours.ts';

/** Odkazy na profily po dílech: cesta pole (pro hlášky) a id profilu. */
export function templateProfileRefs(t: CustomTemplateDef): { field: string; id: Id }[] {
  return t.parts.flatMap((p, i) => {
    const at = `parts[${i}].shape`;
    if (p.shape.kind === 'pathProfile') return [{ field: `${at}.profileId`, id: p.shape.profileId }];
    const out: { field: string; id: Id }[] = [];
    mapContours(p.shape, (c, path) => {
      if ('profileId' in c) out.push({ field: `${at}.${path}.profileId`, id: c.profileId });
      return c;
    });
    return out;
  });
}

/** Id profilů šablony bez opakování. */
export const templateProfileIds = (t: CustomTemplateDef): Id[] => [
  ...new Set(templateProfileRefs(t).map((r) => r.id)),
];

function remapShape(s: PartShape, map: ReadonlyMap<Id, Id>): PartShape {
  const to = (id: Id) => map.get(id) ?? id;
  if (s.kind === 'pathProfile') return { ...s, profileId: to(s.profileId) };
  return mapContours(s, (c) => ('profileId' in c ? { profileId: to(c.profileId) } : c));
}

/** Šablona s odkazy na profily přepsanými podle `map` (import souboru: id ze souboru → id v projektu). */
export function withProfileIds<T extends CustomTemplateDef>(t: T, map: ReadonlyMap<Id, Id>): T {
  return { ...t, parts: t.parts.map((p) => ({ ...p, shape: remapShape(p.shape, map) })) };
}
