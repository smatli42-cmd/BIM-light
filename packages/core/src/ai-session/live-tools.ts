// Nástroje mostu naživo (navrh-most-nazivo část 3, etapa M1): popisy ve stejném tvaru jako nástroje registru
// (ToolDescription), aby šly do seznamu pro AI stejnou cestou (základ 15). Model nemění – vybírají stránku
// a čtou stav programu. Stránka přijme jen nástroje z LIVE_PAGE_TOOLS (žádný kód, žádné soubory).
import type { ToolDescription } from '../commands/registry.ts';
import { SESSION_TOOLS, STAIR_TOOLSET } from './toolset.ts';

const EMPTY = { type: 'object', properties: {}, additionalProperties: false } as const;

export const LIVE_TOOLS: readonly ToolDescription[] = [
  {
    name: 'app.list',
    description:
      'Připojené stránky BIM-light (uživatel klikl Soubor › Připojit AI): appId, název projektu, adresa, verze ' +
      'programu, busy = projekt právě upravuje AI (dávka). Bez cesty k souboru pracuj v otevřeném programu: ' +
      'app_list, pak app_use.',
    inputSchema: EMPTY,
    readOnly: true,
    examples: [{}],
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
      'a počty prvků. Po zápisu ověř, že změna je v programu.',
    inputSchema: EMPTY,
    readOnly: true,
    examples: [{}],
  },
];

/** Nástroje, které stránka přijme od mostu: sada schodiště, dávka a krok zpět, stav programu. */
export const LIVE_PAGE_TOOLS: ReadonlySet<string> = new Set([
  ...STAIR_TOOLSET,
  ...SESSION_TOOLS.map((t) => t.name),
  'app.state',
]);

/** Odpověď `app.state` (stránka ji skládá ze stavu rozhraní, most ji jen předá). */
export interface LiveAppState {
  readonly project: {
    readonly name: string;
    readonly fileName: string | null;
    readonly unsaved: boolean;
    readonly schemaVersion: number;
  };
  readonly view: {
    readonly id: string;
    readonly name: string;
    readonly storey: { readonly id: string; readonly name: string } | null;
    readonly style: string | null;
    readonly scale: number;
    readonly mode: '2d' | '3d';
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
}
