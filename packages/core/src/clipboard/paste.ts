// Vložení balíčku schránky do projektu (docs/STAV-kopie-mezi-projekty.md). Definice se napárují nebo přidají
// (definitions.ts), prvky balíčku se dočasně vloží na kopii svých podlaží v oddělené budově a odtud je přenese
// stejná cesta jako vložení ze schránky na jiné podlaží (selection.copy se storeyId, revize 50-1): výšky vůči
// podlaží, číslo místnosti cílového podlaží, napojení stěn na volné konce, nové instance skupin. Dočasné prvky
// pak zmizí – v projektu zůstanou jen kopie s novými id. Jeden příkaz = jeden krok Zpět.
import { withKnownOpeningTypes } from '../commands/label/opening-type.ts';
import { withKnownLabelTypes } from '../commands/label/piece-type.ts';
import { renumberCopies } from '../furniture/marks.ts';
import { copyWithGroups } from '../commands/edit/move-copy.ts';
import { fail, type CommandContext } from '../commands/types.ts';
import type { GroupCopyMode } from '../group/regroup.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { RecordPart } from '../integrity/names.ts';
import type { Footing } from '../footing/types.ts';
import type { Model } from '../model/types.ts';
import { allTags, roofTags, keepTags } from '../window/tags.ts';
import { allItems, itemStorey, ITEM_PARTS } from '../rules/items.ts';
import type { SelectionIds, Vec3 } from '../transform/types.ts';
import { importPackage, withoutDefinitionDrafts } from './drawings.ts';
import { idMap, remapIds } from './remap.ts';
import { withCopiedWallTags } from './wall-tags.ts';
import type { ClipPackage, DefinitionUse } from './types.ts';

type Recs = Record<Id, unknown>;
const STRUCTURE: readonly RecordPart[] = [
  ...ITEM_PARTS,
  'storeys',
  'buildings',
  'relations',
  'furnitureAssemblies',
];

export interface PasteOptions {
  /** Cílové podlaží (aktivní pohled). */
  readonly storeyId: Id;
  /** Posun od polohy v balíčku (místo vložení − základní bod). */
  readonly vector: Vec3;
  readonly groups?: GroupCopyMode;
  /** Nevynechávat skříň celou nad střechou (knihovna atypů odmítne celou položku sama). */
  readonly keepHidden?: boolean;
}

export interface PasteResult {
  readonly model: Model;
  readonly created: Id[];
  readonly uses: readonly DefinitionUse[];
  /** Upozornění (skříň vynechaná nad střechou). */
  readonly notes?: readonly string[];
  /** Id prvku v balíčku → id jeho kopie v projektu (knihovna Moje atypy přepojí sestavu). */
  readonly copies: ReadonlyMap<Id, Id>;
}

/** Cílový model s dočasně vloženými prvky balíčku (nová id, vlastní budova a podlaží). */
function withTemporary(m: Model, pkg: Model, defMap: ReadonlyMap<Id, Id>, ctx: CommandContext) {
  const fresh = new Map<Id, Id>();
  for (const part of STRUCTURE) for (const id of Object.keys(pkg[part])) fresh.set(id, ctx.newId());
  const items = idMap(fresh);
  const defs = new Map([...defMap].filter(([a, b]) => a !== b));
  const map = { exact: new Map([...defs, ...items.exact]), inner: items.inner };
  let out = m;
  for (const part of STRUCTURE) {
    const recs = remapIds(pkg[part] as Recs, map);
    out = { ...out, [part]: { ...(out[part] as Recs), ...recs } };
  }
  const temp = new Set(fresh.values());
  // Čísla místností a prostupů balíčku nesmí blokovat volná čísla v projektu (kopie se čísluje podle něj).
  const rooms = Object.entries(out.rooms).map(([id, r]) => [id, temp.has(id) ? { ...r, number: '' } : r]);
  const footings = Object.values(out.footings).map((f): [Id, Footing] => {
    const openings = temp.has(f.id) ? f.openings?.map((o) => ({ ...o, mark: '' })) : undefined;
    return [f.id, openings ? { ...f, openings } : f];
  });
  out = {
    ...out,
    rooms: Object.fromEntries(rooms) as Model['rooms'],
    footings: Object.fromEntries(footings),
  };
  return { model: withKnownOpeningTypes(withKnownLabelTypes(out, temp), temp), map, fresh, temp };
}

/** Model bez dočasných prvků, podlaží, budovy a napojení stěn, které na ně vedou. */
function withoutTemporary(m: Model, temp: ReadonlySet<Id>): Model {
  const gone = new Set(temp);
  for (const it of allItems(m)) if (temp.has(itemStorey(m, it) ?? '')) gone.add(it.id);
  const parts = STRUCTURE.map((part) => [
    part,
    Object.fromEntries(Object.entries(m[part] as Recs).filter(([id]) => !gone.has(id))),
  ]);
  const out = { ...m, ...Object.fromEntries(parts) } as Model;
  const relations = Object.fromEntries(
    Object.entries(out.relations).filter(([, r]) =>
      r.kind === 'foundation'
        ? out.footings[r.footingId] && out.elements[r.hostId]
        : out.elements[r.relating.wallId] && out.elements[r.related.wallId],
    ),
  );
  return { ...out, relations };
}

/** Kopie s odkazy na dočasné prvky přepojené na jejich kopie (i v klíčích, např. povrchy `wallId:strana`). */
function relinked(m: Model, created: readonly Id[], copyMap: ReadonlyMap<Id, Id>): Model {
  const map = idMap(copyMap);
  const made = new Set(created);
  const parts = STRUCTURE.map((part) => {
    const recs = { ...(m[part] as Recs) };
    for (const id of Object.keys(recs)) if (made.has(id)) recs[id] = remapIds(recs[id], map);
    return [part, recs];
  });
  return { ...m, ...Object.fromEntries(parts) } as Model;
}

/** Označení oken a dveří v balíčku podle id jejich kopií. */
function tagsOfCopies(pkg: Model, copies: ReadonlyMap<Id, Id>): Map<Id, string> {
  const tags = [...allTags(pkg), ...roofTags(pkg)];
  return new Map(tags.flatMap(([id, tag]) => (copies.has(id) ? [[copies.get(id) as Id, tag]] : [])));
}

/** Vloží balíček na podlaží `storeyId` posunutý o `vector`; vrací model, id kopií a co se stalo s definicemi. */
export function pastePackage(
  target: Model,
  pkg: ClipPackage,
  o: PasteOptions,
  ctx: CommandContext,
): PasteResult {
  if (!target.storeys[o.storeyId]) fail('not-found', `Podlaží ${o.storeyId} neexistuje`);
  const defs = importPackage(target, pkg.model, ctx.newId);
  const t = withTemporary(defs.model, withoutDefinitionDrafts(pkg.model), defs.map, ctx);
  const sel = remapIds(pkg.selection, t.map) as SelectionIds;
  const r = copyWithGroups(
    t.model,
    { ...sel, groups: o.groups ?? 'linked', storeyId: o.storeyId },
    [o.vector],
    ctx,
    o.keepHidden,
  );
  const created = r.created.filter((id) => !t.temp.has(id));
  const fresh = Object.keys(r.model.groups).filter((id) => !t.model.groups[id]);
  const copyMap = r.maps[0] ?? new Map<Id, Id>();
  const tagged = withCopiedWallTags(r.model, t.temp, copyMap, ctx.newId);
  const back = withoutTemporary(relinked(tagged, [...created, ...fresh], copyMap), t.temp);
  // Označení nábytku podle cílového projektu (dočasné kusy zdroje už v modelu nejsou; I1c).
  const copies = new Map<Id, Id>();
  for (const [from, temp] of t.fresh) {
    const to = copyMap.get(temp);
    if (to) copies.set(from, to);
  }
  const model = keepTags(renumberCopies(back, created), tagsOfCopies(pkg.model, copies));
  const assemblies = Object.keys(model.furnitureAssemblies).filter((id) => !target.furnitureAssemblies[id]);
  const watch = new Set([...created, ...fresh, ...assemblies, ...defs.added]);
  const bad = checkIntegrity(model, { errorsOnly: true }).filter(
    (i) => watch.has(i.id) || t.temp.has(i.target?.id ?? ''),
  );
  if (bad.length)
    fail('invalid', `Výběr nejde vložit, porušil by celistvost modelu: ${bad[0]?.message ?? ''}`);
  const all = [...created, ...fresh.filter((id) => !created.includes(id))];
  return { model, created: all, uses: defs.uses, copies, ...(r.notes && { notes: r.notes }) };
}
