// Zátěžová zkouška: které id z modelu patří do parametru příkazu (podle jména parametru a druhu příkazu).
import { FACE_SIDES, faceKey } from '../../covering/types.ts';
import type { Id } from '../../ids/index.ts';
import { RECORD_PARTS } from '../../integrity/names.ts';
import type { Model } from '../../model/types.ts';
import { pick, type Rng } from '../../standards/fuzz.ts';

type Rec = Readonly<Record<string, unknown>>;
const keys = (v: unknown): string[] => (typeof v === 'object' && v !== null ? Object.keys(v) : []);

/** Prvky stavby jedné kategorie. */
const elements = (m: Model, category: string) =>
  Object.values(m.elements)
    .filter((e) => e.category === category)
    .map((e) => e.id);

/** Části, jejichž záznam jde na výkrese vybrat (výběr, skupina, popiska). */
const PICKABLE = [
  ...['elements', 'openings', 'stairs', 'railings', 'cabinets', 'items', 'worktops', 'footings', 'rooms'],
  'ceilings',
  'beamBoxes',
  ...['electroElements', 'slabOpenings', 'drains', 'groups', 'furnitureAssemblies', 'symbols', 'drafts'],
  ...['dimensions', 'planLevelDims', 'sections', 'wallTags'],
] as readonly (keyof Model)[];
const pickable = (m: Model) => PICKABLE.flatMap((p) => keys(m[p]));

/** Část s typy podle začátku jména příkazu („wall.create“ → typy stěn). */
const TYPE_PARTS: Readonly<Record<string, readonly (keyof Model)[]>> = {
  wall: ['wallTypes'],
  wallTag: ['wallTypes'],
  slab: ['slabTypes'],
  roof: ['roofTypes'],
  roofWindow: ['windowTypes'],
  window: ['windowTypes'],
  opening: ['windowTypes'],
  beam: ['beamTypes'],
  dormer: ['dormerTypes'],
  stair: ['stairTypes'],
  railing: ['railingTypes'],
  cabinet: ['cabinetTypes'],
  item: ['itemTypes'],
  appliance: ['itemTypes'],
  footing: ['footingTypes'],
  ceiling: ['ceilingTypes', 'ceilingEdgeTypes'],
  covering: ['coveringTypes'],
  drain: ['drainTypes'],
  electro: ['electroTypes'],
  group: ['groupTypes'],
  furniture: ['itemTypes', 'cabinetTypes'],
};

const roofWindows = (m: Model) =>
  Object.values(m.slabOpenings)
    .filter((o) => o.roofPlace)
    .map((o) => o.id);

/** Id, na která míří parametr `id`, `ids`, `from`… podle druhu příkazu. */
const OWN: Readonly<Record<string, (m: Model) => string[]>> = {
  draft: (m) => keys(m.drafts),
  symbol: (m) => keys(m.symbols),
  roofWindow: (m) => roofWindows(m),
  electro: (m) => keys(m.electroElements),
  opening: (m) => keys(m.openings),
  slabOpening: (m) => keys(m.slabOpenings),
  dormer: (m) => keys(m.dormers),
  drain: (m) => keys(m.drains),
  group: (m) => keys(m.groups),
  frontStyle: (m) => keys(m.frontStyles),
  block: (m) => keys(m.blocks),
  dimension: (m) => keys(m.dimensions),
  planLevelDim: (m) => keys(m.planLevelDims),
  itemTemplate: (m) => keys(m.itemTemplates),
  atypLibrary: (m) => [...keys(m.itemTypes), ...keys(m.cabinetTypes)],
  assembly: (m) => [...keys(m.cabinets), ...keys(m.items)],
  sheet: (m) => [...keys(m.views), ...keys(m.sections), ...keys(m.schedules), ...keys(m.views3d)],
};

const OWN_ELEMENTS = new Set(['electro', 'roofWindow', 'drain']);

const EXACT: Readonly<Record<string, (m: Model) => string[]>> = {
  layerId: (m) => keys(m.display.layers),
  annotationLayerId: (m) => keys(m.display.layers),
  defaultAnnotationLayerId: (m) => keys(m.display.layers),
  styleId: (m) => [...keys(m.display.styles), ...keys(m.frontStyles)],
  fromStyleId: (m) => keys(m.display.styles),
  replaceWith: (m) => keys(m.display.styles),
  ruleId: (m) => keys(m.display.rules),
  hatchId: (m) => keys(m.display.hatches),
  appearanceId: (m) => keys(m.display.appearances),
  combinationId: (m) => [...keys(m.display.layerCombinations), ...keys(m.display.overrideCombinations)],
  overrideCombinationId: (m) => keys(m.display.overrideCombinations),
  filterId: (m) => keys(m.display.overrideCombinations),
  phaseFilterId: (m) => keys(m.display.overrideCombinations),
  layerCombinationId: (m) => keys(m.display.layerCombinations),
  levelId: (m) => m.joinPriorities.levels.map((l) => l.id),
  joinLevelId: (m) => m.joinPriorities.levels.map((l) => l.id),
  viewId: (m) => [...keys(m.views), ...keys(m.views), ...keys(m.views3d), ...keys(m.sections)],
  fromViewId: (m) => keys(m.views),
  toViewId: (m) => keys(m.views),
  viewFolderId: (m) => keys(m.viewFolders),
  folderId: (m) => keys(m.sheetFolders),
  elementId: pickable,
  memberId: pickable,
  boundaryId: pickable,
  targetId: pickable,
  selection: pickable,
  labelId: pickable,
  ownerId: pickable,
  add: pickable,
  remove: pickable,
  electroId: (m) => keys(m.electroElements),
  baseStoreyId: (m) => keys(m.storeys),
  topId: (m) => keys(m.elements),
  postId: (m) => elements(m, 'beam'),
  purlinId: (m) => elements(m, 'beam'),
  rafterId: (m) => elements(m, 'beam'),
  hobId: (m) => keys(m.items),
  worktop: (m) => keys(m.worktops),
  assemblyId: (m) => keys(m.furnitureAssemblies),
  tagId: (m) => [...keys(m.wallTags), ...keys(m.compositionTags)],
  presetId: (m) => keys(m.sectionPresets),
  categoryId: (m) => [...keys(m.roomCategories), ...keys(m.symbolCategories)],
  rulesId: (m) => [...keys(m.stairRules), ...keys(m.railingRules)],
  loopOf: (m) => elements(m, 'wall'),
};

const surfacesOf = (m: Model) => [
  ...['floor', 'floor', 'ceiling'],
  ...elements(m, 'wall').flatMap((id) => FACE_SIDES.map((side) => faceKey(id, side))),
];

const CATEGORIES = ['wall', 'slab', 'roof', 'beam'];
const LABEL_TYPES = (m: Model) => keys(m.display.labelTypes);
const plural = (s: string) =>
  s.endsWith('y') ? `${s.slice(0, -1)}ies` : /(s|x|ch)$/.test(s) ? `${s}es` : `${s}s`;

function byStem(m: Model, stem: string): string[] | null {
  const low = stem.toLowerCase();
  for (const c of CATEGORIES)
    if (low.endsWith(c)) {
      const ids = elements(m, c);
      return ids;
    }
  const part = RECORD_PARTS.find((p) => p.toLowerCase() === plural(low));
  if (part) return keys(m[part]);
  // rafterTypeId, frontWallTypeId, infillMaterialId…: podle konce jména.
  const tail = RECORD_PARTS.find((p) => low.endsWith(p.toLowerCase().slice(0, -1)));
  if (tail) return keys(m[tail]);
  return low.endsWith('type') ? keys(m.beamTypes) : null;
}

/** Kandidáti pro parametr `key` příkazu `command`; null = jméno neznáme. */
export function candidates(m: Model, command: string, key: string): string[] | null {
  const group = command.split('.')[0] ?? '';
  const family = group.replace(/Type$/, '');
  const name = key.replace(/Ids$/, 'Id');
  if (/^(typeId|fromTypeId|replacementId)$/.test(name)) {
    if (family === 'label') return LABEL_TYPES(m);
    if (group === 'material') return keys(m.materials);
    if (group === 'roomCategory') return keys(m.roomCategories);
    const parts = TYPE_PARTS[family] ?? TYPE_PARTS[pickFamily(command)] ?? [];
    return parts.flatMap((p) => keys(m[p]));
  }
  if (group === 'frontStyle' && name === 'styleId') return keys(m.frontStyles);
  // Příkaz jednoho druhu má „elementIds“ svého druhu, ne libovolný prvek domu.
  if (name === 'elementId' && OWN_ELEMENTS.has(group)) return OWN[group]?.(m) ?? null;
  const exact = EXACT[name];
  if (exact) return exact(m);
  if (/^(id|ids|openingId|windowId|a|b|from|to|of|move)$/.test(name))
    return OWN[group]?.(m) ?? OWN[family]?.(m) ?? null;
  // Dvojice prvků (wallA, wallB) a plocha místnosti („stěna:strana“, podlaha, strop).
  if (/^[a-z]+[AB]$/.test(name)) return byStem(m, name.slice(0, -1));
  if (name === 'surface') return surfacesOf(m);
  return /Id$/.test(name) ? byStem(m, name.slice(0, -2)) : null;
}

const pickFamily = (command: string) => (command.startsWith('selection') ? 'wall' : 'item');

/** Všechna id uvnitř záznamu (díly skříně, kresby výkresu, zóny povrchu…). */
export function innerIds(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) for (const x of v) innerIds(x, out);
  else if (v && typeof v === 'object') {
    const r = v as Rec;
    if (typeof r['id'] === 'string') out.push(r['id']);
    for (const x of Object.values(r)) if (x && typeof x === 'object') innerIds(x, out);
  }
  return out;
}

/** Záznam kdekoli v modelu podle id. */
export function recordOf(m: Model, id: Id): unknown {
  for (const p of RECORD_PARTS) {
    const hit = (m[p] as Rec)[id];
    if (hit) return hit;
  }
  return undefined;
}

/** Část modelu (nebo nastavení zobrazení), kde id leží; pro šablony parametrů. */
export function partOf(m: Model, id: string): string | null {
  for (const p of RECORD_PARTS) {
    const hit = (m[p] as Rec)[id];
    if (hit) return p === 'elements' ? `elements:${(hit as { category: string }).category}` : p;
  }
  for (const [p, v] of Object.entries(m.display))
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, id)) return `display:${p}`;
  return null;
}

/** Náhodné id ze stejné části. */
export function idFrom(m: Model, part: string, r: Rng): string | null {
  const [a, b] = part.split(':') as [string, string | undefined];
  const ids =
    a === 'elements'
      ? elements(m, b ?? '')
      : a === 'display'
        ? keys((m.display as unknown as Rec)[b ?? ''])
        : keys((m as unknown as Rec)[a]);
  return ids.length ? pick(r, ids) : null;
}
