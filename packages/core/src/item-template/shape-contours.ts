// Všechny obrysy tvaru dílu na jednom místě (navrh-3d-tvary T3): vytažení, profil rotace, obrysy přechodu a obrys
// uvnitř odsazení. Kontrola profilů, export šablony i obrys z výkresu ($sheet) je projdou stejně.
import type { ContourSrc, PartShape } from './custom-types.ts';

type Fn = (c: ContourSrc, path: string) => ContourSrc;

function inner(c: ContourSrc, path: string, fn: Fn): ContourSrc {
  if (!c || typeof c !== 'object' || !('offset' in c)) return fn(c, path);
  const offset = inner(c.offset, `${path}.offset`, fn);
  return offset === c.offset ? c : { ...c, offset };
}

function inSections<S extends { readonly contour?: ContourSrc }>(
  list: readonly S[],
  path: string,
  fn: Fn,
): readonly S[] {
  if (!Array.isArray(list)) return list;
  const out = list.map((s: S, i) => {
    if (!s?.contour) return s;
    const contour = inner(s.contour, `${path}[${i}].contour`, fn);
    return contour === s.contour ? s : { ...s, contour };
  });
  return out.some((s, i) => s !== list[i]) ? out : list;
}

/** Tvar s obrysy převedenými funkcí `fn` (cesta od tvaru, např. `sections[1].contour`); beze změny = týž objekt. */
export function mapContours(s: PartShape, fn: Fn): PartShape {
  if (s?.kind === 'extrusion') {
    const contour = inner(s.contour, 'contour', fn);
    return contour === s.contour ? s : { ...s, contour };
  }
  if (s?.kind === 'revolve') {
    const profile = inner(s.profile, 'profile', fn);
    return profile === s.profile ? s : { ...s, profile };
  }
  if (s?.kind === 'sweep') {
    const sections = inSections(s.sections, 'sections', fn);
    return sections === s.sections ? s : { ...s, sections };
  }
  if (s?.kind !== 'loft') return s;
  const sections = inSections(s.sections, 'sections', fn);
  const own = s.hollow && inSections(s.hollow.sections, 'hollow.sections', fn);
  if (sections === s.sections && own === s.hollow?.sections) return s;
  return { ...s, sections, ...(s.hollow && own && { hollow: { ...s.hollow, sections: own } }) };
}
