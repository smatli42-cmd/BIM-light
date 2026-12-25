// Ochrany a omezení v místě (navrh-situace 6.8, etapa S4): uložení seznamu a jeho vložení na výkres jako výkaz.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SITE_LIMITS_SOURCE } from '../../schedule/source-site-limits.ts';
import { DEFAULT_FILTER, type ScheduleDef } from '../../schedule/types.ts';
import { mergedLimits } from '../../site-plan/limits/list.ts';
import { askedPlace, NO_PLACE } from '../../site-plan/limits/place.ts';
import { LIMIT_KINDS, LIMIT_STATES, type LimitPlace, type LimitRow, type SiteLimits } from '../../site-plan/limits/types.ts'; // prettier-ignore
import { limitsProblem } from '../../site-plan/limits/valid.ts';
import { S } from '../schema.ts';
import { sheetPlace } from '../sheet/place.ts';
import { DAY } from '../terrain/params.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { siteOf } from './backdrops.ts';
import { situationFolder } from './sheet.ts';
import { GROUP } from './view.ts';

const ROW = S.object(
  {
    kind: S.enumOf(
      LIMIT_KINDS,
      'zone = památková zóna nebo rezervace, protection = památkové ochranné pásmo, monument = kulturní památky do 150 m, ' +
        'archaeology = archeologie (ÚAN), radon, boreholes = vrty, tree = památný strom, flood = záplavy, water = ochranné ' +
        'pásmo vodního zdroje, nature = chráněná území, ground = poddolování a sesuv, soil = BPEJ, plan = územní plán',
    ),
    state: S.enumOf(LIMIT_STATES, 'yes = omezení tu je, no = není, info = jen údaj, unknown = nezjištěno'),
    text: { type: 'string', description: 'údaj slovy, např. název zóny' },
    checked: DAY,
    origin: S.enumOf(
      ['service', 'other'],
      'service = odpověď veřejné služby, other = zapsáno ručně (výchozí)',
    ),
    source: { type: 'string', description: 'zdroj ručně zapsaného údaje' },
  },
  ['kind', 'state', 'text', 'checked'],
);
const PLACE = S.object(
  {
    label: { type: 'string', description: 'název místa, např. pozemek 12/3, k. ú. Vzorov' },
    at: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'střed místa [východ, sever] v m S-JTSK (záporné)' },
  },
  ['label', 'at'],
); // prettier-ignore

type RowParams = Omit<LimitRow, 'origin'> & Partial<Pick<LimitRow, 'origin'>>;

export const siteSetLimits = defineCommand<{ rows: RowParams[]; place?: LimitPlace }>({
  name: 'site.setLimits',
  label: 'Ochrany a omezení',
  description:
    'Uloží zjištěné ochrany a omezení v místě stavby; druhy, které nezadáš, zůstanou. Ze služeb je zjistí nástroj mostu ' +
    'site_fetchLimits, ručně zapsaný údaj (origin other, uveď source) služba nepřepíše a state unknown ho smaže. Když ' +
    'služba neodpoví (origin service, state unknown), zůstane na stejném místě starší údaj se svým dnem. Nikdy nepiš no, ' +
    'když to nevíš: chybějící odpověď je unknown. Bez place platí seznam pro řešený pozemek nebo stavbu; seznam jiného ' +
    'místa se nahradí celý.',
  group: GROUP,
  params: S.object({ rows: { type: 'array', items: ROW }, place: PLACE }, ['rows']),
  run(model, p, ctx) {
    const at = p.place ?? askedPlace(model) ?? fail('invalid', NO_PLACE);
    const rows = p.rows.map((r): LimitRow => ({ ...r, origin: r.origin ?? 'other' }));
    const next: SiteLimits = { place: { label: at.label, at: at.at }, rows };
    const bad = limitsProblem(next);
    if (bad) fail('invalid', bad);
    const site = siteOf(model, ctx.newId);
    return { model: { ...model, site: { ...site, limits: mergedLimits(site.limits, next) } } };
  },
});

/** Výkaz ochran: první v projektu, jinak nový. */
function limitsSchedule(m: Model, ctx: CommandContext): { model: Model; id: Id } {
  const own = Object.values(m.schedules).find((d) => d.source === 'site-limits');
  if (own) return { model: m, id: own.id };
  const def: ScheduleDef = {
    id: ctx.newId(),
    name: 'Ochrany a omezení v místě',
    source: 'site-limits',
    fields: SITE_LIMITS_SOURCE.defaultFields ?? [],
    groupBy: [],
    itemize: true,
    sortBy: SITE_LIMITS_SOURCE.defaultSortBy ?? null,
    filter: DEFAULT_FILTER,
    minOpeningArea: 0,
  };
  return { model: { ...m, schedules: { ...m.schedules, [def.id]: def } }, id: def.id };
}

export const situacePlaceLimits = defineCommand<{ sheetId?: Id }>({
  name: 'situace.placeLimits',
  label: 'Vložit ochrany do výkresu',
  description:
    'Vloží seznam ochran a omezení na výkres jako výkaz (zdroj site-limits) i s místem, dnem zjištění, zdroji a větou, že ' +
    'nenahrazuje vyjádření úřadů. Bez sheetId založí nový výkres ve složce Situační výkresy. Seznam na výkrese se mění s ' +
    'projektem.',
  group: GROUP,
  params: S.object({ sheetId: S.id }, []),
  run(model, p, ctx) {
    if (!model.site?.limits) fail('invalid', 'Ochrany zatím nikdo nezjistil (site_fetchLimits nebo site.setLimits)');
    const list = limitsSchedule(model, ctx);
    const source = { kind: 'schedule' as const, id: list.id };
    const folder = p.sheetId ? null : situationFolder(list.model, ctx);
    const target = folder ? { folderId: folder.id } : { sheetId: p.sheetId as Id };
    const done = sheetPlace.run(folder?.model ?? list.model, { ...target, source }, ctx);
    const fresh = list.model === model ? [] : [list.id];
    return { model: done.model, created: [...(done.created ?? []), ...fresh] };
  },
}); // prettier-ignore
