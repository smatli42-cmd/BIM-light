// Nástroje mostu naživo (navrh-most-nazivo část 3, etapy M1 a M2 – snímek, pohled, výběr v live-view-tools.ts): popisy ve stejném tvaru jako nástroje registru
// (ToolDescription), aby šly do seznamu pro AI stejnou cestou (základ 15). Model nemění – vybírají stránku
// a čtou stav programu. Stránka přijme jen nástroje z LIVE_PAGE_TOOLS (žádný kód, žádné soubory); command.run
// v nich spustí jen jméno z registru (sezení AI jiné odmítne).
import type { ToolDescription } from '../commands/registry.ts';
import { COMMAND_TOOLS } from './command-tools.ts';
import { LIVE_LOG_TOOL } from './live-log.ts';
import { LIVE_VIEW_TOOLS, type LiveAppError } from './live-view-tools.ts';
import { SESSION_TOOLS, STAIR_TOOLSET, STANDARDS_CORE_TOOLS } from './toolset.ts';

const EMPTY = { type: 'object', properties: {}, additionalProperties: false } as const;

export const LIVE_TOOLS: readonly ToolDescription[] = [
  {
    name: 'app.list',
    description:
      'Připojené stránky BIM-light (uživatel klikl Soubor › Připojit AI): appId, název projektu, adresa, verze ' +
      'programu, busy = projekt právě upravuje AI (dávka). bridge = tento most (port, složka, čas spuštění) – ' +
      'podle něj uživatel v nabídce Připojit AI pozná, ke kterému oknu se připojit; když se ptá, řekni mu je. ' +
      'Dokud toto okno nepracuje ve stránce, app_list zároveň „volá“ (calling, 2 min): řekni uživateli, ať ' +
      'klikne Soubor › Připojit AI – tlačítko tohoto okna bude první se „volá vás“ a stránka se k jedinému ' +
      'volajícímu připojí sama; pak znovu app_list a app_use. bridgeError = všechny porty mostu drží jiná ' +
      'okna – řekni to uživateli. ' +
      'label = čemu se v tomto okně věnuješ (2–4 slova, např. „pult recepce“) – uživatel podle něj okno pozná. ' +
      'waiting u stránky = uživatel ještě vybírá okno. update = most a program jsou různě staré, řekni to uživateli. ' +
      'Bez cesty k souboru pracuj v otevřeném programu: app_list, pak app_use.',
    inputSchema: {
      type: 'object',
      properties: { label: { type: 'string', description: 'čemu se v tomto okně věnuješ (do 40 znaků)' } },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{ label: 'pult recepce' }, {}],
  },
  {
    name: 'app.use',
    description:
      'Pracovat v připojené stránce: další nástroje (project_summary, stair_create, ai_batch…) běží v projektu, ' +
      'který má uživatel otevřený, a změny vidí hned na plátně. Bez appId vybere jedinou připojenou stránku. ' +
      'project_open s cestou přepne zpět na práci se souborem.',
    inputSchema: {
      type: 'object',
      properties: { appId: { type: 'string', description: 'id stránky z app_list' } },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{}, { appId: 'app-2' }],
  },
  {
    name: 'app.state',
    description:
      'Stav programu v připojené stránce: projekt (název, soubor, neuložené změny), aktivní pohled (podlaží, ' +
      'styl, měřítko, 2D / 3D), okna, výběr podle druhů, nástroj, posledních 10 kroků Zpět, otevřená dávka AI ' +
      'a počty prvků; errors = chyby programu od připojení (nejnovější poslední) a se source drawing co ' +
      'teď nejde spočítat nebo nakreslit (místnost bez plochy, prvek chybějící v otevřeném okně). Po zápisu ověř, že změna je ' +
      'v programu a že nepřibyla chyba. lateCalls = zápisy, na které program neodpověděl včas (chyba timeout), a jestli ' +
      'se provedly: done / failed / skipped / waiting / unknown. disconnects = kdy se stránka odpojila, při jakém volání a jak ' +
      'dlouho čekalo; lastCrash = program minule skončil nečekaně (podrobně app_log).',
    inputSchema: EMPTY,
    readOnly: true,
    examples: [{}],
  },
  LIVE_LOG_TOOL,
  ...LIVE_VIEW_TOOLS,
];

/**
 * Nástroje, které stránka přijme od mostu: sada schodiště, převzetí nastavení (zdroj posílá most), dávka
 * a krok zpět, obecný přístup k registru (command.find / command.run – jen jména registru), stav programu.
 */
export const LIVE_PAGE_TOOLS: ReadonlySet<string> = new Set([
  ...STAIR_TOOLSET,
  ...STANDARDS_CORE_TOOLS,
  ...SESSION_TOOLS.map((t) => t.name),
  ...COMMAND_TOOLS.map((t) => t.name),
  'app.state',
  LIVE_LOG_TOOL.name,
  ...LIVE_VIEW_TOOLS.map((t) => t.name),
]);

/** Odpověď `app.state` (stránka ji skládá ze stavu rozhraní, most ji jen předá). */
export interface LiveAppState {
  readonly project: {
    readonly name: string;
    readonly fileName: string | null;
    readonly unsaved: boolean;
    /** Soubor na disku změnil někdo jiný, v programu je stará verze (věta pro AI); null = nic se neví. */
    readonly fileChanged: string | null;
    readonly schemaVersion: number;
  };
  readonly view: {
    readonly id: string;
    readonly name: string;
    readonly storey: { readonly id: string; readonly name: string } | null;
    readonly style: string | null;
    readonly scale: number;
    /** Kde se pracuje: 2D půdorys, nebo 3D okno. */
    readonly mode: '2d' | '3d';
    /** Otevřené 3D okno (jeho 3D pohled), nebo null. */
    readonly view3d: { readonly id: string; readonly name: string } | null;
  } | null;
  readonly windows: readonly { readonly viewId: string; readonly name: string; readonly active: boolean }[];
  readonly selection: Readonly<Record<string, readonly string[]>>;
  readonly tool: string;
  readonly undo: readonly string[];
  /** Otevřená dávka AI (název kroku), nebo null. */
  readonly batch: string | null;
  /** Okno AI v aplikaci (K6): idle / running / preview. */
  readonly aiWindow: string;
  readonly counts: Readonly<Record<string, number>>;
  /** Chyby programu od připojení (nejvýš LIVE_ERRORS_SHOWN, nejnovější poslední) a kolik jich bylo celkem. */
  readonly errors: readonly LiveAppError[];
  readonly errorCount: number;
  /** Program minule skončil nečekaně: kdy a při jakém kroku (celý záznam app.log). */
  readonly lastCrash?: { readonly at: string; readonly step: string };
}
