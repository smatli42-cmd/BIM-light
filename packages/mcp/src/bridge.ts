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
  type ClipPackage,
  type LiveCapture,
  type Model,
  type ToolDescription,
} from '@bim-light/core';
import { baseName, checkNewPath, FileError, openProject, saveTarget, writeProject } from './files.ts';
import { svgToPng } from './png.ts';
import { PROJECT_TOOLS } from './project-tools.ts';
import { checkClipPath, CLIP_CORE_TOOLS, CLIP_TOOLS, readClipFile, writeClipFile } from './clip-tools.ts';
import { listTemplates, modelFromTemplate, saveTemplate, TEMPLATE_TOOLS } from './template-tools.ts';

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; destructiveHint?: boolean };
}

export type McpContent = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

export interface McpResult {
  [key: string]: unknown;
  content: McpContent[];
  isError?: boolean;
}

const text = (data: unknown): McpContent => ({ type: 'text', text: JSON.stringify(data) });
export const error = (code: string, message: string): McpResult => ({
  content: [text({ ok: false, error: { code, message } })],
  isError: true,
});

/** Snímek plátna ze stránky (most naživo M2): PNG jako obrázek MCP a popis (pohled, podlaží, měřítko, velikost). */
function captureReply(d: LiveCapture): McpResult {
  if (typeof d?.png !== 'string' || !d.png) return error('capture', 'Stránka nevrátila obrázek');
  const { png, ...info } = d;
  return { content: [{ type: 'image', data: png, mimeType: 'image/png' }, text(info)] };
}

/** Nástroje, které mohou zahodit nebo přepsat práci (klient MCP je může nechat potvrdit). */
const DESTRUCTIVE = new Set(['stair.delete', 'project.open', 'project.save']);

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

  constructor() {
    const tools = [...PROJECT_TOOLS, ...TEMPLATE_TOOLS, ...CLIP_TOOLS, ...LIVE_TOOLS, ...aiTools()];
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

  /** Popis nástroje k jménu z MCP (stair_create → stair.create). */
  tool(mcpName: string): ToolDescription | undefined {
    return this.byMcp.get(mcpName);
  }

  /** Výsledek nástroje pro klienta MCP: kresba jako obrázek PNG, jinak JSON s doplněným `tool` u oprav. */
  reply(name: string, data: unknown): McpResult {
    if (name === 'drawing.render') return this.image(data);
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
    if (TEMPLATE_TOOL_NAMES.has(t.name)) return error('async', `${mcpName} běží přes Router (templateTool)`);
    if (t.name.startsWith('app.'))
      return error('no-app', 'Žádná stránka BIM-light není připojená (app_list)');
    if (!this.session)
      return error(
        'no-project',
        'Nejdřív otevři projekt: project_open {path}, nebo pracuj v otevřeném programu: app_list, app_use',
      );
    try {
      if (t.name === 'clipboard.saveFile') return this.clipSave(this.session, args);
      if (t.name === 'clipboard.pasteFile') return this.clipPaste(this.session, args);
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      throw e;
    }
    const r = this.session.call(t.name, args);
    if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    return this.reply(t.name, r.data);
  }

  /** Výběr do souboru .bimmod (kopie mezi projekty). */
  private clipSave(session: AiSession, args: Record<string, unknown>): McpResult {
    const path = checkClipPath(String(args['path'] ?? ''));
    const r = session.call('clipboard.pack', { ids: args['ids'] ?? [] });
    if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    const pkg = r.data as ClipPackage;
    writeClipFile(path, pkg, args['overwrite'] === true);
    const kinds = Object.fromEntries(Object.entries(pkg.selection).map(([k, v]) => [k, v?.length ?? 0]));
    const hint = 'Otevři cílový projekt (project_open) a vlož clipboard_pasteFile {path, storeyId, point}.';
    return { content: [text({ saved: path, from: pkg.source.projectName, selection: kinds, hint })] };
  }

  /** Soubor .bimmod do otevřeného projektu (jeden zápis = jeden krok Zpět, v dávce její součást). */
  private clipPaste(session: AiSession, args: Record<string, unknown>): McpResult {
    const { path, ...rest } = args;
    const pkg = readClipFile(String(path ?? ''));
    const info = session.call('clipboard.inspect', { package: pkg });
    if (!info.ok) return error(info.error?.code ?? 'error', info.error?.message ?? 'Chyba');
    const r = session.call('clipboard.paste', { ...rest, package: pkg });
    if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    const { definitions, source } = info.data as { definitions: unknown; source: unknown };
    const data = { ...(r.data as object), source, definitions };
    return { content: [text(withToolNames(data, this.known))] };
  }

  private image(data: unknown): McpResult {
    const d = data as { svg: string; width: number; height: number; caption: string; kind: string };
    const png = svgToPng(d.svg);
    return {
      content: [
        { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
        text({ kind: d.kind, width: d.width, height: d.height, caption: d.caption }),
      ],
    };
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
      toolset: [...STAIR_TOOLSET, ...CLIP_CORE_TOOLS, 'template.pack'],
    });
    this.saved = model;
    this.path = path;
    const summary = this.session.call('project.summary').data;
    return { content: [text({ ...info, summary })] };
  }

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
