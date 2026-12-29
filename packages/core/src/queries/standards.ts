// Dotazy k Převzít nastavení (návrh šablon a pohledů 6, etapa SP4): přesný náhled převzetí, stav šablony
// projektu („šablona má změny“) a model šablony s nastavením uloženým z projektu (Uložit do šablony – obrácený
// směr téhož mechanismu). Žádný z nich model nemění; soubor šablony zapisuje aplikace nebo most.
import {
  STANDARDS_HELP,
  STANDARDS_MODES,
  STANDARDS_MODES_SCHEMA,
  STANDARDS_PARTS_SCHEMA,
  STANDARDS_SOURCE_SCHEMA,
  standardsOptions,
  type StandardsParams,
} from '../commands/project/standards.ts';
import { S } from '../commands/schema.ts';
import { createGlobalId } from '../ids/index.ts';
import { isLinked, mergeIntoTemplate } from '../standards/apply.ts';
import { partOf } from '../standards/parts.ts';
import { previewMerge, previewStandards } from '../standards/preview.ts';
import { readStandardsSource, readTemplateParam, sourceOfTemplate } from '../standards/source.ts';
import { summarizeTemplate } from '../template/summary.ts';
import { defineQuery } from './types.ts';

const MODE = S.enumOf(STANDARDS_MODES, 'režim při stejném názvu s jiným obsahem');
const TEMPLATE = { type: 'object', description: 'obsah souboru šablony (.bimtpl) jako JSON' } as const;

/** Předvídatelná id pro náhled (model se nemění, id nových položek přidělí až příkaz). */
const previewIds = () => {
  let n = 0;
  return () => `NOVE_ID_${++n}`;
};

export const projectStandardsPreview = defineQuery<StandardsParams & { onlyChanges?: boolean }, unknown>({
  name: 'project.standardsPreview',
  label: 'Náhled převzetí nastavení',
  description:
    'Přesný náhled příkazu project.applyStandards se stejnými parametry: po částech všechny položky zdroje se ' +
    'stavem proti projektu (state: new, same, differs; u šablony projektu i template-changed, project-changed, ' +
    'both-changed, removed), co se s vybranými stane (action: add, overwrite, rename, same, skip), které jdou ' +
    'jako závislost (dependency), kolik prvků změní přepsaný typ (elements) a kolik pohledů přepsaný styl ' +
    '(views), a co se přeskočí (skipped – pohled k podlaží, které projekt nemá). onlyChanges vynechá položky ' +
    `se stejným obsahem. ${STANDARDS_HELP} Model nemění.`,
  group: 'Projekt',
  params: S.object(
    {
      source: STANDARDS_SOURCE_SCHEMA,
      parts: STANDARDS_PARTS_SCHEMA,
      mode: MODE,
      modes: STANDARDS_MODES_SCHEMA,
      onlyChanges: { type: 'boolean', description: 'jen položky, které se liší nebo přibudou' },
    },
    ['source'],
  ),
  examples: [
    { source: { format: 'bim-light-template' }, onlyChanges: true },
    { source: { format: 'bim-light-template' }, parts: { styles: true }, mode: 'overwrite' },
  ],
  run(m, { onlyChanges, ...p }) {
    const r = previewStandards(m, readStandardsSource(p.source), standardsOptions(p), previewIds);
    if (!onlyChanges) return r;
    const parts = r.parts
      .map((part) => ({ ...part, items: part.items.filter((i) => i.state !== 'same') }))
      .filter((part) => part.items.length);
    return { ...r, parts };
  },
});

export const projectTemplateStatus = defineQuery<{ template?: unknown }, unknown>({
  name: 'project.templateStatus',
  label: 'Šablona projektu',
  description:
    'Ze které šablony projekt vychází (templateRef: id, název, verze při vzniku nebo posledním převzetí). ' +
    'S parametrem template (obsah souboru .bimtpl) porovná projekt se šablonou: linked = je to šablona projektu, ' +
    'newer = šablona má vyšší verzi, changes = položky, které se liší (state jako u project.standardsPreview), ' +
    'update = výběr parts pro project.applyStandards, který převezme jen novinky a změny šablony (změny ' +
    'projektu a položky změněné na obou stranách nechává být); modes = režim, který k update patří: knihovny a typy ' +
    'jsou jinak „jen nové“ a jejich změna v šabloně by zůstala stát (přepsaný typ změní své prvky). ' +
    'Automaticky se nic neaktualizuje. Model nemění.',
  group: 'Projekt',
  params: S.object({ template: TEMPLATE }, []),
  examples: [{}, { template: { format: 'bim-light-template' } }],
  run(m, p) {
    const ref = m.project.templateRef;
    const templateRef = ref ? { id: ref.id, name: ref.name, version: ref.version } : null;
    if (p.template === undefined) return { templateRef };
    const t = readTemplateParam(p.template);
    const r = previewStandards(m, sourceOfTemplate(t), {}, previewIds);
    const items = r.parts.flatMap((part) => part.items.map((i) => ({ ...i, part: part.key })));
    const changes = items
      .filter((i) => i.state !== 'same')
      .map(({ part, id, name, state }) => ({ part, id, name, state }));
    const update: Record<string, string[]> = {};
    const modes: Record<string, 'overwrite'> = {};
    for (const c of changes) {
      if (c.state !== 'new' && c.state !== 'template-changed') continue;
      (update[c.part] ??= []).push(c.id);
      if (c.state === 'template-changed' && partOf(c.part)?.slot) modes[c.part] = 'overwrite';
    }
    return {
      templateRef,
      template: { id: t.id, name: t.name, version: t.version },
      linked: isLinked(m, t.id),
      newer: !!ref && ref.id === t.id && t.version > ref.version,
      changes,
      update,
      modes,
    };
  },
});

type MergeParams = Omit<StandardsParams, 'source'> & { template: unknown; previewOnly?: boolean };

export const templateMerge = defineQuery<MergeParams, unknown>({
  name: 'template.merge',
  label: 'Uložit nastavení do šablony',
  description:
    'Uložit do šablony – obrácený směr project.applyStandards: vezme nastavení otevřeného projektu (parts, mode, ' +
    'modes jako tam; cíl je šablona) a vrátí { project: nový model šablony, summary, report: co se v šabloně ' +
    'změní, link }. Soubor šablony zapíše aplikace nebo most (template_update) jako novou verzi; pak se v projektu ' +
    'zavolá project.linkTemplate s link (projekt ví, že má stav nové verze). previewOnly: true vrátí jen náhled ' +
    'po částech (jako project.standardsPreview: položky projektu se stavem proti šabloně). Model nemění.',
  group: 'Projekt',
  params: S.object(
    {
      template: TEMPLATE,
      parts: STANDARDS_PARTS_SCHEMA,
      mode: MODE,
      modes: STANDARDS_MODES_SCHEMA,
      previewOnly: { type: 'boolean', description: 'jen náhled po částech, bez modelu šablony' },
    },
    ['template'],
  ),
  examples: [
    { template: { format: 'bim-light-template' }, parts: { styles: ['Pro statika'] } },
    { template: { format: 'bim-light-template' }, previewOnly: true },
  ],
  run(m, { template, previewOnly, ...p }) {
    const t = readTemplateParam(template);
    if (previewOnly) return previewMerge(t, m, standardsOptions(p), previewIds);
    // Nové položky šablony potřebují skutečná id (šablona se z výsledku ukládá), ne zástupná jako náhled.
    const r = mergeIntoTemplate(t, m, standardsOptions(p), () => createGlobalId());
    return { ...r, summary: summarizeTemplate(r.project) };
  },
});
