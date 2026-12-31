// Společné funkce nad registrem druhů (revize 01-10): „všechny prvky modelu“, „prvek podle id“, „prvky
// podlaží“. Záznamy zůstávají v modelu oddělené (tvar souboru se nemění); služby se ptají tady místo
// vlastního výčtu částí modelu.
import type { Item as FurnitureItem } from '../item/types.ts';
import type { Beam } from '../beam/types.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Worktop } from '../worktop/types.ts';
import type { CompositionTag } from '../composition-tag/types.ts';
import type { Dimension } from '../dimension/types.ts';
import type { Dormer } from '../dormer/types.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { ElectroElement } from '../electro/types.ts';
import type { Drain } from '../flat-roof/types.ts';
import type { Footing } from '../footing/types.ts';
import type { BeamBox } from '../beam-box/types.ts';
import type { Ceiling } from '../ceiling/types.ts';
import type { Group } from '../group/types.ts';
import type { Id } from '../ids/index.ts';
import { ELEMENT_NAMES, PART_NAMES, type RecordPart } from '../integrity/names.ts';
import type { PlanLevelDimension } from '../level-dim/plan.ts';
import type { LevelDimension } from '../level-dim/types.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { Railing } from '../railing/types.ts';
import type { RoofFrame } from '../roof-frame/types.ts';
import type { Roof } from '../roof/types.ts';
import type { Room } from '../room/types.ts';
import type { SectionDimension } from '../section-dim/types.ts';
import type { Section } from '../section/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import type { Slab } from '../slab/types.ts';
import type { Stair } from '../stair/types.ts';
import type { SymbolInstance } from '../symbol/types.ts';
import type { WallTag } from '../tag/types.ts';
import type { SelectionIds, SelectionKey } from '../transform/types.ts';
import type { Wall } from '../wall/types.ts';
import { CROSS_RULES, ELEMENT_KINDS, type ElementKind } from './cross-rules.ts';

/** Typ záznamu každého druhu. */
export interface KindRecords {
  wall: Wall;
  slab: Slab;
  roof: Roof;
  beam: Beam;
  stair: Stair;
  railing: Railing;
  cabinet: Cabinet;
  item: FurnitureItem;
  worktop: Worktop;
  footing: Footing;
  ceiling: Ceiling;
  beamBox: BeamBox;
  roofFrame: RoofFrame;
  dormer: Dormer;
  opening: Opening;
  slabOpening: SlabOpening;
  drain: Drain;
  room: Room;
  electro: ElectroElement;
  group: Group;
  dimension: Dimension;
  planLevelDim: PlanLevelDimension;
  tag: WallTag;
  draft: DraftItem;
  section: Section;
  levelDim: LevelDimension;
  sectionDim: SectionDimension;
  compositionTag: CompositionTag;
  symbol: SymbolInstance;
}

export interface ItemOf<K extends ElementKind> {
  readonly kind: K;
  readonly id: Id;
  readonly record: KindRecords[K];
}

/** Prvek modelu: druh + záznam (rozlišený podle `kind`). */
export type ModelItem = { [K in ElementKind]: ItemOf<K> }[ElementKind];

type AnyRecord = KindRecords[ElementKind];
type Records = Readonly<Record<Id, AnyRecord>> | undefined;

/** Části modelu s prvky, v pořadí registru. */
export const ITEM_PARTS: readonly RecordPart[] = [...new Set(ELEMENT_KINDS.map((k) => CROSS_RULES[k].part))];

const SOLE_KIND = new Map(
  ITEM_PARTS.filter((p) => p !== 'elements').map((p) => [
    p,
    ELEMENT_KINDS.find((k) => CROSS_RULES[k].part === p) as ElementKind,
  ]),
);

/** Druh záznamu z části modelu; v `elements` ho určuje kategorie. */
function kindIn(part: RecordPart, rec: AnyRecord): ElementKind | null {
  if (part !== 'elements') return SOLE_KIND.get(part) ?? null;
  const k = (rec as { category?: string }).category as ElementKind;
  return CROSS_RULES[k]?.part === 'elements' ? k : null;
}

const item = (kind: ElementKind, rec: AnyRecord): ModelItem =>
  ({ kind, id: rec.id, record: rec }) as ModelItem;

/** Prvek podle id (druh + záznam); neznámé id = null. */
export function itemOf(model: Model, id: Id): ModelItem | null {
  for (const part of ITEM_PARTS) {
    const rec = (model[part] as Records)?.[id];
    if (!rec) continue;
    const kind = kindIn(part, rec);
    return kind ? item(kind, rec) : null;
  }
  return null;
}

/** Všechny prvky jednoho druhu. */
export function itemsOfKind<K extends ElementKind>(model: Model, kind: K): ItemOf<K>[] {
  const part = CROSS_RULES[kind].part;
  const all = Object.values((model[part] as Records) ?? {});
  const own = part === 'elements' ? all.filter((r) => kindIn(part, r) === kind) : all;
  return own.map((r) => item(kind, r) as ItemOf<K>);
}

/** Všechny prvky modelu, po druzích v pořadí registru. */
export const allItems = (model: Model): ModelItem[] =>
  ELEMENT_KINDS.flatMap((k) => itemsOfKind(model, k) as ModelItem[]);

/** Podlaží, kterému prvek patří; null = patří řezu nebo celé budově. Krov a vikýř ho mají od své střechy. */
export function itemStorey(model: Model, it: ModelItem): Id | null {
  const home = CROSS_RULES[it.kind].home;
  const r = it.record as {
    storeyId?: Id;
    roofId?: Id;
    owner?: { kind: string; storeyId?: Id };
  };
  if (home === 'storey') return r.storeyId ?? null;
  if (home === 'owner') return r.owner?.kind === 'storey' ? (r.owner.storeyId ?? null) : null;
  if (home === 'roof') return (r.roofId && model.elements[r.roofId]?.storeyId) || null;
  return null;
}

/** Řez, kterému anotace patří (kóty a popisy v řezu, 2D kresba řezu); jinak null. */
export function itemSection(it: ModelItem): Id | null {
  const r = it.record as { sectionId?: Id; owner?: { kind: string; sectionId?: Id } };
  const home = CROSS_RULES[it.kind].home;
  if (home === 'section') return r.sectionId ?? null;
  return home === 'owner' && r.owner?.kind === 'section' ? (r.owner.sectionId ?? null) : null;
}

/**
 * Co patří podlaží: prvky a anotace, které na něm přímo leží (ne krov a vikýř – ty jdou se střechou, ne řezy
 * a jejich anotace). Stejný seznam pro „je podlaží prázdné?“ i pro kopii podlaží (revize 06-1, 06-5).
 */
export function storeyItems(model: Model, storeyId: Id): ModelItem[] {
  return ELEMENT_KINDS.filter((k) => ['storey', 'owner'].includes(CROSS_RULES[k].home)).flatMap((k) =>
    (itemsOfKind(model, k) as ModelItem[]).filter((it) => itemStorey(model, it) === storeyId),
  );
}

/** Hostitelé, se kterými se prvek v pohledu skrývá (`viewHide: 'host'`): stěna otvoru a značky, desky otvoru. */
export function hostIdsOf(it: ModelItem): readonly Id[] {
  if (it.kind === 'opening') return [it.record.hostId];
  if (it.kind === 'slabOpening') return it.record.hostIds;
  if (it.kind === 'drain') return [it.record.hostId];
  if (it.kind === 'tag') return [it.record.wallId];
  return [];
}

/**
 * Nositelé prvku: prvky, na kterých leží a bez kterých na jiném podlaží nedává smysl (kopie na jiné podlaží
 * je chce ve výběru, revize 50-1) – stěna otvoru a elektro prvku, desky otvoru, schodiště a deska zábradlí.
 */
export function carrierIdsOf(it: ModelItem): readonly Id[] {
  if (it.kind === 'electro') return it.record.host.kind === 'wall' ? [it.record.host.wallId] : [];
  if (it.kind === 'railing')
    return it.record.segments.flatMap((s) =>
      s.kind === 'stair' ? [s.stairId] : s.kind === 'slab-edge' ? [s.slabId] : [],
    );
  return hostIdsOf(it);
}

/** Druh prvku ke klíči výběru. */
export const kindOfKey = (key: SelectionKey): ElementKind =>
  ELEMENT_KINDS.find((k) => CROSS_RULES[k].selectionKey === key) as ElementKind;

/** Rozdělí id podle klíčů výběru (parametry selection.move / copy); id bez klíče výběru vynechá. */
export function selectionByKind(model: Model, ids: readonly Id[]): SelectionIds {
  const out: Partial<Record<SelectionKey, Id[]>> = {};
  for (const id of ids) {
    const it = itemOf(model, id);
    const key = it && CROSS_RULES[it.kind].selectionKey;
    if (key) (out[key] ??= []).push(id);
  }
  return out;
}

/** Model se záznamy `ids` nahrazenými výsledkem `fn` (každá část modelu se kopíruje jen jednou). */
export function updateItems(
  model: Model,
  ids: Iterable<Id>,
  fn: (it: ModelItem) => ModelItem['record'],
): Model {
  const parts = new Map<RecordPart, Record<Id, AnyRecord>>();
  for (const id of ids) {
    const it = itemOf(model, id);
    if (!it) continue;
    const part = CROSS_RULES[it.kind].part;
    const rec = parts.get(part) ?? { ...(model[part] as Records) };
    rec[id] = fn(it);
    parts.set(part, rec);
  }
  return parts.size ? { ...model, ...Object.fromEntries(parts) } : model;
}

/** Název druhu: [kdo (začátek věty), koho / co]. */
export const kindName = (kind: ElementKind): readonly [string, string] =>
  ELEMENT_NAMES[kind] ?? PART_NAMES[CROSS_RULES[kind].part];
