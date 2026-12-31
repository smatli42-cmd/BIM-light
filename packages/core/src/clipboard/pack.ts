// Výběr → balíček schránky s plnými daty (docs/STAV-kopie-mezi-projekty.md). Co balíček potřebuje, neurčuje
// ruční výčet: prvky jsou z registru druhů (`rules/`), definice dohledá kontrola celistvosti – nad balíčkem
// hlásí každý odkaz „do prázdna“ (typ, skladba, materiál, sada pravidel, skupina anotací…) a ten se doplní ze
// zdrojového projektu, dokud balíček není celistvý. Šrafy jsou v nastavení zobrazení (i s kopií z knihovny).
import { detachedBox } from '../beam-box/follow.ts';
import { solvedBox } from '../beam-box/solve.ts';
import type { BeamBox } from '../beam-box/types.ts';
import { ownOutline } from '../ceiling/follow.ts';
import type { Ceiling } from '../ceiling/types.ts';
import { fail } from '../commands/types.ts';
import { detachedFooting } from '../footing/detach.ts';
import { hostIdOf, solvedFooting } from '../footing/foundation.ts';
import type { Dimension } from '../dimension/types.ts';
import type { Footing } from '../footing/types.ts';
import { leafMembers } from '../group/members.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { RECORD_PARTS, type RecordPart } from '../integrity/names.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { labelTypesOf } from '../label/registry.ts';
import type { Model } from '../model/types.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems, carrierIdsOf, itemOf, itemStorey, ITEM_PARTS, type ModelItem } from '../rules/items.ts';
import { boundsOf } from '../selection/rect.ts';
import { MOVERS, selectionGrips } from '../transform/registry.ts';
import type { SelectionIds, SelectionKey } from '../transform/types.ts';
import { detached } from './detach.ts';
import { withDefinitionDrafts } from './drawings.ts';
import { stringsIn } from './remap.ts';
import { CLIP_FORMAT, type ClipPackage } from './types.ts';

type Rec = Record<Id, unknown>;
const DISPLAY_RECORDS = [
  'layers',
  'layerCombinations',
  'rules',
  'overrideCombinations',
  'styles',
  'hatches',
  'appearances',
  'labelTypes',
];
const COPYABLE = new Set<SelectionKey>(MOVERS.filter((m) => m.copy).map((m) => m.key));

/** Prázdný model se stejnými částmi a nastavením jako zdroj (bez záznamů). */
export function skeleton(source: Model): Model {
  const empty = Object.fromEntries(RECORD_PARTS.map((p) => [p, {}]));
  const display = { ...source.display, ...Object.fromEntries(DISPLAY_RECORDS.map((p) => [p, {}])) };
  return { ...source, ...empty, display } as Model;
}

const put = (m: Model, part: RecordPart, rec: { id: Id }): Model =>
  ({ ...m, [part]: { ...(m[part] as Rec), [rec.id]: rec } }) as Model;

function putDisplay(m: Model, part: string, id: Id, rec: unknown): Model {
  const d = m.display as unknown as Record<string, Rec>;
  return { ...m, display: { ...m.display, [part]: { ...d[part], [id]: rec } } };
}

/** Vybraná id, která jde kopírovat (řez se jen posouvá). */
function copyable(sel: SelectionIds): SelectionIds {
  return Object.fromEntries(
    Object.entries(sel).filter(([k, v]) => COPYABLE.has(k as SelectionKey) && v?.length),
  );
}

/** Výběr + prvky, které na něm celé leží (otvory ve stěnách, zábradlí schodiště, otvory v deskách). */
function withDependents(model: Model, ids: readonly Id[]): Set<Id> {
  const set = new Set(ids);
  const items = allItems(model).filter((it) => CROSS_RULES[it.kind].selectionKey);
  for (let grew = true; grew;) {
    grew = false;
    for (const it of items) {
      const carriers = carrierIdsOf(it);
      if (set.has(it.id) || !carriers.length || !carriers.every((c) => set.has(c))) continue;
      set.add(it.id);
      grew = true;
    }
  }
  return set;
}

/** Základ bez své stěny nebo sloupku ve výběru jde do balíčku jako samostatný – stejně jako kopie v projektu. */
function aloneFooting(source: Model, items: ReadonlySet<Id>, f: Footing): Footing {
  const s = solvedFooting(source, f.id);
  const host = s && hostIdOf(s);
  return s && host && !items.has(host) ? detachedFooting(source, s) : f;
}

/** Podhled bez své místnosti ve výběru jde do balíčku s vlastním obrysem, ukončení u nevybraných stěn zůstane – stejně jako kopie v projektu. */
function aloneCeiling(source: Model, items: ReadonlySet<Id>, whole: Ceiling): Ceiling {
  const { wallEdges, ...rest } = whole;
  const kept = wallEdges?.filter((u) => !u.wallId || items.has(u.wallId)) ?? [];
  const c: Ceiling = kept.length ? { ...rest, wallEdges: kept } : rest;
  if (c.outline.kind !== 'room' || items.has(c.outline.roomId)) return c;
  const outline = ownOutline(source, c.outline.roomId);
  return outline ? { ...c, outline } : c;
}

/** Kaslík bez svých trámů ve výběru jde do balíčku s vlastní osou. */
function aloneBox(source: Model, items: ReadonlySet<Id>, b: BeamBox): BeamBox {
  if (b.host.kind !== 'beams' || b.host.beamIds.every((id) => items.has(id))) return b;
  const s = solvedBox(source, b.id);
  return s ? detachedBox(source, s) : b;
}

/** Popisek prvku, který ve výběru není: bez něj by ukazoval do prázdna, do balíčku nejde. */
const lostLabel = (it: ModelItem, items: ReadonlySet<Id>): boolean =>
  it.kind === 'draft' &&
  it.record.shape.kind === 'label' &&
  !!it.record.shape.link &&
  !items.has(it.record.shape.link.elementId);

/** Kóta, jejíž původce (základ, schodiště, místnost) ve výběru není, jde jako ručně nakreslená. */
function ownDimension(items: ReadonlySet<Id>, d: Dimension): Dimension {
  const { generatorId, ...rest } = d;
  return generatorId && !items.has(generatorId) ? rest : d;
}

/** Záznam prvku do balíčku: navázaný prvek bez hostitele ve výběru jde jako samostatný. */
function packed(source: Model, items: ReadonlySet<Id>, it: ModelItem): ModelItem['record'] {
  if (it.kind === 'dimension') return ownDimension(items, it.record);
  if (it.kind === 'footing') return aloneFooting(source, items, it.record);
  if (it.kind === 'beamBox') return aloneBox(source, items, it.record);
  return it.kind === 'ceiling' ? aloneCeiling(source, items, it.record) : it.record;
}

/** Prvky, skupiny, podlaží jejich budov a napojení stěn uvnitř výběru. */
function seed(source: Model, items: ReadonlySet<Id>): Model {
  let m = skeleton(source);
  const buildings = new Set<Id>();
  for (const id of items) {
    const it = itemOf(source, id) as ModelItem;
    if (lostLabel(it, items)) continue;
    m = put(m, CROSS_RULES[it.kind].part, packed(source, items, it));
    const storey = itemStorey(source, it);
    if (storey) buildings.add(source.storeys[storey]?.buildingId ?? '');
  }
  // Značka typu stěny jde se svou stěnou (vybrat ji nejde).
  for (const t of Object.values(source.wallTags)) if (items.has(t.wallId)) m = put(m, 'wallTags', t);
  for (const g of Object.values(source.groups)) {
    const leaves = leafMembers(source, g.id);
    if (leaves.length && leaves.every((id) => items.has(id))) m = put(m, 'groups', g);
  }
  // Sestava nábytku jde celá (všichni členové ve výběru), stejně jako u kopie v projektu.
  for (const a of Object.values(source.furnitureAssemblies)) {
    if (a.memberIds.length && a.memberIds.every((id) => items.has(id))) m = put(m, 'furnitureAssemblies', a);
  }
  for (const s of Object.values(source.storeys)) if (buildings.has(s.buildingId)) m = put(m, 'storeys', s);
  for (const b of buildings) if (source.buildings[b]) m = put(m, 'buildings', source.buildings[b]);
  for (const r of Object.values(source.relations)) {
    const ends =
      r.kind === 'foundation'
        ? [r.footingId, r.hostId]
        : [r.relating.wallId, r.related.wallId, ...(r.throughWallId ? [r.throughWallId] : [])];
    if (ends.every((w) => items.has(w))) m = put(m, 'relations', r);
  }
  return m;
}

/** Co se do balíčku nedoplňuje jako definice: společný díl bez celé své sestavy se od ní odpojí. */
const ITEMS = new Set<string>([...ITEM_PARTS, 'elements', 'furnitureAssemblies']);

/** Jedno kolo: doplní chybějící definice ze zdroje a odpojí prvky od prvků mimo balíček. */
function resolve(source: Model, m: Model, issues: readonly IntegrityIssue[]): Model {
  let out = m;
  const byOwner = new Map<Id, IntegrityIssue[]>();
  for (const i of issues) {
    const t = i.target as { part: string; id: Id };
    if (t.part.startsWith('display.')) {
      const part = t.part.slice('display.'.length);
      const rec = (source.display as unknown as Record<string, Rec>)[part]?.[t.id];
      if (rec) out = putDisplay(out, part, t.id, rec);
    } else if (ITEMS.has(t.part) && ITEMS.has(i.part)) {
      byOwner.set(i.id, [...(byOwner.get(i.id) ?? []), i]);
    } else if (!ITEMS.has(t.part)) {
      const rec = (source[t.part as RecordPart] as Rec | undefined)?.[t.id] as { id: Id } | undefined;
      if (rec) out = put(out, t.part as RecordPart, rec);
    }
  }
  for (const [id, list] of byOwner) {
    const it = itemOf(out, id);
    if (!it) continue;
    const part = CROSS_RULES[it.kind].part;
    const rec = detached(source, it, list, m);
    const records = Object.fromEntries(Object.entries(out[part] as Rec).filter(([k]) => k !== id || rec));
    out = { ...out, [part]: rec ? { ...records, [id]: rec } : records };
  }
  return out;
}

/** Typy popisek s id v `used`, i vestavěné: v cíli mohou být upravené jinak. */
export function withLabelTypes(source: Model, m: Model, used: ReadonlySet<string>): Model {
  let out = m;
  for (const [id, type] of Object.entries(labelTypesOf(source.display)))
    if (used.has(id) && !out.display.labelTypes?.[id]) out = putDisplay(out, 'labelTypes', id, type);
  return out;
}

/** Doplňuje balíček, dokud kontrola celistvosti hlásí odkazy, které jde vyřešit. */
export function closure(source: Model, start: Model): Model {
  let m = start;
  for (let round = 0; round < 50; round++) {
    const issues = checkIntegrity(m, { errorsOnly: true }).filter(
      (i) => i.kind === 'dangling-ref' && i.target && i.target.part !== 'joinPriorities',
    );
    const next = withDefinitionDrafts(source, issues.length ? resolve(source, m, issues) : m);
    if (next === m) break;
    m = next;
  }
  const usedLooks = stringsIn(RECORD_PARTS.map((p) => m[p]));
  // Povrchy (navrh-povrchove-srafy 4.2): i upravené kopie z knihovny, ne jen chybějící vlastní.
  for (const [id, look] of Object.entries(source.display.appearances ?? {}))
    if (usedLooks.has(id)) m = putDisplay(m, 'appearances', id, look);
  const used = stringsIn([...RECORD_PARTS.map((p) => m[p]), m.display.appearances]);
  for (const [id, hatch] of Object.entries(source.display.hatches))
    if (used.has(id)) m = putDisplay(m, 'hatches', id, hatch);
  return withLabelTypes(source, m, usedLooks);
}

/** Výběr bez prvků, které z balíčku vypadly (kóta bez svých prvků). */
function kept(sel: SelectionIds, m: Model): SelectionIds {
  const out: Partial<Record<SelectionKey, Id[]>> = {};
  for (const [k, ids] of Object.entries(sel))
    out[k as SelectionKey] = (ids ?? []).filter((id) => itemOf(m, id));
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.length));
}

/** Balíček schránky z výběru (Ctrl+C, Uložit výběr do souboru, dotaz clipboard.pack). */
export function packSelection(source: Model, selection: SelectionIds): ClipPackage {
  const sel = copyable(selection);
  const ids = Object.values(sel).flatMap((x) => [...(x ?? [])]);
  if (!ids.length) fail('invalid', 'Nic ke zkopírování – vyber prvky (řez se mezi projekty nekopíruje).');
  for (const id of ids) if (!itemOf(source, id)) fail('not-found', `Prvek ${id} v projektu není`);
  const model = closure(source, seed(source, withDependents(source, ids)));
  const selection2 = kept(sel, model);
  if (!Object.keys(selection2).length)
    fail('invalid', 'Kóta a popisek se kopírují jen spolu s prvkem, ke kterému patří.');
  const home = ids.map((id) => itemStorey(source, itemOf(source, id) as ModelItem)).find((s) => s);
  if (!home) fail('invalid', 'Výběr neleží na žádném podlaží');
  const b = boundsOf(selectionGrips(source, selection2).map((g) => g.point));
  return {
    format: CLIP_FORMAT,
    source: { projectId: source.project.id, projectName: source.project.name },
    storeyId: home,
    base: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 },
    selection: selection2,
    model,
  };
}
