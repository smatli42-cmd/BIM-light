// Most k AI (etapa K0, navrh-schodiste-2 část 3): nástroje pro klienta MCP nad jedním projektovým souborem.
// Nástroje sady jsou z registru jádra přes AiSession (základ 15 – popisy a schémata se nepíšou ručně); tady
// přibývají jen nástroje souboru (project.open / project.save) a převod obrázku na PNG. Bez přenosu (stdio)
// – ten je v main.ts, takže most jde testovat bez sítě.
import { AiSession, aiTools, type Model, type ToolDescription } from '@bim-light/core';
import { FileError, openProject, saveTarget, writeProject } from './files.ts';
import { toMcpName, withToolNames } from './names.ts';
import { svgToPng } from './png.ts';
import { PROJECT_TOOLS } from './project-tools.ts';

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
const error = (code: string, message: string): McpResult => ({
  content: [text({ ok: false, error: { code, message } })],
  isError: true,
});

/** Popis pro AI: text z registru, příklady volání a u zápisu zásady odpovědi. */
function describe(t: ToolDescription): string {
  const examples = (t.examples ?? []).map((e) => `  ${toMcpName(t.name)} ${JSON.stringify(e)}`);
  const write = t.readOnly
    ? ''
    : '\nZápis vrací diff (co přibylo / zmizelo / změnilo se) a findings (nálezy kontroly added / removed, ' +
      'open = kolik jich zbývá); dryRun: true = nanečisto.';
  return `${t.description}${write}${examples.length ? `\nPříklady:\n${examples.join('\n')}` : ''}`;
}

/** Schéma pro MCP: vrchol musí být objekt (i u schématu s alternativami oneOf). */
const objectSchema = (s: ToolDescription['inputSchema']) =>
  ({ type: 'object', ...s }) as unknown as Record<string, unknown>;

/** Nástroje, které mohou zahodit nebo přepsat práci (klient MCP je může nechat potvrdit). */
const DESTRUCTIVE = new Set(['stair.delete', 'project.open', 'project.save']);

export class Bridge {
  private session: AiSession | null = null;
  private path = '';
  /** Model naposledy otevřený nebo uložený – jiný model v sezení = neuložené změny. */
  private saved: Model | null = null;
  /** Jméno MCP → jméno v registru / sezení. */
  private readonly byMcp = new Map<string, ToolDescription>();
  private readonly known: Set<string>;

  constructor() {
    const tools = [...PROJECT_TOOLS, ...aiTools()];
    for (const t of tools) this.byMcp.set(toMcpName(t.name), t);
    this.known = new Set(tools.map((t) => t.name));
  }

  listTools(): McpTool[] {
    return [...this.byMcp.entries()].map(([name, t]) => ({
      name,
      description: describe(t),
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
    if (!this.session) return error('no-project', 'Nejdřív otevři projekt: project_open {path}');
    const r = this.session.call(t.name, args);
    if (!r.ok) return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    if (t.name === 'drawing.render') return this.image(r.data);
    return { content: [text(withToolNames(r.data, this.known))] };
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
    const o = openProject(path, { create: args['create'] === true, ...(sample ? { sample } : {}) });
    this.session = new AiSession(o.model);
    this.saved = o.model;
    this.path = o.path;
    const summary = this.session.call('project.summary').data;
    const info = { path: o.path, created: o.created, migratedFrom: o.migratedFrom ?? null, issues: o.issues };
    return { content: [text({ ...info, summary })] };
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
