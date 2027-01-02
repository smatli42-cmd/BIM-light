// Přepínač mostu „soubor / program“ (navrh-most-nazivo část 4, M1). Nástroje sady mají stejná jména i výsledky,
// liší se jen, kde běží: v souboru (Bridge nad AiSession v Node), nebo v připojené stránce BIM-light (LivePages –
// stránka je spustí svým AiSession nad živým editorem). app_list / app_use / app_state vybírají stránku a čtou
// stav programu; project_open s cestou přepne zpět na soubor; project_save v programu jen poradí (RC 4).
import { error, TEMPLATE_TOOL_NAMES, type Bridge, type McpResult, type McpTool } from './bridge.ts';
import { DXF_TOOL, dxfRunArgs } from './dxf-tools.ts';
import { SURVEY_TOOL, surveyRunArgs } from './survey-tool.ts';
import { FileError } from './files.ts';
import { GUIDE_TOOL } from './guides.ts';
import { QUERY_TOOL, RUN_TOOL } from './query-tool.ts';
import { noticeText, pageNotice, type UpdateNotice } from './freshness.ts';
import type { LivePages, PageInfo } from './live-pages.ts';
import { isPdfExport, RefQueryError } from '@bim-light/core';
import { exportFromApp, exportFromFile, PDF_TIMEOUT_MS } from './pdf-export/tool.ts';
import { hasSheetRef } from './pdf/sheet-ref.ts';
import { unverified, type ModelOutlines } from './pdf/compare-tool.ts';
import { PDF_TOOL_NAMES } from './pdf/tools.ts';
import { fetchSiteLimits, LIMITS_TOOL } from './limits-tool.ts';
import { fetchBackdrops, NETWORK_TOOL, networkInfo, SITUACE_TOOL } from './situace-tool.ts';
import { LIVE_WARNING, reloadPages, withField } from './live-reload.ts';
import { STANDARDS_TOOL_NAMES, type CoreCall } from './standards-tools.ts';
import { cleanLabel } from './window-name.ts';

/** Kde se vybírá projekt – tady se hlásí zastaralý most nebo program. */
const UPDATE_TOOLS = new Set(['app.list', 'app.use', 'project.open', 'project.newFromTemplate']);

const LOST =
  'Program, ve kterém se pracovalo, je odpojený; rozpracovaná dávka se vrátila a nic se nezapsalo. Zavolej app_list: ' +
  'obvykle se do půl minuty připojí sám, jinak ho připojí uživatel (Soubor › Připojit AI); pak app_use. Do souboru přejdeš jen výslovně: project_open ' +
  '(jeho dřívější neuložené změny uloží project_save).';

const waitingMessage = (port: number) =>
  `Uživatel v programu ještě nevybral okno. Řekni mu, ať v nabídce Připojit AI klikne na tlačítko „volá vás“ s portem ${port}, ` +
  'pak znovu app_use.';

const text = (data: unknown): McpResult => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

/** Nástroje souborů, které v programu nedávají smysl (most na disk projektu nesahá – RC 4). */
const FILE_ONLY: Record<string, string> = {
  'project.save':
    'V otevřeném programu ukládá uživatel: Soubor › Uložit (Ctrl+S). Řekni mu to; most na disk nesahá.',
  'clipboard.saveFile': 'Přenos přes soubor .bimmod jde zatím jen v režimu souboru (project_open s cestou).',
  'clipboard.pasteFile': 'Přenos přes soubor .bimmod jde zatím jen v režimu souboru (project_open s cestou).',
  'template.saveAs':
    'V otevřeném programu ukládá šablonu uživatel: Soubor › Uložit jako šablonu…. Řekni mu to; most ukládá šablony jen ze souboru (project_open).',
  'template.update':
    'V otevřeném programu ukládá nastavení do šablony uživatel: Soubor › Uložit do šablony…. Řekni mu to; most zapisuje šablony jen ze souboru (project_open).',
};

/** Port mostu naživo na požádání (live-port.ts); bez něj (testy) port spravuje volající. */
export interface LiveOpener {
  open(): Promise<void>;
  fullError(): string | null;
}

/** Je složka mostu aktuální? (freshness.ts); bez něj (testy) se nekontroluje. */
export interface UpdateCheck {
  notice(): Promise<UpdateNotice | null>;
}

/** Nástroje, které fungují i po odpojení programu a nic nemění. */
const SAFE_WHEN_LOST = new Set(['command.find', GUIDE_TOOL, 'template.list']);

export class Router {
  private appId: string | null = null;
  /** Program se odpojil během práce: další zápis nesmí potichu skončit v dřív otevřeném souboru. */
  private lost = false;
  /** Počet rozdělaných volání. */
  private running = 0;

  constructor(
    private readonly bridge: Bridge,
    private readonly pages: LivePages,
    private readonly live?: LiveOpener,
    private readonly updates?: UpdateCheck,
  ) {}

  listTools(): McpTool[] {
    return this.bridge.listTools();
  }

  /** Režim: 'app' = nástroje běží v připojené stránce. */
  get mode(): 'file' | 'app' {
    return this.appId ? 'app' : 'file';
  }

  /** Počká, až doběhnou rozdělaná volání (konec mostu nesmí utnout zápis ani odpověď), nejdéle `limitMs`. */
  async idle(limitMs: number): Promise<void> {
    const end = Date.now() + limitMs;
    while (this.running && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
  }

  async callTool(mcpName: string, given: Record<string, unknown> = {}): Promise<McpResult> {
    this.running++;
    try {
      const args = this.bridge.normalArgs(mcpName, given);
      const bad = this.bridge.checkArgs(mcpName, args);
      return bad ?? (await this.withUpdate(mcpName, await this.resolved(mcpName, args)));
    } catch (e) {
      // Pád nástroje je pro AI čitelná chyba, ne chyba protokolu.
      console.error(e);
      return error('exception', `${mcpName} selhal: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      this.running--;
    }
  }

  /** Volání s odkazy na obrysy výkresu PDF nahrazenými body. */
  private async resolved(mcpName: string, args: Record<string, unknown>): Promise<McpResult> {
    const t = this.bridge.tool(mcpName);
    if (!t || PDF_TOOL_NAMES.has(t.name) || !hasSheetRef(args)) return this.run(mcpName, args);
    // Odkaz na obrys výkresu PDF (PM3): most ho nahradí body před spuštěním; chybný = nic se nezapíše.
    let ref: ReturnType<Bridge['sheetRefs']>;
    try {
      ref = this.bridge.sheetRefs(args);
    } catch (e) {
      if (e instanceof RefQueryError) return error('sheet-ref', e.message);
      throw e;
    }
    return withField(await this.run(mcpName, ref.args), 'resolved', ref.resolved);
  }

  /** Zastaralý most nebo stránka: zpráva `update` tam, kde se vybírá projekt; u chyby do textu. */
  private async withUpdate(mcpName: string, r: McpResult): Promise<McpResult> {
    const name = this.bridge.tool(mcpName)?.name ?? '';
    if (!UPDATE_TOOLS.has(name)) return r;
    const app = this.pages.list().find((a) => a.appId === this.appId);
    const update =
      (await this.updates?.notice()) ?? (this.updates && app ? pageNotice(app.schemaVersion) : null);
    if (!update) return r;
    const c = r.content[0];
    if (!r.isError || c?.type !== 'text') return withField(r, 'update', update);
    const { error: e } = JSON.parse(c.text) as { error: { code: string; message: string } };
    return error(e.code, `${e.message} ${noticeText(update)}`);
  }

  private async run(mcpName: string, args: Record<string, unknown>): Promise<McpResult> {
    const t = this.bridge.tool(mcpName);
    if (!t) return this.bridge.callTool(mcpName, args);
    // Návod má most u sebe a stránka ho nezná (nález z praxe 31. 12. 2026).
    if (t.name === GUIDE_TOOL) return this.bridge.callTool(mcpName, args);
    if (t.name === QUERY_TOOL) return this.bridge.queryProblem(args) ?? this.run(RUN_TOOL, args);
    if (t.name === 'pdf.compare' || t.name === 'pdf.overlay') return this.compare(t.name, args);
    // Výkres PDF čte most sám, ať je připojený program, nebo soubor (navrh-pdf-podklad 5).
    if (PDF_TOOL_NAMES.has(t.name)) return this.bridge.pdfTool(t.name, args);
    if (t.name === DXF_TOOL) return this.runFile(() => dxfRunArgs(args));
    if (t.name === SURVEY_TOOL)
      return this.runFile(() => surveyRunArgs(args, new Date().toISOString().slice(0, 10)));
    if (t.name === NETWORK_TOOL) return networkInfo(args);
    if (t.name === LIMITS_TOOL)
      return fetchSiteLimits(args, (name, a) => this.run('command_run', { name, args: a }));
    if (t.name === SITUACE_TOOL)
      return fetchBackdrops(
        args,
        (name, a) => this.run('command_run', { name, args: a }),
        (write) => this.inBatch('Podklady situace', write),
      );
    // Nástroj programu otevře port mostu naživo (jen okno, které program potřebuje, drží port).
    if (t.name.startsWith('app.')) await this.live?.open();
    if (t.name === 'app.list') {
      this.pages.setLabel(cleanLabel(args['label']));
      return text(this.listing());
    }
    if (t.name === 'app.use') return this.use(args);
    if (t.name === 'project.open' || t.name === 'project.newFromTemplate') {
      const r =
        t.name === 'project.open'
          ? this.bridge.callTool(mcpName, args)
          : await this.bridge.templateTool(t.name, args);
      // Okno je připojené k programu: AI se to dozví, ať nepracuje potichu v souboru (hlášení 2026-12-09).
      const live = this.appId !== null || this.pages.list().length > 0;
      if (!r.isError) this.release(false);
      return live ? withField(r, 'liveWarning', LIVE_WARNING) : r;
    }
    if (t.name === 'template.list') return this.bridge.templateTool(t.name, args);
    if (this.mode === 'file' && (t.name === 'app.state' || !this.bridge.openPath)) this.autoUse();
    // Neuložená práce v souboru z doby před připojením programu musí jít uložit i po jeho odpojení.
    const rescue = t.name === 'project.save' && this.bridge.unsaved;
    if (this.lost && !rescue && !SAFE_WHEN_LOST.has(t.name)) return error('disconnected', LOST);
    if (this.mode === 'file' && t.name.startsWith('app.') && this.pages.list().some((a) => a.waiting))
      return error('waiting', waitingMessage(this.pages.port()));
    if (this.mode === 'file') {
      if (t.name === 'project.save') return this.save(mcpName, args);
      if (STANDARDS_TOOL_NAMES.has(t.name)) return this.bridge.standardsTool(t.name, args);
      const session = isPdfExport(t.name, args) ? this.bridge.fileSession : null;
      if (session) return exportFromFile(session, t.name, args);
      return TEMPLATE_TOOL_NAMES.has(t.name)
        ? this.bridge.templateTool(t.name, args)
        : this.bridge.callTool(mcpName, args);
    }
    const hint = FILE_ONLY[t.name];
    if (hint) return error('live', hint);
    // Převzetí nastavení v programu: zdroj přečte most z disku, sloučení udělá jádro ve stránce.
    if (STANDARDS_TOOL_NAMES.has(t.name)) return this.bridge.standardsTool(t.name, args, this.liveCall());
    if (isPdfExport(t.name, args)) return exportFromApp(this.liveCall(PDF_TIMEOUT_MS), t.name, args);
    return this.forward(t.name, args);
  }

  /** Zápisy jako jedna dávka; je-li už otevřená, begin se odmítne a zápisy zůstanou v ní. */
  private async inBatch<T>(label: string, write: () => Promise<T>): Promise<T> {
    const own = !(await this.run('ai_batch', { action: 'begin', label })).isError;
    try {
      return await write();
    } finally {
      if (own) await this.run('ai_batch', { action: 'commit' });
    }
  }

  /** Soubor z disku (značky DXF, zaměření): čte ho most, práci udělá jádro přes command_run. */
  private async runFile(read: () => Record<string, unknown>): Promise<McpResult> {
    try {
      return await this.run('command_run', read());
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      throw e;
    }
  }

  /**
   * pdf_compare (PM4) a pdf_overlay: obrysy modelu dotazem element.outline2d (v programu i v souboru), pak
   * porovnání mostem. Každé selhání = „neověřeno“ s důvodem, ne prostá chyba (fronta-nalezu-2 PK2-1).
   */
  private async compare(name: string, args: Record<string, unknown>): Promise<McpResult> {
    const query = {
      elementIds: args['elementIds'],
      view: args['view'],
      ...(args['axes'] ? { axes: args['axes'] } : {}),
    };
    try {
      const m = await this.run('command_run', { name: 'element.outline2d', args: query });
      const t = m.content.find((c) => c.type === 'text');
      if (m.isError || !t || t.type !== 'text') return unverified(m);
      const r = await this.bridge.pdfTool(name, args, JSON.parse(t.text) as ModelOutlines);
      return r.isError ? unverified(r) : r;
    } catch (e) {
      return unverified(e);
    }
  }

  /** Uložení souboru; stránka s týmž projektem ho pak načte (výsledek `program`). */
  private async save(mcpName: string, args: Record<string, unknown>): Promise<McpResult> {
    const r = this.bridge.callTool(mcpName, args);
    const id = this.bridge.projectId;
    if (r.isError || !id) return r;
    const program = await reloadPages(this.pages, id, this.bridge.openPath);
    return program ? withField(r, 'program', program) : r;
  }

  private listing() {
    // Okno ještě nepracuje ve stránce: most „volá“ – uživatel pozná své okno v nabídce Připojit AI.
    const late = this.pages.late.rows(false);
    const gone = this.pages.disconnects.rows();
    const calling = this.mode === 'file' && this.pages.port() ? this.call() : null;
    return {
      ...(calling ? { calling } : {}),
      mode: this.mode,
      using: this.appId,
      file: this.bridge.openPath || null,
      // Tento most (port, složka, čas spuštění) – podle toho uživatel pozná tlačítko v nabídce Připojit AI.
      bridge: this.pages.port() ? this.pages.bridgeInfo() : null,
      // Všechny porty drží jiná okna: srozumitelně, ne jen bridge: null.
      ...(this.live?.fullError() ? { bridgeError: this.live.fullError() } : {}),
      apps: this.pages.list(),
      ...(late.length ? { lateCalls: late } : {}),
      ...(gone.length ? { disconnects: gone } : {}),
    };
  }

  private call() {
    const port = this.pages.port();
    const until = this.pages.startCalling();
    // Stránka už je u mostu (třeba s otevřenou nabídkou Připojit AI): „volá vás“ dostala hned. Při jediném
    // volajícím se připojí sama; volá-li víc oken, musí uživatel tlačítko vybrat (jinak app_use nedostane odpověď).
    if (this.pages.list().length)
      return {
        until,
        tellUser:
          `Stránka je u mostu. Má-li uživatel otevřenou nabídku Připojit AI, ať vybere tlačítko „volá vás“ ` +
          `(port ${port}); pak app_use.`,
      };
    return {
      until,
      tellUser:
        'Program, který uživatel k tomuto oknu už dřív připojil, se připojí sám do půl minuty: počkej 20 s a zavolej ' +
        'app_list znovu. Není-li ani pak připojený, ' +
        `řekni uživateli: v BIM-light klikni Soubor › Připojit AI. Tlačítko tohoto okna bude první se „volá vás“ ` +
        `(port ${port}); když volá jen toto okno, stránka se připojí sama. Pak znovu app_list a app_use.`,
    };
  }

  /** Jediná připojená stránka a žádný otevřený soubor (nebo dotaz na stav) = pracuje se v ní (RC 5). */
  private autoUse() {
    const apps = this.pages.list();
    const app = apps[0];
    if (app && apps.length === 1 && !app.waiting && !this.lost) this.work(app);
  }

  /** Od teď se pracuje v této stránce. */
  private work(app: PageInfo) {
    this.appId = app.appId;
    this.lost = false;
    this.pages.stopCalling();
  }

  /** Stránka už není cílem: `lost` = odpojila se, jinak se přešlo na soubor. */
  private release(lost: boolean) {
    this.appId = null;
    this.lost = lost;
  }

  private use(args: Record<string, unknown>): McpResult {
    const apps = this.pages.list();
    const wanted = typeof args['appId'] === 'string' ? args['appId'] : null;
    if (!apps.length)
      return error(
        'no-app',
        'Žádná stránka BIM-light není připojená. Uživatel otevře BIM-light a klikne Soubor › Připojit AI.',
      );
    if (!wanted && apps.length > 1)
      return error('choose-app', `Připojeno ${apps.length} stránek – vyber appId z app_list`);
    const app = wanted ? apps.find((a) => a.appId === wanted) : apps[0];
    if (!app) return error('no-app', `Stránka ${wanted} není připojená (app_list)`);
    if (app.waiting) return error('waiting', waitingMessage(this.pages.port()));
    this.work(app);
    return text({ using: app.appId, project: app.projectName, url: app.url, busy: app.busy });
  }

  private liveCall(timeoutMs?: number): CoreCall {
    return async (name, args) => {
      const r = await this.pages.call(this.appId as string, name, args, timeoutMs);
      if (!r.ok && r.error?.code === 'disconnected') this.release(true);
      return r;
    };
  }

  private async forward(name: string, args: Record<string, unknown>): Promise<McpResult> {
    const r = await this.pages.call(this.appId as string, name, args);
    if (!r.ok) {
      if (r.error?.code === 'disconnected') this.release(true);
      return error(r.error?.code ?? 'error', r.error?.message ?? 'Chyba');
    }
    const reply = this.bridge.reply(name, r.data, args);
    if (name !== 'app.state' && name !== 'app.log') return reply;
    const gone = this.pages.disconnects.rows();
    const known = gone.length ? withField(reply, 'disconnects', gone) : reply;
    if (name === 'app.log') return known;
    // Stránka odpovídá v pořadí, takže teď už je jasné, které opožděné zápisy proběhly.
    const late = this.pages.late.rows(true);
    return late.length ? withField(known, 'lateCalls', late) : known;
  }
}
