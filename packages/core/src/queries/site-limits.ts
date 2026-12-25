// Dotaz na ochrany a omezení v místě (navrh-situace kap. 7, S4).
import { S } from '../commands/schema.ts';
import { LIMIT_DEFS, LIMITS_WARNING, reliabilityOf, sourceName } from '../site-plan/limits/kinds.ts';
import { limitLines, movedNote } from '../site-plan/limits/list.ts';
import { askedPlace } from '../site-plan/limits/place.ts';
import { PLAN_URL } from '../site-plan/limits/services.ts';
import { defineQuery } from './types.ts';

export const siteLimits = defineQuery<Record<string, never>, unknown>({
  name: 'site.limits',
  label: 'Ochrany a omezení',
  description:
    'Ochrany a omezení v místě stavby (památky, archeologie, radon, vrty, stromy, záplavy, vodní zdroje, příroda, ' +
    'poddolování a sesuvy, BPEJ, územní plán): state yes / no / info / unknown, údaj, zdroj, spolehlivost a den zjištění. ' +
    'unknown = nezjištěno, neznamená to, že omezení není. moved = seznam patří k jinému místu, nextPlace = místo, na které se zeptá příští zjištění (obrys v m S-JTSK). planUrl = geoportál, kde ' +
    'uživatel najde územní plán. Seznam nenahrazuje vyjádření úřadů, řekni to i uživateli.',
  group: 'Situace',
  params: S.object({}, []),
  run: (m) => ({
    place: m.site?.limits?.place.label ?? null,
    nextPlace: askedPlace(m),
    moved: movedNote(m),
    warning: LIMITS_WARNING,
    planUrl: PLAN_URL,
    rows: limitLines(m).map(({ kind, state, text, row }) => ({
      kind,
      label: LIMIT_DEFS[kind].label,
      state,
      text,
      source: row ? sourceName(row) : LIMIT_DEFS[kind].source.name,
      reliability: row ? reliabilityOf(row) : '',
      checked: row?.checked ?? null,
      origin: row?.origin ?? null,
    })),
  }),
});
