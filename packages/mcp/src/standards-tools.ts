// Nástroje mostu pro Převzít nastavení (návrh šablon a pohledů části 5 a 6, etapa SP4): převzít nastavení ze
// šablony nebo z jiného projektu na disku, stav šablony projektu a uložení nastavení do šablony. Slučování
// dělá jádro (příkaz project.applyStandards, dotazy project.standardsPreview, project.templateStatus,
// template.merge); tady je jen disk (základ 13). Běží nad souborem i nad otevřeným programem – zdroj se čte
// z disku mostu a jádru jde jako JSON.
import { existsSync, readFileSync } from 'node:fs';
import { extname, isAbsolute } from 'node:path';
import {
  builtinTemplate,
  createGlobalId,
  serializeTemplate,
  STANDARDS_CORE_TOOLS,
  TemplateStore,
  type Model,
  type TemplateRef,
  type ToolDescription,
  type ToolReply,
} from '@bim-light/core';
import { FileError } from './files.ts';
import { diskPlatform, templateDir } from './template-tools.ts';

export { STANDARDS_CORE_TOOLS };

const DIR = {
  type: 'string',
  description: 'úplná cesta ke složce šablon (výchozí jako template_list)',
} as const;
const PARTS = {
  type: 'object',
  description:
    'co převzít: část → true (vše), nebo názvy či id položek. Části: styles, layerCombinations, layers, ' +
    'overrideCombinations, rules, hatches, globals (penTable, lineMeanings, baseGraphics, categoryGraphics, ' +
    'paperSizes, farArea, sheetGraphics, roomArea, projectInfo, infoFields, shelfSpans, joinPriorities…), ' +
    'materials, compositions, wallTypes, slabTypes, roofTypes, beamTypes, dormerTypes, windowTypes, stairTypes, ' +
    'railingTypes, coveringTypes, electroTypes, cabinetTypes, itemTypes, itemTemplates, electroGroups, ' +
    'roomCategories, stairRules, railingRules, profiles, frontStyles, blocks (značky 2D), symbolCategories, ' +
    'titleBlocks (razítka), assets (loga), sectionPresets, schedules, views, views3d, viewFolders, sheetFolders ' +
    '(složky bez obsahu), atypLibrary (Moje atypy), atypCategories, ceilingPresets (předlohy podhledů). Bez parts = vše. Závislosti jdou samy (styl → kombinace vrstev, typ → skladba → ' +
    'materiál → šrafa, značka a razítko → jejich kresba).',
} as const;
const MODE = {
  type: 'string',
  enum: ['overwrite', 'new-only', 'keep-both'],
  description:
    'stejný název s jiným obsahem: overwrite = přepsat (id zůstane), new-only = nechat položku cíle, ' +
    'keep-both = přidat jako „Název (2)“. Výchozí: nastavení zobrazení a pohledy přepsat, materiály, skladby ' +
    'a typy jen nové (přepsaný typ mění prvky).',
} as const;
const MODES = { type: 'object', description: 'režim po částech, např. { wallTypes: "overwrite" }' } as const;
const SELECT = { parts: PARTS, mode: MODE, modes: MODES } as const;

export const STANDARDS_TOOLS: readonly ToolDescription[] = [
  {
    name: 'project.applyStandards',
    description:
      'Převzít nastavení do otevřeného projektu ze šablony (templateId z template_list) nebo z jiného projektu ' +
      'či šablony na disku (path = soubor .bim / .bimtpl): styly, kombinace vrstev a přepisů, pravidla, šrafy, ' +
      'pera, materiály, skladby, typy, výkazy, uložené pohledy (párují se s podlažím podle názvu). Prvky modelu ' +
      'se nemění; jen přepsaný typ, skladba nebo materiál změní prvky, které ho používají. Jeden krok Zpět. ' +
      'Nejdřív dryRun: true – přesný náhled: co přibude (add), přepíše se (overwrite, s počtem prvků a pohledů), ' +
      'přidá jako kopie (rename), zůstane (skip) a co nejde (skipped). Uživateli řekni, co se přepíše.',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: { type: 'string', description: 'id šablony ze složky šablon (template_list)' },
        path: { type: 'string', description: 'úplná cesta ke zdroji: projekt .bim nebo šablona .bimtpl' },
        ...SELECT,
        dryRun: { type: 'boolean', description: 'nanečisto: jen náhled, model se nezmění' },
        dir: DIR,
      },
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { templateId: 'TEMPLATE_ID', parts: { styles: ['Pro statika'] }, dryRun: true },
      { path: 'D:/projekty/vzor.bim', parts: { wallTypes: true, views: true }, mode: 'new-only' },
    ],
  },
  {
    name: 'project.templateStatus',
    description:
      'Šablona otevřeného projektu a co se v ní od vzniku projektu (nebo posledního převzetí) změnilo: newer = ' +
      'šablona má vyšší verzi, changes = položky se stavem (template-changed = změna v šabloně, project-changed = ' +
      'v projektu, both-changed = na obou stranách, new, removed), update = výběr parts pro ' +
      'project_applyStandards, který převezme jen novinky a změny šablony; modes = režim, který k němu patří (bez něj ' +
      'typy a knihovna zůstanou, jak jsou). Bez templateId vezme šablonu projektu. ' +
      'Nic se neaktualizuje samo.',
    inputSchema: {
      type: 'object',
      properties: { templateId: { type: 'string', description: 'id šablony (template_list)' }, dir: DIR },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{}],
  },
  {
    name: 'template.update',
    description:
      'Uložit do šablony – obrácený směr project_applyStandards: nastavení otevřeného projektu (parts, mode, ' +
      'modes stejně; cíl je šablona) se sloučí do šablony templateId (bez něj do šablony projektu) a ta se ' +
      'uloží jako nová verze. Projekt si zapíše, že má její nový stav (pak project_save). dryRun: true = jen ' +
      'co se v šabloně změní. Vestavěnou šablonu přepsat nejde.',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: { type: 'string', description: 'id šablony (template_list); výchozí šablona projektu' },
        ...SELECT,
        dryRun: { type: 'boolean', description: 'nanečisto: jen co se změní, nic se neuloží' },
        dir: DIR,
      },
      additionalProperties: false,
    },
    readOnly: false,
    examples: [{ parts: { styles: ['Pro statika'] }, dryRun: true }],
  },
];

/** Volání nástroje jádra: v souboru sezení mostu, v programu připojená stránka. */
export type CoreCall = (name: string, args: Record<string, unknown>) => Promise<ToolReply>;

class ToolError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function core<T>(call: CoreCall, name: string, args: Record<string, unknown>): Promise<T> {
  const r = await call(name, args);
  if (!r.ok) throw new ToolError(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
  return r.data as T;
}

const store = (args: Record<string, unknown>) => new TemplateStore(diskPlatform(templateDir(args['dir'])));
const pickArgs = (args: Record<string, unknown>) =>
  Object.fromEntries(
    ['parts', 'mode', 'modes'].flatMap((k) => (args[k] === undefined ? [] : [[k, args[k]]])),
  );

function readSourceFile(path: string): unknown {
  if (!isAbsolute(path)) throw new FileError(`Cesta ke zdroji musí být úplná: ${path}`);
  if (!['.bim', '.bimtpl'].includes(extname(path).toLowerCase()))
    throw new FileError(`Zdroj nastavení musí být projekt .bim nebo šablona .bimtpl: ${path}`);
  if (!existsSync(path)) throw new FileError(`Soubor neexistuje: ${path}`);
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
  } catch {
    throw new FileError(`Soubor ${path} není projekt ani šablona BIM-light (není to JSON)`);
  }
}

/** Šablona ze složky šablon (nebo vestavěná) jako objekt souboru .bimtpl. */
async function readTemplate(id: string, args: Record<string, unknown>): Promise<unknown> {
  const built = builtinTemplate(id, () => createGlobalId());
  if (built) return JSON.parse(serializeTemplate(built)) as unknown;
  const r = await store(args).read(id);
  if (!r.ok) throw new FileError(r.error);
  return JSON.parse(serializeTemplate(r.template)) as unknown;
}

function readSource(args: Record<string, unknown>): Promise<unknown> | unknown {
  const [id, path] = [args['templateId'], args['path']];
  if ((typeof id === 'string') === (typeof path === 'string'))
    throw new FileError('Zadej zdroj: buď templateId (template_list), nebo path (soubor .bim / .bimtpl)');
  return typeof path === 'string' ? readSourceFile(path) : readTemplate(id as string, args);
}

interface Report {
  items: { action: string | null; state: string }[];
}

/** Zpráva o sloučení bez shodných položek (u domu jinak přes 60 000 znaků). */
const briefReport = (r: Report) => ({
  ...r,
  items: r.items.filter((i) => (i.action && i.action !== 'same') || i.state !== 'same'),
});

interface Preview {
  parts: { key: string; items: { action: string | null; state: string }[] }[];
}

/** Z náhledu jen to, co se stane nebo liší (celý seznam shodných položek by byl dlouhý). */
function brief(p: Preview): unknown {
  const parts = p.parts
    .map((part) => ({
      ...part,
      items: part.items.filter((i) => (i.action && i.action !== 'same') || i.state !== 'same'),
    }))
    .filter((part) => part.items.length);
  return { ...p, parts };
}

async function apply(args: Record<string, unknown>, call: CoreCall): Promise<unknown> {
  const params = { source: await readSource(args), ...pickArgs(args) };
  const preview = brief(await core<Preview>(call, 'project.standardsPreview', params));
  if (args['dryRun'] === true) return { dryRun: true, preview };
  const result = await core<Record<string, unknown>>(call, 'project.applyStandards', params);
  return { applied: preview, ...result };
}

/** Id šablony z parametru, jinak šablona projektu. */
async function templateIdOf(args: Record<string, unknown>, call: CoreCall): Promise<string> {
  if (typeof args['templateId'] === 'string') return args['templateId'];
  const s = await core<{ templateRef: TemplateRef | null }>(call, 'project.templateStatus', {});
  if (!s.templateRef)
    throw new ToolError('no-template', 'Projekt nevznikl ze šablony – zadej templateId (template_list)');
  return s.templateRef.id;
}

async function status(args: Record<string, unknown>, call: CoreCall): Promise<unknown> {
  const id = await templateIdOf(args, call);
  return core(call, 'project.templateStatus', { template: await readTemplate(id, args) });
}

interface Merged {
  project: Model;
  report: Report;
  link: TemplateRef | null;
  summary: unknown;
}

async function update(args: Record<string, unknown>, call: CoreCall): Promise<unknown> {
  const id = await templateIdOf(args, call);
  if (builtinTemplate(id, () => createGlobalId()))
    throw new ToolError(
      'builtin',
      'Vestavěnou šablonu přepsat nejde – ulož projekt jako novou (template_saveAs)',
    );
  const old = await store(args).read(id);
  if (!old.ok) throw new FileError(old.error);
  const template = JSON.parse(serializeTemplate(old.template)) as unknown;
  const m = await core<Merged>(call, 'template.merge', { template, ...pickArgs(args) });
  if (args['dryRun'] === true) return { dryRun: true, report: briefReport(m.report) };
  const { name, description } = old.template;
  const saved = await store(args).save(m.project, { name, description, replaceId: id });
  if (m.link) await core(call, 'project.linkTemplate', { ...m.link, version: saved.version });
  return {
    id: saved.id,
    name: saved.name,
    version: saved.version,
    report: briefReport(m.report),
    summary: m.summary,
  };
}

const HANDLERS: Record<string, (args: Record<string, unknown>, call: CoreCall) => Promise<unknown>> = {
  'project.applyStandards': apply,
  'project.templateStatus': status,
  'template.update': update,
};

export const STANDARDS_TOOL_NAMES: ReadonlySet<string> = new Set(STANDARDS_TOOLS.map((t) => t.name));

/** Spustí nástroj převzetí; chyba = { code, message } pro odpověď mostu. */
export async function standardsTool(
  name: string,
  args: Record<string, unknown>,
  call: CoreCall,
): Promise<{ ok: true; data: unknown } | { ok: false; code: string; message: string }> {
  try {
    return { ok: true, data: await (HANDLERS[name] as (typeof HANDLERS)[string])(args, call) };
  } catch (e) {
    if (e instanceof ToolError) return { ok: false, code: e.code, message: e.message };
    if (e instanceof FileError) return { ok: false, code: 'file', message: e.message };
    if (e instanceof Error) return { ok: false, code: 'template', message: e.message };
    throw e;
  }
}
