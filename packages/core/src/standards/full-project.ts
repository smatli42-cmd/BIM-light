// Projekt s vlastní položkou v každé části, kterou nese šablona nebo převzetí nastavení (jen pro testy úplnosti).
// Část, která už v novém projektu záznam má, dostane jeho přejmenovanou kopii; ostatní recept z příkazů. Nová
// část modelu bez záznamu i receptu test shodí – je potřeba ji sem doplnit a zařadit v parts.ts.
import { LOGO_SVG } from '../asset/testing.ts';
import { CEILING_PRESETS } from '../ceiling/presets.ts';
import { putDef, recordsOf } from '../clipboard/def-rules.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { COFFEE_TABLE } from '../item-template/example.ts';
import { labelTypesOf } from '../label/registry.ts';
import { LABEL_SPOTS } from '../label/types.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { RAILING_RULES_LIBRARY } from '../railing/library.ts';
import { TITLE_BLOCK_CZ } from '../sheet/title-block-cells.ts';
import { projectOf, type Project } from '../clipboard/testing.ts';
import { GLOBAL_ITEMS } from './globals.ts';

export const OWN = 'Vlastní položka';

const line = (x: number) => ({ kind: 'line', a: vec(0, 0), b: vec(x, 0) });

/** Části, které nový projekt nemá čím naplnit: příkazy, které založí položku s názvem `OWN`. */
const RECIPES: Readonly<Record<string, (p: Project) => unknown>> = {
  symbolCategories: (p) => p.run('symbolCategory.create', { name: OWN, kind: 'paper' }),
  blocks(p) {
    const [category] = p.run('symbolCategory.create', { name: 'Vlastní kategorie značky', kind: 'paper' });
    const [blockId] = p.run('block.create', { name: OWN, purpose: 'symbol', units: 'paper', category });
    const [draftId] = p.run('draft.create', { blockId, shape: line(20) });
    p.run('draft.dimension', { blockId, dim: 'linear', points: [vec(20, 0), vec(0, 0)], at: vec(9, 8) });
    const b = { kind: 'draft', draftId, vertex: 1 };
    p.run('block.addDim', { blockId, orientation: 'horizontal', a: { kind: 'base' }, b, offset: 4 });
  },
  titleBlocks: (p) => p.run('titleBlock.duplicate', { sourceId: TITLE_BLOCK_CZ, name: OWN }),
  profiles(p) {
    const [profileId] = p.run('profile.create', { template: 'tube-25' });
    p.run('profile.update', { profileId, name: OWN });
    p.run('profile.toDrawn', { profileId });
  },
  frontStyles: (p) => p.run('frontStyle.create', { template: 'ramove-dub', name: OWN }),
  assets: (p) => p.run('asset.add', { name: OWN, data: LOGO_SVG }),
  dormerTypes: (p) => p.run('dormerType.create', { name: OWN }),
  windowTypes: (p) => p.run('windowType.create', { template: 'okno-1k', name: OWN }),
  stairTypes: (p) => p.run('stairType.create', { name: OWN }),
  railingTypes: (p) => p.run('railingType.create', { name: OWN }),
  itemTypes: (p) => p.run('itemType.create', { template: 'table', name: OWN }),
  drainTypes: (p) => p.run('drainType.create', { name: OWN }),
  footingTypes: (p) => p.run('footingType.create', { from: 'strip-400', name: OWN }),
  ceilingTypes: (p) => p.run('ceilingType.create', { from: 'po1', name: OWN }),
  ceilingEdgeTypes: (p) => p.run('ceilingEdgeType.create', { kind: 'led', name: OWN }),
  itemTemplates: (p) => p.run('itemTemplate.create', { definition: { ...COFFEE_TABLE, name: OWN } }),
  ceilingPresets: (p) => p.run('ceilingPreset.save', { recipe: { ...CEILING_PRESETS.band, name: OWN } }),
  atypCategories: (p) => p.run('atypLibrary.edit', { op: 'createCategory', name: OWN }),
  atypLibrary(p) {
    const at = { storeyId: p.storeyId, point: vec(0, 3000) };
    const [id] = p.run('cabinet.create', { ...at, width: 450, height: 720, depth: 560 });
    p.run('atypLibrary.save', { id, name: OWN });
  },
  cabinetTypes(p) {
    const at = { storeyId: p.storeyId, point: vec(0, 0) };
    const [cabinetId] = p.run('cabinet.create', { ...at, width: 600, height: 800, depth: 400 });
    p.run('cabinetType.save', { cabinetId, name: OWN });
  },
  schedules: (p) => p.run('schedule.create', { source: 'walls', name: OWN }),
  tableStyles: (p) => p.run('tableStyle.create', { name: OWN, fromStyleId: 'tabulka-technicky' }),
  views: (p) => p.run('view.save', { viewId: Object.keys(p.model.views)[0], name: OWN }),
  views3d: (p) => p.run('view3d.create', { name: OWN }),
  viewFolders: (p) => p.run('viewFolder.create', { name: OWN }),
  sheetFolders: (p) => p.run('sheetFolder.create', { name: OWN, prefix: 'X.1' }),
  'display.labelTypes': (p) =>
    p.run('labelType.duplicate', { typeId: Object.keys(labelTypesOf(p.model.display))[0], name: OWN }),
};

/** Části bez příkazu na prázdnou položku: záznam rovnou. */
const RECORDS: Readonly<Record<string, object>> = {
  groupTypes: {},
  railingRules: RAILING_RULES_LIBRARY,
  variantSets: { variants: [{ id: 'vlastni-varianta', name: 'A' }] },
};

function clone(m: Model, slot: string): Model {
  const last = RECORDS[slot] ?? Object.values(recordsOf(m, slot)).at(-1);
  if (!last) throw new Error(`Část „${slot}“ nemá recept vlastní položky (standards/full-project.ts)`);
  return putDef(m, slot, { ...last, id: `vlastni-${slot}`, name: OWN });
}

/** Obecná nastavení, která nový projekt nemá nebo je nejde jen o kousek změnit. */
const VALUES: Readonly<Record<string, (m: Model) => unknown>> = {
  farArea: () => ({ line: { pen: 2 } }),
  sheetGraphics: () => ({ framePen: 6, titleTemplate: '{Název pohledu}' }),
  roomArea: () => ({ atticLimit: 1450 }),
  roofWindowRules: () => ({ sillMin: 900, headMin: 1900, gap: 120 }),
  drainageRules: (m) => ({ ...m.project.drainageRules, minSlope: 3 }),
  foundationRules: (m) => ({ ...m.project.foundationRules, minDepth: 900 }),
  shelfSpans: () => [{ material: 'dtd', thickness: 18, maxSpan: 750 }],
  labelDefaults: (m) => {
    const own = Object.values(m.display.labelTypes ?? {}).find((t) => t.name === OWN);
    const spots: readonly string[] = own ? LABEL_SPOTS[own.target] : [];
    return { ...m.display.labelDefaults, [String(spots[0])]: own?.id };
  },
  projectInfo: () => ({
    values: { officeName: 'Ateliér Vzor', officeSlogan: 'Stavíme s klidem' },
    custom: [{ key: 'officeSlogan', label: 'Motto', group: 'office' }],
  }),
  infoFields: (m) => [
    ...(m.project.info?.custom ?? []),
    { key: 'custom1', label: 'Dotace', group: 'client' },
  ],
};

/** Hodnota se změněným prvním číslem (pero, velikost na papíře); bez čísla se nezmění. */
function nudged(value: unknown): unknown {
  let done = false;
  const walk = (v: unknown): unknown => {
    if (done) return v;
    if (typeof v === 'number') return ((done = true), v + 1);
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
  };
  return walk(value);
}

function withGlobals(m: Model): Model {
  return GLOBAL_ITEMS.reduce((out, g) => {
    if (g.key === 'joinPriorities') {
      const levels = [...out.joinPriorities.levels, { id: 'vlastni-uroven', name: OWN }];
      return g.set(out, { ...out.joinPriorities, levels });
    }
    const now = g.get(out);
    const next = VALUES[g.key]?.(out) ?? nudged(now);
    if (JSON.stringify(next) === JSON.stringify(now))
      throw new Error(`Obecné nastavení „${g.key}“ nemá změněnou hodnotu (standards/full-project.ts)`);
    return g.set(out, next);
  }, m);
}

/** Projekt s vlastní položkou v částech `slots` a se změněnými obecnými nastaveními. */
export function fullProject(prefix: number, slots: readonly string[]): Project {
  const newId = sequentialIds(prefix);
  let p = projectOf(createEmptyProject(newId, 'RD Vzorovi'), newId);
  for (const slot of slots) {
    const recipe = RECIPES[slot];
    if (recipe) recipe(p);
    else p = projectOf(clone(p.model, slot), newId);
  }
  return projectOf(withGlobals(p.model), newId);
}
