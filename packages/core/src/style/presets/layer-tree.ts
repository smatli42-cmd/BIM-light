// Výchozí uzly stromu vrstev (navrh-hladiny-kategorie 4.2, 4.3; etapa H1): podkategorie modelu podle kategorie
// nebo druhu a kořenová kategorie Anotace. Stálá id `lt-<klíč>` → doplnění do každého projektu dá stejný
// výsledek. Názvy se neopakují (balíček zobrazení páruje vrstvy podle názvu).
import { ANNOTATION_KINDS } from '../../rules/kinds-annot.ts';
import type { Category } from '../../model/categories.ts';
import type { Id } from '../../ids/index.ts';
import type { Detail, DisplaySettings, Layer, LayerMatch, LayerState, Style } from '../types.ts';
import { LAYER_PRESETS } from './layers.ts';

export interface TreeNodePreset {
  readonly key: string;
  readonly name: string;
  /** Klíč rodiče: kořen z LAYER_PRESETS nebo jiný uzel stromu; null = kořen. */
  readonly parent: string | null;
  readonly categories?: readonly Category[];
  readonly match?: LayerMatch;
}

const sub = (parent: string, key: string, name: string, categories: Category[]): TreeNodePreset => ({
  key: `${parent}.${key}`,
  name,
  parent,
  categories,
});
/** Klíč kořene Šrafy a jeho podkategorií (řez, povrchové šrafy, spárořez). */
export const HATCH_ROOT = 'hatches';
export const HATCH_LAYER_KEYS = {
  cut: 'hatches.cut',
  surface: 'hatches.surface',
  finish: 'hatches.finish',
} as const;

/**
 * Podlahy a podhledy pod Deskami (H1 až H1c): kategorie covering = úpravy povrchů místností. Od kroku 103 → 104
 * je to kořen Úpravy povrchů (`withFinishLayer`); krok 97 → 98 uzel pořád zakládá (revize 03-3).
 */
const OLD_COVERINGS = sub('slabs', 'coverings', 'Podlahy a podhledy', ['covering']);

const FURNITURE_LABELS = 'ann.tags.furniture';

const marks = { kinds: ['section'], sectionKind: 'section' } as const;

const ALL_PRESETS: readonly TreeNodePreset[] = [
  sub('walls', 'walls', 'Stěny', ['wall']),
  sub('walls', 'columns', 'Sloupy', ['column']),
  sub('walls', 'curtain', 'Lehké obvodové pláště', ['curtain-wall']),
  sub('slabs', 'slabs', 'Stropní a základové desky', ['slab']),
  OLD_COVERINGS,
  sub('stairs', 'stairs', 'Schodiště', ['stair']),
  sub('stairs', 'railings', 'Zábradlí', ['railing']),
  { key: 'furniture.cabinets', name: 'Skříně na míru', parent: 'furniture', match: { kinds: ['cabinet'] } },
  { key: 'furniture.items', name: 'Předměty', parent: 'furniture', match: { kinds: ['item'] } },
  sub('site', 'terrain', 'Terén', ['terrain']),
  sub('site', 'earthwork', 'Zemní práce', ['earthwork']),
  // Šrafy jako samostatná položka (pokyn uživatele 13. 12., Revit V/G › Cut / Surface Patterns): žádný prvek
  // do nich nepatří (bez kategorií a shody), stav čte funkce grafiky podle klíče (view/hatch-layers.ts).
  { key: HATCH_ROOT, name: 'Šrafy', parent: null },
  { key: HATCH_LAYER_KEYS.cut, name: 'Šrafy řezu', parent: HATCH_ROOT },
  { key: HATCH_LAYER_KEYS.surface, name: 'Povrchové šrafy', parent: HATCH_ROOT },
  // Spárořez dlažby a obkladu z modulu povrchů (připomínky uživatele 13. 12.; plochu a barvu řídí kořen
  // Úpravy povrchů, finish-layer.ts).
  { key: HATCH_LAYER_KEYS.finish, name: 'Spárořez', parent: HATCH_ROOT },
  { key: 'ann', name: 'Anotace', parent: null, match: { kinds: Object.keys(ANNOTATION_KINDS) } },
  { key: 'ann.sectionMarks', name: 'Značky řezů', parent: 'ann', match: marks },
  {
    key: 'ann.sectionMarks.building',
    name: 'Stavební řezy',
    parent: 'ann.sectionMarks',
    match: { ...marks, purposes: ['building'] },
  },
  {
    key: 'ann.sectionMarks.furniture',
    name: 'Řezy nábytku',
    parent: 'ann.sectionMarks',
    match: { ...marks, purposes: ['furniture'] },
  },
  {
    key: 'ann.sectionMarks.fixtures',
    name: 'Řezy zařizovacích předmětů',
    parent: 'ann.sectionMarks',
    match: { ...marks, purposes: ['fixtures'] },
  },
  { key: 'ann.dimensions', name: 'Kóty', parent: 'ann', match: { kinds: ['dimension', 'sectionDim'] } },
  { key: 'ann.levels', name: 'Výškové kóty', parent: 'ann', match: { kinds: ['planLevelDim', 'levelDim'] } },
  { key: 'ann.tags', name: 'Popisky', parent: 'ann', match: { kinds: ['tag', 'compositionTag'] } },
  // Popisky navázané na nábytek zvlášť, volné texty zůstávají v Textech (navrh-editor-popisek 9/3, P4). Název
  // „Nábytek“ má kořen modelu a názvy vrstev se neopakují.
  {
    key: FURNITURE_LABELS,
    name: 'Popisky nábytku',
    parent: 'ann.tags',
    match: { kinds: ['draft'], labels: ['furniture'] },
  },
  { key: 'ann.tags.wallType', name: 'Značka typu stěny', parent: 'ann.tags', match: { kinds: ['tag'] } },
  {
    key: 'ann.tags.composition',
    name: 'Popis skladby',
    parent: 'ann.tags',
    match: { kinds: ['compositionTag'] },
  },
  { key: 'ann.texts', name: 'Texty', parent: 'ann', match: { kinds: ['draft'], shapes: ['text', 'label'] } },
  { key: 'ann.drafting', name: 'Čáry a šrafy', parent: 'ann', match: { kinds: ['draft'] } },
];

/** Výchozí uzly nového projektu (bez Podlah a podhledů – úpravy povrchů jsou kořen, finish-layer.ts). */
export const TREE_PRESETS: readonly TreeNodePreset[] = ALL_PRESETS.filter((p) => p !== OLD_COVERINGS);
/** Uzly stromu v době kroku 97 → 98 (H1, bez Šraf) – krok migrace dává pořád stejný výsledek (revize 03-3). */
const isHatchNode = (p: TreeNodePreset) => p.key === HATCH_ROOT || p.parent === HATCH_ROOT;
/** Druhy anotací, které v kroku 97 → 98 ještě nebyly (značky 2D přibyly v Z1, schéma 136). */
const AFTER_V98: readonly string[] = ['symbol'];
const v98Node = (p: TreeNodePreset): TreeNodePreset =>
  p.key === 'ann' && p.match?.kinds
    ? { ...p, match: { ...p.match, kinds: p.match.kinds.filter((k) => !AFTER_V98.includes(k)) } }
    : p;
export const TREE_PRESETS_V98: readonly TreeNodePreset[] = ALL_PRESETS.filter(
  (p) => !isHatchNode(p) && p.key !== FURNITURE_LABELS,
).map(v98Node);
/** Uzly Šraf (H1c) – doplní je krok 100 → 101. */
export const HATCH_TREE_PRESETS: readonly TreeNodePreset[] = ALL_PRESETS.filter(isHatchNode);

/** Stálé id výchozího uzlu stromu. */
export const treeLayerId = (key: string): Id => `lt-${key}`;

const FURNITURE_COMBO = 'lc-furniture';
const FURNITURE_STYLE = 'style-furniture';

const ELECTRO_STYLE = 'style-electro';

/**
 * Sady Nábytek a Elektro kreslí stěny hrubě – celý obrys bez hranic vrstev (Revit Coarse, pokyn uživatele
 * 2026-12-13); výplň zůstává z pravidel stylu (Elektro šedá, Nábytek bez).
 */
export const COARSE_WALLS: Partial<Record<Category, Detail>> = { wall: 'coarse' };

/** Doplní styl, když v něm položka chybí. */
function patchStyle(d: DisplaySettings, id: Id, patch: (st: Style) => Partial<Style>): DisplaySettings {
  const st = d.styles[id];
  if (!st) return d;
  const p = patch(st);
  return Object.keys(p).length ? { ...d, styles: { ...d.styles, [id]: { ...st, ...p } } } : d;
}

/**
 * Řez nakreslený v sadě Nábytek je řez nábytku a stěny sad Nábytek a Elektro jsou hrubě (pokyny uživatele
 * 2026-12-13); doplní se se stromem.
 */
function withFurniturePurpose(d: DisplaySettings): DisplaySettings {
  const coarse = (st: Style): Partial<Style> => (st.categoryDetail ? {} : { categoryDetail: COARSE_WALLS });
  const f = patchStyle(d, FURNITURE_STYLE, (st) => ({
    ...coarse(st),
    ...(st.sectionPurpose ? {} : { sectionPurpose: 'furniture' as const }),
  }));
  return patchStyle(f, ELECTRO_STYLE, coarse);
}

/**
 * Výchozí skryté uzly v kombinaci (4.6 + pokyn uživatele 2026-12-13): Studie, Projekt, Elektro ukazují jen
 * stavební řezy; Nábytek stavební i nábytkové a skrývá Výškové kóty. Řezy zařizovacích předmětů skryté
 * všude (Rozhodl Code H1-2).
 */
export function treeDefaultHidden(comboId: Id): readonly Id[] {
  const fixtures = treeLayerId('ann.sectionMarks.fixtures');
  if (comboId === FURNITURE_COMBO) return [treeLayerId('ann.levels'), fixtures];
  return [treeLayerId('ann.sectionMarks.furniture'), fixtures];
}

/** Kořen modelu podle klíče předvolby: podle klíče, jinak podle názvu (projekty bez klíčů). */
function rootId(d: DisplaySettings, key: string): Id | undefined {
  const byKey = Object.values(d.layers).find((l) => l.key === key);
  if (byKey) return byKey.id;
  const name = LAYER_PRESETS.find((p) => p.key === key)?.name;
  return Object.values(d.layers).find((l) => !l.parentId && l.kind === 'category' && l.name === name)?.id;
}

function withRootKeys(d: DisplaySettings): Record<Id, Layer> {
  const layers = { ...d.layers };
  for (const p of LAYER_PRESETS) {
    const id = rootId(d, p.key);
    const l = id ? layers[id] : undefined;
    if (l && !l.key) layers[l.id] = { ...l, key: p.key };
  }
  return layers;
}

function treeNodes(
  d: DisplaySettings,
  layers: Record<Id, Layer>,
  presets: readonly TreeNodePreset[],
): Layer[] {
  const parentOf = (key: string | null): Id | undefined =>
    key === null ? undefined : layers[treeLayerId(key)] ? treeLayerId(key) : rootId({ ...d, layers }, key);
  const out: Layer[] = [];
  for (const p of presets) {
    const id = treeLayerId(p.key);
    if (layers[id]) continue;
    const parentId = parentOf(p.parent);
    if (p.parent && !parentId) continue; // kořen v projektu chybí (smazaný) – podkategorie nemá kam
    const node: Layer = {
      id,
      name: p.name,
      kind: 'category',
      categories: p.categories ?? [],
      key: p.key,
      ...(parentId ? { parentId } : {}),
      ...(p.match ? { match: p.match } : {}),
    };
    layers[id] = node;
    out.push(node);
  }
  return out;
}

/**
 * Doplní výchozí uzly stromu (nový projekt i otevření starého, jako `withSectionLayer` – doplnění, ne
 * migrace). Co v projektu je, nechá být; nové uzly dostanou výchozí stav v kombinacích.
 */
export function withLayerTree(
  display: DisplaySettings,
  presets: readonly TreeNodePreset[] = TREE_PRESETS,
): DisplaySettings {
  const d = withFurniturePurpose(display);
  const layers = withRootKeys(d);
  const added = new Set(treeNodes(d, layers, presets).map((l) => l.id));
  if (!added.size) return { ...d, layers };
  const hidden: LayerState = { visible: false, locked: false };
  const combos = Object.fromEntries(
    Object.values(d.layerCombinations).map((c) => {
      const extra = treeDefaultHidden(c.id).filter((id) => added.has(id) && !c.states[id]);
      return [
        c.id,
        { ...c, states: { ...c.states, ...Object.fromEntries(extra.map((id) => [id, hidden])) } },
      ];
    }),
  );
  return { ...d, layers, layerCombinations: combos };
}
