// Most k AI (etapa K0, navrh-schodiste-2 část 3): nástroje pro klienta MCP nad jedním projektovým souborem.
// Nástroje sady jsou z registru jádra přes AiSession (základ 15 – popisy a schémata se nepíšou ručně); tady
// přibývají jen nástroje souboru (project.open / project.save) a převod obrázku na PNG. Bez přenosu (stdio)
// – ten je v main.ts, takže most jde testovat bez sítě.
import {
  AiSession,
  aiTools,
  canonicalName,
  coercePoints,
  createCoreRegistry,
  describeTool,
  findCommands,
  LIVE_TOOLS,
  objectSchema,
  STAIR_TOOLSET,
  toToolName,
  validate,
  withToolNames,
  type LiveCapture,
  type Model,
  type ToolDescription,
} from '@bim-light/core';
import {
  baseName,
  checkNewPath,
  FileError,
  fileStamp,
  openProject,
  pathKey,
  saveTarget,
  writeProject,
} from './files.ts';
import { beforeOverwrite } from './other-format.ts';
import { GUIDE_TOOL, GUIDE_TOOLS, guideReply } from './guides.ts';
import { imageReply } from './image-file.ts';
import type { ModelOutlines } from './pdf/compare-tool.ts';
import { resolveSheetRefs } from './pdf/sheet-ref.ts';
import { PDF_TOOL_NAMES, PDF_TOOLS, pdfTool } from './pdf/tools.ts';
import { Sheets } from './pdf/sheets.ts';
import { NO_3D_HINT, PROJECT_TOOLS } from './project-tools.ts';
import { DXF_TOOLS } from './dxf-tools.ts';
import { QUERY_TOOL, QUERY_TOOLS, queryProblem, RUN_TOOL } from './query-tool.ts';
import { SURVEY_TOOLS } from './survey-tool.ts';
import { LIMITS_TOOLS } from './limits-tool.ts';
import { SITUACE_TOOLS } from './situace-tool.ts';
import { CLIP_CORE_TOOLS, CLIP_TOOLS, clipPaste, clipSave } from './clip-tools.ts';
import { error, text, type McpResult } from './result.ts';
import {
  STANDARDS_CORE_TOOLS,
  STANDARDS_TOOL_NAMES,
  STANDARDS_TOOLS,
  standardsTool,
  type CoreCall,
} from './standards-tools.ts';
import { listTemplates, modelFromTemplate, saveTemplate, TEMPLATE_TOOLS } from './template-tools.ts';

export { error, type McpContent, type McpResult } from './result.ts';

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; destructiveHint?: boolean; openWorldHint: false };
}

/** Snímek plátna ze stránky (most naživo M2): PNG jako obrázek MCP a popis (pohled, podlaží, měřítko, velikost). */
function captureReply(d: LiveCapture): McpResult {
  if (typeof d?.png !== 'string' || !d.png) return error('capture', 'Stránka nevrátila obrázek');
  const { png, ...info } = d;
  return { content: [{ type: 'image', data: png, mimeType: 'image/png' }, text(info)] };
}

/** Nástroje, které mohou zahodit nebo přepsat práci (klient MCP je může nechat potvrdit). */
const DESTRUCTIVE = new Set([
  'stair.delete',
  'project.open',
  'project.newFromTemplate',
  'project.save',
  'template.saveAs',
  'template.update',
  'clipboard.saveFile',
  'command.run',
]);

/** Model nemění (readOnly), ale zapisuje soubor nebo přepíná, kde se pracuje – klient je nesmí pouštět souběžně. */
const SIDE_EFFECT = new Set(['clipboard.saveFile', 'app.use']);

/** Nápovědy klientovi MCP; bez uvedení by specifikace brala každý zápis za ničivý a každý nástroj za přístup ven. */
function annotationsOf(t: ToolDescription): McpTool['annotations'] {
  const readOnlyHint = t.readOnly && !SIDE_EFFECT.has(t.name);
  return {
    readOnlyHint,
    ...(readOnlyHint ? {} : { destructiveHint: DESTRUCTIVE.has(t.name) }),
    openWorldHint: false,
  };
}

/** Jméno pro podobu výsledku: command.run s drawing.render vrátí obrázek jako drawing_render. */
export const replyName = (name: string, args: Record<string, unknown>): string =>
  name === 'command.run' && typeof args['name'] === 'string' ? args['name'] : name;

/** Parametry nástroje (u command.run vnořené v args). */
const toolArgs = (name: string, args: Record<string, unknown>): Record<string, unknown> =>
  name === 'command.run' && typeof args['args'] === 'object' && args['args']
    ? (args['args'] as Record<string, unknown>)
    : args;

const changedOnDisk = (path: string) =>
  `Soubor ${path} od otevření změnil někdo jiný (program nebo jiné okno AI) – uložením by se jeho změny ztratily. ` +
  'Řekni to uživateli: buď ulož jinam (path), nebo přepiš (overwrite: true), nebo soubor otevři znovu a úpravu zopakuj.';

/** Šablona nového projektu bez otisků položek (ty potřebuje jen program). */
function templateInfo(m: Model) {
  const t = m.project.templateRef;
  return t ? { id: t.id, name: t.name, version: t.version } : null;
}

/** Nástroje šablon běží asynchronně (složka šablon přes Platform) – volá je Router přes templateTool. */
export const TEMPLATE_TOOL_NAMES = new Set(TEMPLATE_TOOLS.map((t) => t.name));

export class Bridge {
  private session: AiSession | null = null;
  private path = '';
  /** Model naposledy otevřený nebo uložený – jiný model v sezení = neuložené změny. */
  private saved: Model | null = null;
  /** Otisk souboru při otevření nebo posledním uložení – jiný na disku = mezitím ho uložil někdo jiný. */
  private stamp: string | null = null;
  /** Jméno MCP → jméno v registru / sezení. */
  private readonly byMcp = new Map<string, ToolDescription>();
  private readonly known: Set<string>;
  /** Otevřené listy PDF (pdf_open); s projektem nesouvisí. */
  private readonly sheets = new Sheets();
  private readonly registry = createCoreRegistry();

  /** Nástroje mostu (ne registru a sezení). */
  private readonly own: ReadonlySet<string>;

  constructor() {
    const own = [
      ...GUIDE_TOOLS,
      ...PROJECT_TOOLS,
      ...TEMPLATE_TOOLS,
      ...STANDARDS_TOOLS,
      ...CLIP_TOOLS,
      ...DXF_TOOLS,
      ...SURVEY_TOOLS,
      ...SITUACE_TOOLS,
      ...LIMITS_TOOLS,
      ...QUERY_TOOLS,
      ...LIVE_TOOLS,
      ...PDF_TOOLS,
    ];
    const tools = [...own, ...aiTools()];
    this.own = new Set(own.map((t) => t.name));
    for (const t of tools) this.byMcp.set(toToolName(t.name), t);
    this.known = new Set(tools.map((t) => t.name));
  }

  listTools(): McpTool[] {
    return [...this.byMcp.entries()].map(([name, t]) => ({
      name,
      description: describeTool(t),
      inputSchema: objectSchema(t.inputSchema),
      annotations: annotationsOf(t),
    }));
  }

  get openPath(): string {
    return this.path;
  }

  /** GlobalId projektu v otevřeném souboru (stránka s týmž projektem se po uložení načte). */
  get projectId(): string | null {
    return this.session?.model.project.id ?? null;
  }

  /** Sezení nad otevřeným souborem (export PDF sestavuje most sám). */
  get fileSession(): AiSession | null {
    return this.session;
  }

  /** Neuložené změny v otevřeném souboru. */
  get unsaved(): boolean {
    return !!this.session && this.session.model !== this.saved;
  }

  /**
   * Volání v jednotném zápisu: command_run s podtržítkem ve jméně (drawing_render) má totéž jméno příkazu jako jinde –
   * most podle něj pozná obrázek a export PDF; bod nástroje mostu smí být i [x, y].
   */
  normalArgs(mcpName: string, args: Record<string, unknown>): Record<string, unknown> {
    const t = this.byMcp.get(mcpName);
    if ((t?.name === 'command.run' || t?.name === QUERY_TOOL) && typeof args['name'] === 'string')
      return { ...args, name: canonicalName(this.registry, args['name']) };
    return t && this.own.has(t.name) ? (coercePoints(t.inputSchema, args) as Record<string, unknown>) : args;
  }

  /**
   * Parametry nástrojů, které obsluhuje most sám (soubor, šablony, PDF, program); příkazy registru si je kontrolují
   * samy. null = v pořádku.
   */
  checkArgs(mcpName: string, args: Record<string, unknown>): McpResult | null {
    const t = this.byMcp.get(mcpName);
    if (!t || !this.own.has(t.name)) return null;
    const bad = validate(t.inputSchema, args);
    return bad.length ? error('invalid-params', bad.slice(0, 5).join('; ')) : null;
  }

  /** Popis nástroje k jménu z MCP (stair_create → stair.create). */
  tool(mcpName: string): ToolDescription | undefined {
    return this.byMcp.get(mcpName);
  }

  /** Výsledek nástroje pro klienta MCP: kresba jako obrázek PNG, jinak JSON s doplněným `tool` u oprav. */
  reply(name: string, data: unknown, args: Record<string, unknown> = {}): McpResult {
    if (replyName(name, args) === 'drawing.render') return imageReply(data, toolArgs(name, args));
    if (name === 'app.capture') return captureReply(data as LiveCapture);
    return { content: [text(withToolNames(data, this.known))] };
  }

  /** query_run: jméno musí být dotaz jen pro čtení (Router i přímé volání). */
  queryProblem(args: Record<string, unknown>): McpResult | null {
    return queryProblem(this.registry, args);
  }

  callTool(mcpName: string, args: Record<string, unknown> = {}): McpResult {
    const t = this.byMcp.get(mcpName);
    if (!t) return error('unknown-tool', `Nástroj ${mcpName} neexistuje (seznam nástrojů)`);
    if (t.name === GUIDE_TOOL) return guideReply(args['topic']);
    if (t.name === QUERY_TOOL) return this.queryProblem(args) ?? this.callTool(RUN_TOOL, args);
    try {
      if (t.name === 'project.open') return this.open(args);
      if (t.name === 'project.save') return this.save(args);
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      throw e;
    }
    if (TEMPLATE_TOOL_NAMES.has(t.name) || STANDARDS_TOOL_NAMES.has(t.name) || PDF_TOOL_NAMES.has(t.name))
      return error('async', `${mcpName} běží přes Router (templateTool, standardsTool, pdfTool)`);
    if (t.name.startsWith('app.'))
      return error('no-app', 'Žádná stránka BIM-light není připojená (app_list)');
    // Hledání v registru projekt nepotřebuje – AI se smí rozhlédnout, než něco otevře.
    if (!this.session && t.name === 'command.find')
      return { content: [text(findCommands(this.registry, args))] };
    if (!this.session)
      return error(
        'no-project',
        'Nejdřív otevři projekt: project_open {path}, nebo pracuj v otevřeném programu: app_list, app_use',
      );
    try {
      if (t.name === 'clipboard.saveFile') return clipSave(this.session, args);
      if (t.name === 'clipboard.pasteFile') return clipPaste(this.session, args, this.known);
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      throw e;
    }
    const r = this.session.call(t.name, args);
    if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    return this.reply(t.name, r.data, args);
  }

  private open(args: Record<string, unknown>): McpResult {
    const path = String(args['path'] ?? '');
    const sample = typeof args['sample'] === 'string' ? args['sample'] : undefined;
    const blocked = this.openBlocked(args);
    if (blocked) return blocked;
    const o = openProject(path, { create: args['create'] === true, ...(sample ? { sample } : {}) });
    const info = { path: o.path, created: o.created, migratedFrom: o.migratedFrom ?? null, issues: o.issues };
    return this.adopt(o.model, o.path, info);
  }

  /** Otevřený soubor = nové sezení nad modelem; vrací souhrn projektu. */
  private adopt(model: Model, path: string, info: Record<string, unknown>): McpResult {
    this.session = new AiSession(model, {
      toolset: [...STAIR_TOOLSET, ...CLIP_CORE_TOOLS, 'template.pack', ...STANDARDS_CORE_TOOLS],
    });
    this.saved = model;
    this.path = path;
    this.stamp = fileStamp(path);
    const summary = this.session.call('project.summary').data;
    return { content: [text({ ...info, view3d: NO_3D_HINT, summary })] };
  }

  /**
   * Nástroje převzetí nastavení (project_applyStandards, project_templateStatus, template_update): zdroj čte
   * most z disku; `call` = volání jádra v připojené stránce, jinak sezení nad souborem.
   */
  async standardsTool(name: string, args: Record<string, unknown>, call?: CoreCall): Promise<McpResult> {
    const session = this.session;
    if (!call && !session) return error('no-project', 'Nejdřív otevři projekt (project_open)');
    const run: CoreCall = call ?? ((n, a) => Promise.resolve((session as AiSession).call(n, a)));
    const r = await standardsTool(name, args, run);
    return r.ok ? { content: [text(r.data)] } : error(r.code, r.message);
  }

  /** Čtení výkresu PDF (pdf_open, pdf_query, pdf_render) – stejně v souboru i v programu. */
  pdfTool(name: string, args: Record<string, unknown>, model?: ModelOutlines): Promise<McpResult> {
    return pdfTool(this.sheets, name, args, model);
  }

  /** Odkazy $sheet v argumentech příkazu nahradí obrysy otevřených listů PDF (PM3); chyba = RefQueryError. */
  sheetRefs = (args: Record<string, unknown>) => resolveSheetRefs(this.sheets, args);

  /** Nástroje šablon (template_list, template_saveAs, project_newFromTemplate). */
  async templateTool(name: string, args: Record<string, unknown>): Promise<McpResult> {
    try {
      if (name === 'template.list') return { content: [text(await listTemplates(args))] };
      if (name === 'template.saveAs') {
        if (!this.session) return error('no-project', 'Nejdřív otevři projekt (project_open)');
        const parts = args['parts'] ?? {};
        const r = this.session.call('template.pack', { parts });
        if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
        const saved = await saveTemplate((r.data as { project: Model }).project, args);
        return { content: [text({ ...saved, summary: (r.data as { summary: unknown }).summary })] };
      }
      const blocked = this.openBlocked(args);
      if (blocked) return blocked;
      const path = checkNewPath(String(args['path'] ?? ''));
      const nameArg = typeof args['name'] === 'string' ? args['name'] : '';
      const model = await modelFromTemplate(args, nameArg || baseName(path));
      writeProject(path, model);
      return this.adopt(model, path, { path, created: true, template: templateInfo(model) });
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      if (e instanceof Error) return error('template', e.message);
      throw e;
    }
  }

  /** Otevřená dávka nebo neuložené změny brání otevření jiného souboru. */
  private openBlocked(args: Record<string, unknown>): McpResult | null {
    if (this.session?.batchOpen)
      return error(
        'batch-open',
        'Dávka je otevřená – nejdřív ai_batch commit nebo rollback, pak otevři jiný soubor',
      );
    if (this.unsaved && args['discard'] !== true)
      return error(
        'unsaved',
        `${this.path} má neuložené změny – project_save, nebo project_open s discard: true`,
      );
    return null;
  }

  private save(args: Record<string, unknown>): McpResult {
    if (!this.session) return error('no-project', 'Není otevřený žádný projekt (project_open)');
    if (this.session.batchOpen)
      return error('batch-open', 'Dávka je otevřená – nejdřív ai_batch commit (nebo rollback), pak ulož');
    const given = typeof args['path'] === 'string' ? args['path'] : undefined;
    const target = saveTarget(this.path, given, args['overwrite'] === true);
    const other = pathKey(target) !== pathKey(this.path);
    const now = fileStamp(target);
    if (!other && now !== null && now !== this.stamp && args['overwrite'] !== true)
      return error('changed-on-disk', changedOnDisk(target));
    const kept = beforeOverwrite(target, args['overwrite'] === true);
    writeProject(target, this.session.model);
    this.saved = this.session.model;
    this.path = target;
    this.stamp = fileStamp(target);
    return {
      content: [text({ saved: target, ...kept, hint: 'Na webu: Soubor › Otevřít a vyber tento soubor.' })],
    };
  }
}
