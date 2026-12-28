// Dotazy pro šablony projektu (návrh šablon a pohledů část 6, SP3). Uložení šablony a nový projekt ze šablony
// nejsou příkazy modelu (model nemění, resp. ho celý nahradí) – jsou to akce aplikace a nástroje mostu
// (template_saveAs, project_newFromTemplate), které tyto dotazy volají.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { parseTemplate } from '../template/file.ts';
import { templateModel } from '../template/strip.ts';
import { summarizeTemplate } from '../template/summary.ts';
import { DEFAULT_TEMPLATE_PARTS, type TemplateParts } from '../template/types.ts';
import { defineQuery } from './types.ts';

const PARTS = S.object(
  {
    storeys: {
      type: 'boolean',
      description: 'budova a všechna podlaží (false = jen podlaží ±0,000; s elements: true vždy všechna)',
    },
    views: { type: 'boolean', description: 'uložené pohledy (false = jen pracovní okno podlaží)' },
    elements: {
      type: 'boolean',
      description: 'i prvky (stěny, kóty…) – jen pro firemní razítko a typický detail',
    },
    sheets: {
      type: 'boolean',
      description:
        'výkresové listy bez kreseb: název, formát, razítko a složka (výchozí ne; s elements jdou celé)',
    },
  },
  [],
);

export const templatePack = defineQuery<{ parts?: Partial<TemplateParts> }, unknown>({
  name: 'template.pack',
  label: 'Projekt jako šablona',
  description:
    'Model šablony z otevřeného projektu (Soubor › Uložit jako šablonu): celé nastavení zobrazení (styly, ' +
    'vrstvy, kombinace, pravidla, pera, významy čar, šrafy), typy, skladby, materiály, značky 2D, razítka, profily, ' +
    'styly čel, loga, složky, budova a podlaží, uložené pohledy – bez prvků, georeference a údajů klienta a stavby ' +
    '(z informací o projektu zůstane zpracovatel, projektanti, vlastník a názvy vlastních polí). parts mění výchozí ' +
    'výběr (podlaží a pohledy ano; prvky a prázdné výkresové listy ne). ' +
    'Vrací { project, summary }; zapsat soubor šablony umí aplikace a most (template_saveAs). Model nemění.',
  group: 'Projekt',
  params: S.object({ parts: PARTS }, []),
  examples: [{}, { parts: { storeys: false } }, { parts: { sheets: true } }],
  run(m, p) {
    const project = templateModel(m, { ...DEFAULT_TEMPLATE_PARTS, ...p.parts });
    return { project, summary: summarizeTemplate(project) };
  },
});

export const templateInspect = defineQuery<{ template: unknown }, unknown>({
  name: 'template.inspect',
  label: 'Obsah šablony',
  description:
    'Ověří soubor šablony (.bimtpl jako JSON) a vrátí hlavičku (id, name, version), ze které verze schématu ' +
    'se převedl (migratedFrom) a souhrn obsahu: styly, podlaží, počet uložených pohledů, typů, materiálů, značek ' +
    '2D (symbols), razítek (titleBlocks), výkresů (sheets) a prvků. Poškozená nebo novější šablona = chyba s důvodem. Model nemění.',
  group: 'Projekt',
  params: S.object({ template: { type: 'object', description: 'obsah souboru .bimtpl' } }, ['template']),
  examples: [{ template: { format: 'bim-light-template' } }],
  run(_m, p) {
    const r = parseTemplate(p.template);
    if (!r.ok) fail('invalid', r.error);
    const { project, ...meta } = r.template;
    return { ...meta, migratedFrom: r.migratedFrom ?? null, summary: summarizeTemplate(project) };
  },
});
