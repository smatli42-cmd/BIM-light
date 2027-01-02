// Příkazy výkazů (základ 8, plán stěn Z8): vytvoř, uprav, smaž definici výkazu. Obsah tabulky se
// nikdy neukládá – počítá se z modelu (dotaz schedule.table).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import { hasStatusFilter } from '../../schedule/source-scope.ts';
import { MAX_CONDITIONS } from '../../schedule/conditions.ts';
import { NO_DIMS, PICTURE_SCALE, pictureSettings } from '../../schedule/picture.ts';
import {
  DEFAULT_FILTER,
  NEW_FILTER,
  JAMB_RULES,
  SCHEDULE_FORMS,
  SCHEDULE_SOURCES,
  type ScheduleDef,
  type ScheduleFilter,
  type SchedulePicture,
  type ScheduleSource,
} from '../../schedule/types.ts';
import { WHEN } from '../label/schema.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { withConditions } from './conditions.ts';

const GROUP = 'Výkazy';
const KEYS: JsonSchema = {
  type: 'array',
  items: { type: 'string' },
  description: 'klíče polí (schedule.fields)',
};
const FILTER: JsonSchema = S.object(
  {
    storeyIds: { type: 'array', items: S.id, description: 'jen tato podlaží (prázdné = všechna)' },
    statuses: {
      type: 'array',
      items: S.enumOf(STATUSES, 'stav'),
      description: 'jen tyto stavy (prázdné = všechny i s bouranými)',
    },
    variants: S.enumOf(['main', 'all'], 'hlavní model, nebo i varianty'),
    onlyUsed: { type: 'boolean', description: 'legenda: jen použité typy' },
    cabinetIds: { type: 'array', items: S.id, description: 'dílce nábytku: jen tyto skříně' },
    roomIds: { type: 'array', items: S.id, description: 'výpis nábytku: jen kusy v těchto místnostech' },
    viewId: { ...S.id, description: 'legenda situace, legenda a výpis podhledů: pohled, ke kterému patří' },
    conditions: {
      type: 'array',
      items: WHEN,
      maxItems: MAX_CONDITIONS,
      description:
        'jen řádky, které splní všechny podmínky, např. [{field: "Tloušťka", op: "greater", value: 200}]; pole zdroje ' +
        'i mimo sloupce, hodnoty v jednotce pole (schedule.values); nahradí dosavadní podmínky, [] = žádné',
    },
  },
  [],
);
const EDITABLE = {
  name: { type: 'string', description: 'název výkazu' },
  fields: KEYS,
  groupBy: KEYS,
  itemize: { type: 'boolean', description: 'každý prvek na řádku (false = jeden řádek za skupinu)' },
  sortBy: { oneOf: [{ type: 'string' }, { type: 'null' }], description: 'řazení ve skupině' },
  filter: FILTER,
  minOpeningArea: S.number('otvory do této plochy (m²) se z ploch neodečítají', { minimum: 0 }),
  jambRule: S.enumOf(
    JAMB_RULES,
    'výkaz povrchů – ostění: deducted = jen u odečtených otvorů, all = vždy, none = nikdy',
  ),
  wastePercent: S.number('výkaz dlaždic – prořez v % pro „Celkem s prořezem“ (výchozí 10)', { minimum: 0 }),
  picture: S.object(
    {
      on: { type: 'boolean', description: 'obrázek zapnout / vypnout' },
      scale: S.number('měřítko všech obrázků výkazu (50 = 1:50)', {
        minimum: PICTURE_SCALE.min,
        maximum: PICTURE_SCALE.max,
      }),
      dims: { type: 'string', description: 'kóty: none / opening (otvor) / frame (rám) / both' },
      side: {
        type: 'string',
        description: 'odkud se kouká: back (okna zvenku) / open (ze strany otevírání)',
      },
    },
    [],
  ),
  form: S.enumOf(
    SCHEDULE_FORMS,
    'podoba: table = tabulka, cards = karty (pole na každý řádek, obrázek nahoře)',
  ),
} as const satisfies Record<string, JsonSchema>;

type Editable = Partial<Omit<ScheduleDef, 'id' | 'source' | 'filter' | 'picture'>> & {
  filter?: Partial<ScheduleFilter>;
  picture?: Partial<SchedulePicture>;
};

/** Obrázek po změně: jen zadané hodnoty; stranu a kóty musí zdroj znát. */
function withPicture(def: ScheduleDef, change: Partial<SchedulePicture> | undefined): ScheduleDef {
  if (!change) return def;
  const source = SCHEDULE_SOURCE_DEFS[def.source];
  const old = pictureSettings(source, def);
  if (!old || !source.picture) return fail('invalid', `Výkaz se zdrojem ${source.label} obrázky nemá`);
  const picture = { ...old, ...change };
  const known = (list: readonly { key: string }[], key: string) => list.some((x) => x.key === key);
  if (picture.dims !== NO_DIMS && !known(source.picture.dims, picture.dims))
    fail('invalid', `Kóty obrázku „${picture.dims}“ zdroj ${def.source} nezná`);
  if (!known(source.picture.sides, picture.side))
    fail('invalid', `Stranu obrázku „${picture.side}“ zdroj ${def.source} nezná`);
  return { ...def, picture };
}

/** Kontrola definice: pole a seskupení musí zdroj znát; název nesmí být prázdný. */
function checked(model: Model, def: ScheduleDef): Model {
  const known = new Set(SCHEDULE_SOURCE_DEFS[def.source].fields.map((f) => f.key));
  const bad = [...def.fields, ...def.groupBy, ...(def.sortBy ? [def.sortBy] : [])].filter(
    (k) => !known.has(k),
  );
  if (bad.length) fail('invalid', `Zdroj ${def.source} nezná pole: ${bad.join(', ')}`);
  if (!def.fields.length) fail('invalid', 'Výkaz musí mít aspoň jeden sloupec');
  if (!def.name.trim()) fail('invalid', 'Název výkazu nesmí být prázdný');
  return { ...model, schedules: { ...model.schedules, [def.id]: def } };
}

/** Zadaný výběr filtru musí v projektu být, jinak by výkaz zůstal potichu prázdný (RD-65). */
function checkFilter(model: Model, f: Partial<ScheduleFilter> | undefined): void {
  const check = (ids: readonly Id[] | undefined, has: Readonly<Record<Id, unknown>>, what: string) => {
    const bad = ids?.filter((id) => !has[id]);
    if (bad?.length)
      fail('not-found', `Filtr výkazu: ${what} ${bad.map((id) => `„${id}“`).join(', ')} neexistuje`);
  };
  check(f?.storeyIds, model.storeys, 'podlaží');
  check(f?.cabinetIds, model.cabinets, 'skříň');
  check(f?.roomIds, model.rooms, 'místnost');
  check(f?.viewId ? [f.viewId] : undefined, model.views, 'pohled');
}

const scheduleOf = (m: Model, id: Id) => m.schedules[id] ?? fail('not-found', `Výkaz ${id} neexistuje`);

export const scheduleCreate = defineCommand<Editable & { source: ScheduleSource; name: string }>({
  name: 'schedule.create',
  label: 'Nový výkaz',
  description:
    'Vytvoří výkaz (tabulku z modelu): zdroj walls (stěny) / wall-layers (vrstvy = materiály) / ' +
    'wall-types (legenda skladeb) / slabs / rooms / coverings (povrchy místností) / tiles (dlaždice ' +
    'ze spárořezu) / stairs / stair-parts / cabinet-parts (dílce nábytku; legenda skříní = groupBy mark, ' +
    'group, legend, thickness, decor, edge a itemize false) / furniture (výpis nábytku: označení, název, rozměry, ' +
    'materiál, podlaží, místnost; filtr roomIds; bez groupBy a itemize sečte stejné kusy podle mark a stavu) / roof-planes (roviny střech: plocha, hlavní plocha, ' +
    'přesah, podbití; covering = plocha krytiny bez části pod vikýřem; m²) / roof-lines (hrany střech pro klempíře: okap, štít, hřeben, nároží, úžlabí, a oplechování atik; prvek, ' +
    'délka m; seskupit kind + element, itemize false) / electro-legend (legenda elektro: skupina, popis, výška, ' +
    'umístění stěna / nábytek, Ks – i přístroje v nábytku) / footings (základy: pasy po částech, deska a štěrk; délka, beton m³, ' +
    'ztracené bednění a bednění boků m², +3,5 % do výkopu zvlášť) / plots (pozemky: vztah ke stavbě, výměra a druh z katastru, ' +
    'čím dotčené, okolí do 20 m; vlastník jen ručně) / ceilings (výpis podhledů: úrovně, čela, kaslíky, LED a zařízení; filter.viewId = pohled na strop; pro rozpočet fields mark, text, level, area, length, count, po místnostech groupBy room) / ceiling-legend (legenda ' +
    'podhledů podle pohledu na strop filter.viewId) / site-legend (legenda situace podle viditelných ' +
    'podkladů, filtr viewId) / site-limits (ochrany a omezení v místě se zdroji a dnem), sloupce, seskupení, řazení, filtr a pravidlo odečtu otvorů. ' +
    'windows (výpis oken i se střešními okny a balkonovými dveřmi) a doors (výpis dveří) mají schéma prvku ' +
    '(picture) a podobu tabulka / karty (form). shading (výpis stínění oken: druh, objednací míra, kastlík, lišty, barva, ovládání; stejné kusy sečte). sanitary (zařizovací předměty): výpis a legenda = fields mark, description, ' +
    'dims, top, connections, room, count (volitelně maker, code), groupBy totéž bez count, itemize false, picture { on: true } ' +
    '= značka. filter.conditions = jen prvky, které splní podmínky (jen dveře s odolností, stěny nad 200 mm, nábytek jedné místnosti). ' +
    'Bez sloupců dostane výchozí sloupce zdroje, bez filter.statuses počítá stávající a nové (bourané ne).',
  group: GROUP,
  params: S.object({ source: S.enumOf(SCHEDULE_SOURCES, 'zdroj řádků'), ...EDITABLE }, ['source', 'name']),
  run(model, p, ctx) {
    checkFilter(model, p.filter);
    const grouped = (p.itemize ? undefined : SCHEDULE_SOURCE_DEFS[p.source].defaultGroupBy) ?? [];
    const fields = p.fields ?? defaultFields(p.source);
    const def: ScheduleDef = {
      id: ctx.newId(),
      name: p.name.trim(),
      source: p.source,
      fields,
      groupBy: p.groupBy ?? [...grouped],
      // Výchozí seskupení zdroje (výpis nábytku) = jeden řádek za skupinu; zadané seskupení po prvcích.
      itemize: p.itemize ?? !(grouped.length && !p.groupBy),
      sortBy: p.sortBy ?? SCHEDULE_SOURCE_DEFS[p.source].defaultSortBy ?? null,
      filter: withConditions(p.source, {
        ...(hasStatusFilter(p.source) ? NEW_FILTER : DEFAULT_FILTER),
        ...p.filter,
      }),
      minOpeningArea: p.minOpeningArea ?? SCHEDULE_SOURCE_DEFS[p.source].defaultMinOpening?.(fields) ?? 0,
      ...(p.jambRule && { jambRule: p.jambRule }),
      ...(p.wastePercent !== undefined && { wastePercent: p.wastePercent }),
      ...(p.form && { form: p.form }),
    };
    // Zdroj s obrázky (okna, dveře) je má v novém výpisu rovnou zapnuté.
    const picture =
      p.picture ?? (SCHEDULE_SOURCE_DEFS[p.source].picture?.defaults.on ? { on: true } : undefined);
    return { model: checked(model, withPicture(def, picture)), created: [def.id] };
  },
});

function defaultFields(source: ScheduleSource): string[] {
  const s = SCHEDULE_SOURCE_DEFS[source];
  return [...(s.defaultFields ?? s.fields.map((f) => f.key))];
}

export const scheduleUpdate = defineCommand<Editable & { scheduleId: Id }>({
  name: 'schedule.update',
  label: 'Upravit výkaz',
  description:
    'Změní definici výkazu (jen zadané): název, sloupce, seskupení, po prvcích / součty skupin, řazení, ' +
    'filtr (podlaží, stavy, varianty, jen použité typy, conditions = podmínky na vlastnosti), mez odečtu otvorů (m²), přičtení ostění, prořez dlaždic (%), ' +
    'obrázek prvku (picture: jen zdroje windows, doors, roof-windows a sanitary) a podobu tabulka / karty (form).',
  group: GROUP,
  params: S.object({ scheduleId: S.id, ...EDITABLE }, ['scheduleId']),
  run(model, { scheduleId, filter, picture, ...rest }) {
    const old = scheduleOf(model, scheduleId);
    checkFilter(model, filter);
    const next = { ...old.filter, ...filter };
    const def: ScheduleDef = {
      ...old,
      ...rest,
      filter: filter?.conditions ? withConditions(old.source, next) : next,
    };
    return { model: checked(model, withPicture(def, picture)) };
  },
});

export const scheduleDelete = defineCommand<{ scheduleId: Id }>({
  name: 'schedule.delete',
  label: 'Smazat výkaz',
  description: 'Smaže definici výkazu (tabulku). Model ani prvky se nemění; jde vrátit přes Zpět.',
  group: GROUP,
  params: S.object({ scheduleId: S.id }, ['scheduleId']),
  run(model, p) {
    scheduleOf(model, p.scheduleId);
    const { [p.scheduleId]: _gone, ...schedules } = model.schedules;
    return { model: { ...model, schedules } };
  },
});
