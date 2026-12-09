// Kurátorovaná sada nástrojů pro AI – schodiště (navrh-schodiste-2 část 3, etapa K0; skladba a díly K2). AI nedostane celý registr
// (~460 nástrojů), jen tuto sadu; popisy a schémata se berou z registru (základ 15), sezení přidá jen `dryRun`
// u zápisů a své nástroje (dávka, krok zpět). Fixes v stair.check smějí volat jen příkazy z této sady.
import type { JsonSchema } from '../commands/schema.ts';
import type { ToolDescription } from '../commands/registry.ts';

/** Nástroje registru v sadě „schodiště“ (dotazy i příkazy). */
export const STAIR_TOOLSET = [
  'project.summary',
  'stair.context',
  'input.shapes',
  'stair.propose',
  'stair.get',
  'stair.check',
  'stair.parts',
  'stairAssembly.library',
  'drawing.render',
  'stairType.list',
  'stairRules.list',
  'railingType.list',
  'stair.create',
  'stair.createPreset',
  'stair.update',
  'stair.delete',
  'stair.setFootprint',
  'stair.setDivision',
  'stair.setStep',
  'stair.setAssembly',
  'stair.setPart',
  'railing.createOnStair',
] as const;

/**
 * Nástroje jádra pro Převzít nastavení (návrh šablon a pohledů 6): volá je most k AI za své nástroje
 * project_applyStandards, project_templateStatus a template_update – zdroj (šablonu, projekt) čte z disku a jádru
 * ho předá jako JSON. AI je v seznamu přímo nevidí (parametr se souborem je velký).
 */
export const STANDARDS_CORE_TOOLS = [
  'project.applyStandards',
  'project.standardsPreview',
  'project.templateStatus',
  'template.merge',
  'project.linkTemplate',
] as const;

const DRY_RUN: JsonSchema = {
  type: 'boolean',
  description: 'nanečisto: vrátí rozdíl a nálezy, ale model nezmění (výchozí false)',
};

/** Schéma zápisu s parametrem dryRun (i u schématu s alternativami oneOf). */
export function withDryRun(s: JsonSchema): JsonSchema {
  const add = (o: JsonSchema): JsonSchema => ({ ...o, properties: { ...o.properties, dryRun: DRY_RUN } });
  return s.oneOf ? { ...s, oneOf: s.oneOf.map(add) } : add(s);
}

/** Nástroje sezení (nejsou v registru, protože nemění model, ale historii). */
export const SESSION_TOOLS: readonly ToolDescription[] = [
  {
    name: 'ai.batch',
    description:
      'Dávka změn = jeden krok Zpět. action begin (label = název kroku, např. „Schodiště do 2.NP“) otevře ' +
      'dávku; commit sloučí všechny zápisy od begin do jednoho kroku a vrátí jejich souhrnný rozdíl a změnu ' +
      'nálezů; rollback je zahodí a model vrátí do stavu při begin. Celou úpravu podle jedné věty uživatele ' +
      'dělej v jedné dávce; nejvýš tři kola oprav, pak předej stav uživateli.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['begin', 'commit', 'rollback'], description: 'co s dávkou' },
        label: { type: 'string', description: 'název kroku (jen u begin)' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{ action: 'begin', label: 'Schodiště do 2.NP' }, { action: 'commit' }, { action: 'rollback' }],
  },
  {
    name: 'history.undo',
    description:
      'Krok zpět: vrátí poslední zápis nebo celou poslední dávku (ai.batch commit). Uvnitř otevřené dávky ' +
      'nejde – použij ai.batch rollback.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    readOnly: false,
    examples: [{}],
  },
];
