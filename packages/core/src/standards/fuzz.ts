// Náhodné vymyšlené projekty a výběry pro testy vlastností převzetí nastavení (jen pro testy): semínko dává
// vždy tentýž projekt, takže selhání jde zopakovat. Operace jsou běžné příkazy; která selže, ta se přeskočí.
import { LOGO_SVG, pngData } from '../asset/testing.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { TITLE_BLOCK_CZ } from '../sheet/title-block-cells.ts';
import { STANDARDS_PARTS } from './parts.ts';
import { offered } from './package.ts';
import { roomWalls, type Project } from './testing.ts';

export type Rng = () => number;

/** Generátor náhodných čísel 0–1 ze semínka (mulberry32). */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(r: Rng, items: readonly T[]): T => items[Math.floor(r() * items.length)] as T;
const chance = (r: Rng, p: number) => r() < p;

const STYLES = ['Pro statika', 'Prezentace', 'Projekt', 'Studie', 'Elektro', 'Bourací práce'];
const MATERIALS = ['Beton pohledový', 'Zdivo keramické', 'Železobeton', 'Cihla lícová', 'Omítka'];
const TYPES = ['Zdivo 300', 'Zdivo 300 nové', 'Příčka 125', 'Obvodová 450'];
const VIEWS = ['Stropy', 'Betony', 'Prezentace', 'Elektro – zásuvky'];
const COMBOS = ['Stavba šedě', 'Jen konstrukce', 'Bez nábytku'];
const RULES = ['Beton modře', 'Nové červeně', 'Stávající šedě'];
const STOREYS = ['2.NP', '3.NP', '1.PP'];
const SYMBOLS = ['Kotva', 'Sever', 'Zásuvka', 'Kancelář'];
const COLORS = ['#1565c0', '#c62828', '#757575'];

const ids = (rec: Readonly<Record<string, unknown>>) => Object.keys(rec);
const views = (p: Project, saved: boolean) =>
  Object.values(p.model.views)
    .filter((v) => v.saved === saved)
    .map((v) => v.id);

type Op = (p: Project, r: Rng) => [string, Record<string, unknown>] | null;

const OPS: readonly Op[] = [
  (_p, r) => ['style.create', { name: pick(r, STYLES), preset: pick(r, ['study', 'project', 'electro']) }],
  (p, r) => [
    'style.setHatchScale',
    { styleId: pick(r, ids(p.model.display.styles)), hatchScale: pick(r, [0.5, 1, 2, 3]) },
  ],
  (p, r) => ['style.rename', { styleId: pick(r, ids(p.model.display.styles)), name: pick(r, STYLES) }],
  (p, r) => {
    const [a, b] = [pick(r, ids(p.model.display.styles)), pick(r, ids(p.model.display.styles))];
    return ['style.delete', { styleId: a, replaceWith: b }];
  },
  (p, r) => ['material.update', { materialId: pick(r, ids(p.model.materials)), name: pick(r, MATERIALS) }],
  (p, r) => ['material.duplicate', { materialId: pick(r, ids(p.model.materials)) }],
  (p, r) => ['material.delete', { materialId: pick(r, ids(p.model.materials)) }],
  (p, r) => ['wallType.duplicate', { typeId: pick(r, ids(p.model.wallTypes)), name: pick(r, TYPES) }],
  (p, r) => [
    'wallType.setMark',
    { typeId: pick(r, ids(p.model.wallTypes)), mark: pick(r, ['Z1', 'Z2', 'P1']) },
  ],
  (p, r) => ['wallType.rename', { typeId: pick(r, ids(p.model.wallTypes)), name: pick(r, TYPES) }],
  (p, r) => ['wallType.delete', { typeId: pick(r, ids(p.model.wallTypes)) }],
  (p, r) => [
    'wallType.setLayerMaterial',
    {
      typeId: pick(r, ids(p.model.wallTypes)),
      layerIndex: 0,
      materialId: pick(r, ids(p.model.materials)),
    },
  ],
  (_p, r) => [
    'storey.create',
    { name: pick(r, STOREYS), elevation: pick(r, [3000, 6000, -3000]), height: 3000 },
  ],
  (p, r) => {
    const open = views(p, false);
    return open.length ? ['view.save', { viewId: pick(r, open), name: pick(r, VIEWS) }] : null;
  },
  (p, r) => [
    'rule.create',
    {
      name: pick(r, RULES),
      conditions: [{ property: 'materialId', op: 'eq', value: pick(r, ids(p.model.materials)) }],
      effect: { lineColor: pick(r, COLORS) },
    },
  ],
  (p, r) => {
    const [saved, rules] = [views(p, true), ids(p.model.display.rules)];
    return saved.length && rules.length
      ? ['view.setRules', { viewId: pick(r, saved), ruleIds: [pick(r, rules)] }]
      : null;
  },
  (p, r) => {
    const saved = views(p, true);
    const styleId = pick(r, ids(p.model.display.styles));
    return saved.length ? ['view.setStyle', { viewId: pick(r, saved), styleId }] : null;
  },
  // Kombinace vrstev nezávislé na stylu (H1b): pohled odkazuje na kombinaci, převzetí musí odkaz přemapovat.
  (p, r) => {
    const saved = views(p, true);
    return saved.length
      ? ['layerCombination.create', { name: pick(r, COMBOS), viewId: pick(r, saved) }]
      : null;
  },
  (p, r) => {
    const saved = views(p, true);
    const combinationId = pick(r, ids(p.model.display.layerCombinations));
    return saved.length ? ['view.setLayerCombination', { viewId: pick(r, saved), combinationId }] : null;
  },
  (p, r) => {
    const all = ids(p.model.views);
    const layerId = pick(r, ids(p.model.display.layers));
    return ['view.setLayerState', { viewId: pick(r, all), layerId, visible: chance(r, 0.5) }];
  },
  (_p, r) => ['display.setPenWidth', { pen: pick(r, [1, 3, 5]), scale: 50, mm: pick(r, [0.2, 0.42, 0.6]) }],
  (_p, r) => ['material.addPriorityLevel', { name: pick(r, ['Izolace vnější', 'Nosné zdivo', 'Obklady']) }],
  (p, r) => [
    'material.setJoinLevel',
    {
      materialIds: [pick(r, ids(p.model.materials))],
      levelId: pick(r, p.model.joinPriorities.levels).id,
    },
  ],
  (_p, r) => [
    'roomCategory.create',
    { name: pick(r, ['Obytné', 'Technické', 'Sklady']), color: pick(r, COLORS) },
  ],
  // Knihovna 2D, razítka, profily, čela, složky a vlastní pole (šablona nese všechno, 2026-12-28).
  (_p, r) => ['symbolCategory.create', { name: pick(r, SYMBOLS), kind: pick(r, ['paper', 'model']) }],
  (p, r) => {
    const c = pick(r, Object.values(p.model.symbolCategories));
    return c
      ? ['block.create', { purpose: 'symbol', name: pick(r, SYMBOLS), units: c.kind, category: c.id }]
      : null;
  },
  (p, r) => {
    const blockId = pick(r, ids(p.model.blocks));
    const b = vec(10 + Math.floor(r() * 3) * 10, 5);
    return blockId ? ['draft.create', { blockId, shape: { kind: 'line', a: vec(0, 0), b } }] : null;
  },
  (p, r) => {
    const line = Object.values(p.model.drafts).find(
      (d) => d.owner.kind === 'block' && d.shape.kind === 'line',
    );
    if (line?.owner.kind !== 'block' || line.shape.kind !== 'line') return null;
    const points = [line.shape.b, line.shape.a];
    const at = vec(3, 6 + Math.floor(r() * 3));
    return ['draft.dimension', { blockId: line.owner.blockId, dim: 'linear', points, at }];
  },
  (_p, r) => ['asset.add', { name: 'logo.svg', data: pick(r, [LOGO_SVG, pngData(3, 2), pngData(2, 5)]) }],
  (_p, r) => ['titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: pick(r, SYMBOLS) }],
  (_p, r) => ['profile.create', { template: pick(r, ['tube-25', 'tube-80x3']) }],
  (p, r) => ['profile.toDrawn', { profileId: pick(r, ids(p.model.profiles)) }],
  (p, r) => ['profile.update', { profileId: pick(r, ids(p.model.profiles)), name: pick(r, SYMBOLS) }],
  (_p, r) => ['frontStyle.create', { template: 'ramove-dub', name: pick(r, SYMBOLS) }],
  (_p, r) => ['viewFolder.create', { name: pick(r, VIEWS) }],
  (_p, r) => ['sheetFolder.create', { name: pick(r, VIEWS), prefix: pick(r, ['D.1', 'D.2']) }],
  (_p, r) => [
    'project.addInfoField',
    { label: pick(r, SYMBOLS), group: pick(r, ['client', 'office']), value: pick(r, SYMBOLS) },
  ],
  (_p, r) => ['view3d.create', { name: pick(r, ['Axonometrie', 'Řez domem']) }],
];

/** Udělá s projektem `count` náhodných úprav nastavení (a občas přidá stěny); vrací, kolik se jich povedlo. */
export function mutate(p: Project, r: Rng, count: number): number {
  let done = 0;
  for (let i = 0; i < count; i++) {
    if (chance(r, 0.08)) {
      try {
        roomWalls(p, vec(i * 6000, 0));
        done++;
      } catch {
        // typ „Zdivo 300“ už projekt nemá
      }
      continue;
    }
    const step = pick(r, OPS)(p, r);
    if (step && p.editor.execute(step[0], step[1]).ok) done++;
  }
  return done;
}

const MODES = ['overwrite', 'new-only', 'keep-both'] as const;

/** Náhodné parametry převzetí: výběr částí a položek (názvem nebo id), společný režim a režimy částí. */
export function randomParams(source: Model, r: Rng): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (chance(r, 0.75)) {
    const parts: Record<string, unknown> = {};
    for (const part of STANDARDS_PARTS) {
      if (!chance(r, 0.3)) continue;
      const items = offered(source, part);
      if (!part.slot || !items.length || chance(r, 0.4)) parts[part.key] = true;
      else
        parts[part.key] = items
          .filter(() => chance(r, 0.5))
          .map((i) => (chance(r, 0.5) && typeof i.name === 'string' ? i.name : i.id));
    }
    out['parts'] = parts;
  }
  if (chance(r, 0.6)) out['mode'] = pick(r, MODES);
  if (chance(r, 0.3))
    out['modes'] = Object.fromEntries(
      STANDARDS_PARTS.filter((p) => p.slot && chance(r, 0.2)).map((p) => [p.key, pick(r, MODES)]),
    );
  return out;
}
