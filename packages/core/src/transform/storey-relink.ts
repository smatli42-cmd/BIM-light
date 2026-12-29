// Kopie na jiném podlaží nesmí zůstat navázaná na prvek původního podlaží (revize 50-1). Které pole je odkaz,
// ví kontrola celistvosti: zeptáme se jí nad modelem bez prvků ostatních podlaží – každý odkaz kopie na ně
// je tam „do prázdna“. Odkaz na prvek zkopírovaný zároveň se přepojí na jeho kopii, volitelná vazba (umístění
// trámu, napojení na střechu, vetknutí schodiště) se zruší, cokoli jiného příkaz odmítne celý.
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems, itemStorey, kindName, updateItems, type ModelItem } from '../rules/items.ts';
import type { CopyMaps } from './types.ts';

/**
 * Vazby, bez kterých prvek obstojí sám (zruší se, když jejich cíl na cílové podlaží nejde). Trám bez svého
 * krovu, stěna bez vikýře a otvor bez schodiště jsou samostatné prvky jako u kopie v projektu (RD-42).
 */
export const OPTIONAL = new Set([
  'place',
  'startCut',
  'endCut',
  'roofAttach',
  'roofBase',
  'front',
  'roofJoin',
  'joinRoof',
  'link',
  'wallId',
  'mount',
  'shared',
  'generator',
]);

type Rec = Record<string, unknown>;

/** Model bez prvků, které patří jinému podlaží než `storeyId` a nejsou to kopie `made` (prvky řezů a budovy zůstanou). */
function withoutOtherStoreys(model: Model, storeyId: Id, made: ReadonlySet<Id>): Model {
  const away = new Map<RecordPart, Set<Id>>();
  for (const it of allItems(model)) {
    const home = itemStorey(model, it);
    if (home === null || home === storeyId || made.has(it.id)) continue;
    const part = CROSS_RULES[it.kind].part;
    away.set(part, (away.get(part) ?? new Set<Id>()).add(it.id));
  }
  const kept = [...away].map(([part, ids]) => [
    part,
    Object.fromEntries(Object.entries(model[part] as Rec).filter(([id]) => !ids.has(id))),
  ]);
  return { ...model, ...Object.fromEntries(kept) };
}

/** Záznam s hodnotou na cestě `a.b[2].c` (cesty polí z kontroly celistvosti). */
export function setPath(rec: unknown, keys: readonly string[], value: unknown): unknown {
  const [key, ...rest] = keys;
  if (key === undefined) return value;
  if (Array.isArray(rec)) return rec.map((x, i) => (String(i) === key ? setPath(x, rest, value) : x));
  const r = (rec ?? {}) as Rec;
  return { ...r, [key]: setPath(r[key], rest, value) };
}

export const keysOf = (field: string): string[] => field.match(/[^.[\]]+/g) ?? [];

export function withoutLink(rec: Rec, key: string, field: string): Rec {
  if (field === key) return { ...rec, [key]: null };
  const { [key]: _dropped, ...rest } = rec;
  return rest;
}

/**
 * Hrany desky bez vazeb na stěny, které se nekopírují (návrh deska-sleduje-stěny 3.2 bod 11): hrana s odkazem
 * `edges[i].link…` se uvolní (oblouk po úsečkách), ostatní zůstanou. Vazbu pak v novém místě určí dotyk.
 */
export function withoutEdgeLinks(rec: Rec, fields: readonly string[]): Rec {
  const away = new Map<string, Set<string>>();
  for (const f of fields) {
    const [, i, , , k] = keysOf(f);
    away.set(i ?? '', (away.get(i ?? '') ?? new Set<string>()).add(k ?? ''));
  }
  type E = { segments?: number; link?: { wallIds: string[] } };
  const edges = (rec['edges'] ?? []) as E[];
  return {
    ...rec,
    edges: edges.flatMap((e, i): E[] => {
      const gone = away.get(String(i));
      if (!gone || !e.link) return [e];
      // Hrana s víc stěnami si nechá ty, které se zkopírovaly (odkaz už je přepojený na kopii).
      const keep = e.link.wallIds.filter((_, k) => !gone.has(String(k)));
      if (keep.length) return [{ ...e, link: { ...e.link, wallIds: keep } }];
      return Array.from({ length: e.segments ?? 1 }, () => ({}));
    }),
  };
}

/** Seznamy hostitelů, ve kterých může cizí položka chybět, když aspoň jedna zbude (šachta, trasa zábradlí). */
const LISTS = new Set(['hostIds', 'segments']);

/** Záznam bez položek seznamu, které vedou na jiné podlaží; seznam jen z cizích položek zůstane. */
function withoutListItems(rec: Rec, fields: readonly string[]): Rec {
  let out = rec;
  for (const key of new Set(fields.map((f) => keysOf(f)[0] as string))) {
    const away = new Set(fields.filter((f) => keysOf(f)[0] === key).map((f) => Number(keysOf(f)[1])));
    const rest = (rec[key] as unknown[]).filter((_, i) => !away.has(i));
    if (rest.length) out = { ...out, [key]: rest };
  }
  return out;
}

const isEdgeField = (field: string) => keysOf(field)[0] === 'edges';

/**
 * Kopie (`created`) na podlaží `storeyId` bez odkazů na prvky jiných podlaží: přepojené na kopie (`maps`),
 * volitelné vazby zrušené. Odkaz, který přepojit ani zrušit nejde, příkaz odmítne – kromě duplikace podlaží
 * (`whole`): uživatel tam nic nevybírá, šachta a zábradlí si nechají jen části na tomto podlaží.
 */
export function relinkToStorey(
  model: Model,
  created: readonly Id[],
  maps: CopyMaps,
  storeyId: Id,
  whole = false,
): Model {
  // Otvory ve stěnách nesou jen mapy (jdou se stěnou).
  const made = new Set([...created, ...maps.flatMap((map) => [...map.values()])]);
  const foreign = checkIntegrity(withoutOtherStoreys(model, storeyId, made), { errorsOnly: true }).filter(
    (i) => i.kind === 'dangling-ref' && made.has(i.id) && i.target,
  );
  if (!foreign.length) return model;
  const mapOf = new Map<Id, ReadonlyMap<Id, Id>>();
  for (const map of maps) for (const copy of map.values()) mapOf.set(copy, map);
  return updateItems(model, new Set(foreign.map((i) => i.id)), (it: ModelItem) => {
    let rec = it.record as unknown as Rec;
    const drop = new Set<string>();
    const edgeFields: string[] = [];
    const listFields: string[] = [];
    for (const i of foreign.filter((x) => x.id === it.id)) {
      const keys = keysOf(i.field);
      const to = mapOf.get(it.id)?.get(i.target?.id ?? '');
      if (to) rec = setPath(rec, keys, to) as Rec;
      else if (isEdgeField(i.field)) edgeFields.push(i.field);
      else if (OPTIONAL.has(keys[0] ?? '')) drop.add(i.field);
      else if (whole) listFields.push(...(LISTS.has(keys[0] ?? '') ? [i.field] : []));
      else
        fail(
          'invalid',
          `${kindName(it.kind)[0]} je na původním podlaží navázán na prvek, který se nekopíruje ` +
            `(pole ${i.field}) – vyber ho také.`,
        );
    }
    for (const field of drop) rec = withoutLink(rec, keysOf(field)[0] as string, field);
    if (edgeFields.length) rec = withoutEdgeLinks(rec, edgeFields);
    if (listFields.length) rec = withoutListItems(rec, listFields);
    return rec as unknown as ModelItem['record'];
  });
}
