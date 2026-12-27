// Řady označení řezů podle účelu (pokyn uživatele 2026-12-13): stavební řezy jdou A, B, C… bez ohledu na
// řezy nábytku, nábytek N1, N2…, zařizovací předměty Z1, Z2…; pohledy (fasády) 1, 2, 3…. Duplicita v rámci
// jedné řady je hláška, ne zákaz (Revit i Archicad dovolí přepsat označení ručně).
import type { Model } from '../model/types.ts';
import type { SectionPurpose } from '../style/types.ts';
import { nextElevationMark, nextSectionMark, type Section, type SectionKind } from './types.ts';

/** Předpona řady podle účelu; stavební řezy mají písmena. */
export const PURPOSE_MARK_PREFIX: Record<Exclude<SectionPurpose, 'building'>, string> = {
  furniture: 'N',
  fixtures: 'Z',
};

/** Do které řady označení řez patří: druh + účel (pohledy mají jednu řadu). */
const seriesOf = (s: Pick<Section, 'kind' | 'purpose'>): string =>
  s.kind === 'elevation' ? 'elevation' : (s.purpose ?? 'building');

/** Označení použitá v řadě (bez řezu `exceptId`). */
function usedInSeries(m: Model, kind: SectionKind, purpose: SectionPurpose, exceptId?: string): string[] {
  const series = seriesOf({ kind, purpose });
  return Object.values(m.sections)
    .filter((s) => s.id !== exceptId && !s.piece && !s.ceilingDetail && seriesOf(s) === series)
    .map((s) => s.mark);
}

/** Další volné označení řady: A, B… / N1, N2… / Z1, Z2… / 1, 2…. */
export function nextMarkFor(
  m: Model,
  kind: SectionKind,
  purpose: SectionPurpose = 'building',
  exceptId?: string,
): string {
  const used = usedInSeries(m, kind, purpose, exceptId);
  if (kind === 'elevation') return nextElevationMark(used);
  if (purpose === 'building') return nextSectionMark(used);
  const prefix = PURPOSE_MARK_PREFIX[purpose];
  for (let i = 1; ; i++) if (!used.includes(`${prefix}${i}`)) return `${prefix}${i}`;
}

/** Jiné řezy téže řady se stejným označením (pro hlášku „označení už má…“). */
export function duplicateMarks(m: Model, s: Section): Section[] {
  const series = seriesOf(s);
  return Object.values(m.sections).filter(
    (x) =>
      x.id !== s.id &&
      x.piece?.drawingId === s.piece?.drawingId &&
      seriesOf(x) === series &&
      x.mark === s.mark,
  );
}

/** Výchozí název řezu podle označení („Řez A“). */
export const sectionNameOf = (mark: string): string => `Řez ${mark}`;

/** Nové označení řezu; výchozí název („Řez A“) jde s ním, vlastní název zůstane. */
export function withMark(s: Section, mark: string): Section {
  const name = s.kind === 'section' && s.name === sectionNameOf(s.mark) ? sectionNameOf(mark) : s.name;
  return { ...s, mark, name };
}
