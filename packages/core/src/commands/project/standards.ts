// Příkazy: Převzít nastavení z projektu nebo šablony (návrh šablon a pohledů 5 a 6, etapa SP4) a zápis vazby
// projektu na šablonu po „Uložit do šablony“. Převzetí je jeden krok Zpět a prvky modelu nemění – přepsaný typ
// změní jen to, jak se prvky počítají a kreslí (náhled to hlásí počtem prvků).
import { applyStandards } from '../../standards/apply.ts';
import { GLOBAL_ITEMS } from '../../standards/globals.ts';
import { STANDARDS_PARTS } from '../../standards/parts.ts';
import { readStandardsSource } from '../../standards/source.ts';
import type { CollisionMode, StandardsOptions, StandardsSelection } from '../../standards/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

export const STANDARDS_MODES = ['overwrite', 'new-only', 'keep-both'] as const;

const PICK: JsonSchema = {
  description: 'true = celá část, nebo seznam id / názvů položek zdroje',
  oneOf: [
    { type: 'boolean', enum: [true] },
    { type: 'array', items: { type: 'string' } },
  ],
};
const MODE = S.enumOf(STANDARDS_MODES, 'přepsat (id zůstane) / jen nové / ponechat obě „Název (2)“');

export const STANDARDS_SOURCE_SCHEMA: JsonSchema = {
  type: 'object',
  description:
    'zdroj: obsah souboru šablony (.bimtpl) nebo projektu (.bim) jako JSON; starší verze projde migrací',
};
export const STANDARDS_PARTS_SCHEMA: JsonSchema = S.object(
  Object.fromEntries(
    STANDARDS_PARTS.map((p) => [p.key, { ...PICK, description: `${p.label}: ${PICK.description}` }]),
  ),
  [],
);
export const STANDARDS_MODES_SCHEMA: JsonSchema = S.object(
  Object.fromEntries(STANDARDS_PARTS.map((p) => [p.key, MODE])),
  [],
);

export const STANDARDS_HELP =
  `Části (parts): ${STANDARDS_PARTS.map((p) => p.key).join(', ')}; chybí = vše. Položky části globals: ` +
  `${GLOBAL_ITEMS.map((g) => g.key).join(', ')}. Závislosti jdou samy (styl → kombinace vrstev → vrstvy, ` +
  'pravidla → materiály, typ → skladba → materiál → šrafa, styl čela → profil a materiál, značka 2D a razítko → ' +
  'jejich kresba, kategorie a vlastní pole). Hodnoty polí klienta a stavby se nepřenášejí. Stejný název s jiným obsahem: mode / modes – ' +
  'overwrite přepíše položku projektu a zachová její id (pohledy a prvky dál fungují), new-only ji nechá, ' +
  'keep-both přidá kopii „Název (2)“; bez mode se zobrazení a pohledy přepisují a typy, skladby a materiály ' +
  'jen doplňují. Shodný obsah se nikdy nepřepisuje ani nezdvojuje. Uložené pohledy se párují s podlažím ' +
  'podle názvu, pohled k podlaží, které projekt nemá, se přeskočí.';

export interface StandardsParams {
  source: unknown;
  parts?: StandardsSelection;
  mode?: CollisionMode;
  modes?: Record<string, CollisionMode>;
}

export const standardsOptions = (p: Omit<StandardsParams, 'source'>): StandardsOptions => ({
  ...(p.parts && { parts: p.parts }),
  ...(p.mode && { mode: p.mode }),
  ...(p.modes && { modes: p.modes }),
});

export const projectApplyStandards = defineCommand<StandardsParams>({
  name: 'project.applyStandards',
  label: 'Převzít nastavení',
  description:
    'Převezme do projektu nastavení z jiného projektu nebo šablony: styly, kombinace vrstev a přepisů, pravidla, ' +
    'šrafy, pera a významy čar, materiály, skladby, typy, značky 2D, razítka, profily, styly čel, loga, výkazy, ' +
    'uložené pohledy, složky pohledů a výkresů (prázdné). Prvky modelu se nemění; ' +
    'jen přepsaný typ, skladba nebo materiál změní prvky, které ho používají. Jeden krok Zpět. Nejdřív ' +
    `zavolej project.standardsPreview se stejnými parametry (přesný náhled). ${STANDARDS_HELP} ` +
    'Po převzetí ze šablony si projekt zapíše její id a verzi (project.templateStatus).',
  group: 'Projekt',
  params: S.object(
    {
      source: STANDARDS_SOURCE_SCHEMA,
      parts: STANDARDS_PARTS_SCHEMA,
      mode: MODE,
      modes: STANDARDS_MODES_SCHEMA,
    },
    ['source'],
  ),
  examples: [
    { source: { format: 'bim-light-template' }, parts: { styles: ['Pro statika'], wallTypes: true } },
    { source: { format: 'bim-light-project' }, parts: { views: true }, mode: 'new-only' },
  ],
  run(model, p, ctx) {
    const r = applyStandards(model, readStandardsSource(p.source), standardsOptions(p), ctx.newId);
    const changed = r.report.items.filter((i) => i.action !== 'same' && i.action !== 'skip');
    if (!changed.length) fail('invalid', 'Není co převzít: vybrané položky už projekt má se stejným obsahem');
    const created = r.report.items.filter((i) => i.action === 'add' || i.action === 'rename');
    return { model: r.model, created: created.map((i) => i.targetId) };
  },
});

interface LinkParams {
  id: string;
  name: string;
  version: number;
  items?: Record<string, string>;
}

export const projectLinkTemplate = defineCommand<LinkParams>({
  name: 'project.linkTemplate',
  label: 'Zapsat šablonu projektu',
  description:
    'Zapíše, ze které šablony projekt vychází: id, název a verzi (a otisky položek z dotazu template.merge › ' +
    'link). Volá se po uložení nastavení projektu do šablony, aby projekt věděl, že má její nový stav; ' +
    'nastavení ani prvky nemění.',
  group: 'Projekt',
  params: S.object(
    {
      id: { type: 'string', description: 'trvalé id šablony' },
      name: { type: 'string' },
      version: { type: 'integer', minimum: 1 },
      items: { type: 'object', description: 'otisky položek (template.merge › link.items)' },
    },
    ['id', 'name', 'version'],
  ),
  examples: [{ id: 'TEMPLATE_ID', name: 'Kancelář 2027', version: 3 }],
  run(model, p) {
    if (!p.id || !p.name.trim()) fail('invalid', 'Šablona musí mít id a název');
    const items = Object.entries(p.items ?? {});
    if (items.some(([, v]) => typeof v !== 'string')) fail('invalid-params', 'Otisky položek musí být texty');
    const templateRef = {
      id: p.id,
      name: p.name,
      version: p.version,
      ...(items.length && { items: Object.fromEntries(items) }),
    };
    return { model: { ...model, project: { ...model.project, templateRef } } };
  },
});
