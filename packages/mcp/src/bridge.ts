// Most k AI (etapa K0, navrh-schodiste-2 část 3): nástroje pro klienta MCP nad jedním projektovým souborem.
// Nástroje sady jsou z registru jádra přes AiSession (základ 15 – popisy a schémata se nepíšou ručně); tady
// přibývají jen nástroje souboru (project.open / project.save) a převod obrázku na PNG. Bez přenosu (stdio)
// – ten je v main.ts, takže most jde testovat bez sítě.
import {
  AiSession,
  aiTools,
  describeTool,
  LIVE_TOOLS,
  objectSchema,
  STAIR_TOOLSET,
  toToolName,
  withToolNames,
  type LiveCapture,
  type Model,
  type ToolDescription,
} from '@bim-light/core';
import { baseName, checkNewPath, FileError, openProject, saveTarget, writeProject } from './files.ts';
import { imageReply } from './image-file.ts';
import type { ModelOutlines } from './pdf/compare-tool.ts';
import { resolveSheetRefs } from './pdf/sheet-ref.ts';
import { PDF_TOOL_NAMES, PDF_TOOLS, pdfTool } from './pdf/tools.ts';
import { Sheets } from './pdf/sheets.ts';
import { PROJECT_TOOLS } from './project-tools.ts';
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
  annotations: { readOnlyHint: boolean; destructiveHint?: boolean };
}

/** Snímek plátna ze stránky (most naživo M2): PNG jako obrázek MCP a popis (pohled, podlaží, měřítko, velikost). */
function captureReply(d: LiveCapture): McpResult {
  if (typeof d?.png !== 'string' || !d.png) return error('capture', 'Stránka nevrátila obrázek');
  const { png, ...info } = d;
  return { content: [{ type: 'image', data: png, mimeType: 'image/png' }, text(info)] };
}

/** Nástroje, které mohou zahodit nebo přepsat práci (klient MCP je může nechat potvrdit). */
const DESTRUCTIVE = new Set(['stair.delete', 'project.open', 'project.save', 'command.run']);

/** Jméno pro podobu výsledku: command.run s drawing.render vrátí obrázek jako drawing_render. */
export const replyName = (name: string, args: Record<string, unknown>): string =>
  name === 'command.run' && typeof args['name'] === 'string' ? args['name'] : name;

/** Parametry nástroje (u command.run vnořené v args). */
const toolArgs = (name: string, args: Record<string, unknown>): Record<string, unknown> =>
  name === 'command.run' && typeof args['args'] === 'object' && args['args']
    ? (args['args'] as Record<string, unknown>)
    : args;

/** V úvodní odpovědi souboru (fronta PK3-4): bez programu 3D obraz není. */
export const NO_3D_HINT =
  '3D vyžaduje připojený program: snímek 3D (app_view, app_capture) jde jen po app_list → app_use; ' +
  'drawing_render kreslí jen 2D pohledy a řezy.';

/** Nástroje šablon běží asynchronně (složka šablon přes Platform) – volá je Router přes templateTool. */
export const TEMPLATE_TOOL_NAMES = new Set(TEMPLATE_TOOLS.map((t) => t.name));

export class Bridge {
  private session: AiSession | null = null;
  private path = '';
  /** Model naposledy otevřený nebo uložený – jiný model v sezení = neuložené změny. */
  private saved: Model | null = null;
  /** Jméno MCP → jméno v registru / sezení. */
  private readonly byMcp = new Map<string, ToolDescription>();
  private readonly known: Set<string>;
  /** Otevřené listy PDF (pdf_open); s projektem nesouvisí. */
  private readonly sheets = new Sheets();

  constructor() {
    const tools = [
      ...PROJECT_TOOLS,
      ...TEMPLATE_TOOLS,
      ...STANDARDS_TOOLS,
      ...CLIP_TOOLS,
      ...LIVE_TOOLS,
      ...PDF_TOOLS,
      ...aiTools(),
    ];
    for (const t of tools) this.byMcp.set(toToolName(t.name), t);
    this.known = new Set(tools.map((t) => t.name));
  }

  listTools(): McpTool[] {
    return [...this.byMcp.entries()].map(([name, t]) => ({
      name,
      description: describeTool(t),
      inputSchema: objectSchema(t.inputSchema),
      annotations: {
        readOnlyHint: t.readOnly,
        ...(DESTRUCTIVE.has(t.name) ? { destructiveHint: true } : {}),
      },
    }));
  }

  get openPath(): string {
    return this.path;
  }

  /** GlobalId projektu v otevřeném souboru (stránka s týmž projektem se po uložení načte). */
  get projectId(): string | null {
    return this.session?.model.project.id ?? null;
  }

  /** Popis nástroje k jménu z MCP (stair_create → stair.create). */
  tool(mcpName: string): ToolDescription | undefined {
    return this.byMcp.get(mcpName);
  }

  /** Výsledek nástroje pro klienta MCP: kresba jako obrázek PNG, jinak JSON s doplněným `tool` u oprav. */
  reply(name: string, data: unknown, args: Record<string, unknown> = {}): McpResult {
    if (replyName(name, args) === 'drawing.render') return imageReply(data, toolArgs(name, args)['path']);
    if (name === 'app.capture') return captureReply(data as LiveCapture);
    return { content: [text(withToolNames(data, this.known))] };
  }

  callTool(mcpName: string, args: Record<string, unknown> = {}): McpResult {
    const t = this.byMcp.get(mcpName);
    if (!t) return error('unknown-tool', `Nástroj ${mcpName} neexistuje (seznam nástrojů)`);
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
      return this.adopt(model, path, { path, created: true, template: model.project.templateRef });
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
    if (this.session && this.session.model !== this.saved && args['discard'] !== true)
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
    writeProject(target, this.session.model);
    this.saved = this.session.model;
    this.path = target;
    return { content: [text({ saved: target, hint: 'Na webu: Soubor › Otevřít a vyber tento soubor.' })] };
  }
}
