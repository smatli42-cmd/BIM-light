// Protokol mostu k AI naživo (navrh-most-nazivo část 4, etapa M1): most (packages/mcp) je server WebSocket na
// 127.0.0.1, stránka BIM-light (apps/web) se k němu připojí sama na pokyn uživatele (Soubor › Připojit AI).
// Tady jsou jen typy zpráv, kontrola jejich tvaru, porty a povolené adresy stránky – jedno místo pro obě strany.
// Přenos (WebSocket) je v apps/web a packages/mcp; jádro síť nezná (základy 9, 13).

/** Verze protokolu; jiná verze na druhé straně = spojení se odmítne s hláškou. */
export const LIVE_PROTOCOL_VERSION = 1;

/** Most poslouchá jen na místní adrese (cizí počítač se nepřipojí). */
export const LIVE_HOST = '127.0.0.1';

/**
 * Porty mostu: první volný (víc oken Claude Code najednou); stránka zkusí všechny najednou. Pořadí: nejdřív
 * 17321–17325 (ty prohledá i starší stránka), pak 17326–17340. Port drží jen okno, které program potřebuje.
 */
export const LIVE_PORTS: readonly number[] = Array.from({ length: 20 }, (_, i) => 17321 + i);

/**
 * Adresy stránky, ze kterých most spojení přijme (hlavička Origin): vývoj (`npm run dev`), náhled sestavení
 * a e2e testy (`vite preview`) a web na GitHub Pages. Cizí web se k mostu nepřipojí.
 */
export const LIVE_ORIGINS: readonly string[] = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4317',
  'https://smatli42-cmd.github.io',
];

export const isLiveOrigin = (origin: string | undefined): boolean =>
  typeof origin === 'string' && LIVE_ORIGINS.includes(origin);

export interface LiveError {
  readonly code: string;
  readonly message: string;
}

/** Stránka → most: první zpráva po připojení. */
export interface LiveHello {
  readonly type: 'hello';
  readonly protocol: number;
  readonly appVersion: string;
  readonly schemaVersion: number;
  readonly projectName: string;
  /** GlobalId otevřeného projektu – most podle něj pozná stránku s týmž projektem (načtení po project_save). */
  readonly projectId?: string;
  readonly url: string;
  /** Projekt upravuje AI (otevřená dávka mostu nebo okna AI). */
  readonly busy: boolean;
  /**
   * Stránka teprve hledá mosty (uživatel může vybírat okno); vybraný most pozná první `status`. Do té doby na
   * volání nástrojů neodpovídá. Starší stránka pole neposílá – most ji bere za připojenou hned.
   */
  readonly choosing?: boolean;
  /** Stránka zkouší most sama na pozadí, uživatel nic nevybírá – most ji AI neukáže, dokud se nepřipojí. */
  readonly background?: boolean;
}

/** Stránka → most: změnil se projekt nebo obsazenost (otevřený jiný projekt, dávka). */
export interface LiveStatus {
  readonly type: 'status';
  readonly projectName: string;
  /** GlobalId projektu (starší stránka ho neposílá). */
  readonly projectId?: string;
  readonly busy: boolean;
}

/** Stránka → most: odpověď na volání nástroje. */
export interface LiveReply {
  readonly type: 'reply';
  readonly id: number;
  readonly ok: boolean;
  readonly data?: unknown;
  readonly error?: LiveError;
}

/** Most → stránka: přijetí `hello` (kdo je na druhé straně, pro pruh „AI připojena (Claude Code)“). */
export interface LiveWelcome {
  readonly type: 'welcome';
  readonly protocol: number;
  readonly client: string;
  readonly port: number;
  /** Složka, ve které běží okno Claude Code s tímto mostem (poslední část cesty), pro výběr mostu. */
  readonly folder?: string;
  /** Kdy se most spustil (ISO), pro výběr mostu – nejnovější okno je obvykle to, ve kterém uživatel zkouší. */
  readonly startedAt?: string;
  /**
   * „Volá vás“: AI v tomto okně Claude Code právě hledá stránku (app_list bez připojené stránky, platí 2 min).
   * Stránka ho v nabídce Připojit AI dá první a při jediném volajícím se k němu připojí rovnou. Most pošle
   * `welcome` znovu, když začne volat (stránka s otevřenou nabídkou se to dozví hned); starší most pole nezná.
   */
  readonly calling?: boolean;
}

/** Most → stránka: odmítnutí (jiná verze protokolu); most pak spojení zavře. */
export interface LiveRefuse {
  readonly type: 'refuse';
  readonly message: string;
}

/** Most → stránka: zavolej nástroj sady (jméno z registru s tečkou, např. stair.create). */
export interface LiveCall {
  readonly type: 'call';
  readonly id: number;
  readonly tool: string;
  readonly args: Record<string, unknown>;
  /**
   * Do kdy most na odpověď čeká (ms, hodiny téhož počítače). Volání, které do té doby nezačalo, stránka zahodí: AI už
   * dostala `timeout` a zkouší to znovu – jinak by se zameškané výpočty hromadily a zápis proběhl dvakrát.
   * Starší most pole neposílá.
   */
  readonly until?: number;
}

/**
 * Volání `call` s tímto nástrojem: most uložil soubor projektu, který má stránka otevřený, a stránka ho načte
 * jako Soubor › Otevřít (neuložené změny = dotaz uživatele). Není v sadě pro AI ani v LIVE_PAGE_TOOLS – starší
 * stránka odpoví `unknown-tool` a most poradí uživateli Soubor › Otevřít (protokol zůstává ve verzi 1).
 */
export const LIVE_RELOAD_TOOL = 'app.reload';

export interface LiveReloadArgs {
  /** Název souboru (s příponou), jak ho stránka ukáže v záhlaví. */
  readonly fileName: string;
  /** Obsah souboru .bim. */
  readonly text: string;
  /** GlobalId projektu v souboru – stránka s jiným projektem nic nenačte. */
  readonly projectId: string;
  /** Kdy most soubor uložil (ms, hodiny téhož počítače) a jak dlouho smí stránka obsah načíst (starší most neposílá). */
  readonly savedAt?: number;
  readonly validMs?: number;
}

/** Odpověď stránky: uživatel odpověděl až po `validMs` – obsah už nemusí být poslední, nenačetl se. */
export const LIVE_RELOAD_LATE = 'late';
/** Odpověď stránky: má otevřený jiný soubor téhož projektu (Uložit jako), nenačetl se. */
export const LIVE_RELOAD_OTHER_FILE = 'other-file';

/** Odpověď stránky na načtení: uživatel odmítl zahodit neuložené změny. */
export const LIVE_RELOAD_REFUSED = 'refused';

export type PageMessage = LiveHello | LiveStatus | LiveReply;
export type BridgeMessage = LiveWelcome | LiveRefuse | LiveCall;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (o: Obj, k: string) => typeof o[k] === 'string';
const num = (o: Obj, k: string) => typeof o[k] === 'number' && Number.isFinite(o[k]);
const bool = (o: Obj, k: string) => typeof o[k] === 'boolean';
const isError = (v: unknown) => isObj(v) && str(v, 'code') && str(v, 'message');
/** Nepovinný text: chybí, nebo je to text (starší most složku a čas neposílá). */
const optStr = (o: Obj, k: string) => o[k] === undefined || str(o, k);
const optNum = (o: Obj, k: string) => o[k] === undefined || num(o, k);
const optBool = (o: Obj, k: string) => o[k] === undefined || bool(o, k);

function parse(raw: string): Obj | null {
  try {
    const v: unknown = JSON.parse(raw);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

/** Zpráva od stránky s kontrolou tvaru; cokoli jiného = null (most ji zahodí). */
export function parsePageMessage(raw: string): PageMessage | null {
  const o = parse(raw);
  if (!o) return null;
  const hello = ['appVersion', 'projectName', 'url'].every((k) => str(o, k));
  const project = optStr(o, 'projectId');
  if (
    o['type'] === 'hello' &&
    project &&
    hello &&
    num(o, 'protocol') &&
    num(o, 'schemaVersion') &&
    bool(o, 'busy') &&
    optBool(o, 'choosing') &&
    optBool(o, 'background')
  )
    return o as unknown as LiveHello;
  if (o['type'] === 'status' && project && str(o, 'projectName') && bool(o, 'busy'))
    return o as unknown as LiveStatus;
  if (o['type'] === 'reply' && num(o, 'id') && bool(o, 'ok') && (o['ok'] || isError(o['error'])))
    return o as unknown as LiveReply;
  return null;
}

/** Zpráva od mostu s kontrolou tvaru; cokoli jiného = null (stránka ji zahodí). */
export function parseBridgeMessage(raw: string): BridgeMessage | null {
  const o = parse(raw);
  if (!o) return null;
  const who =
    str(o, 'client') &&
    num(o, 'port') &&
    optStr(o, 'folder') &&
    optStr(o, 'startedAt') &&
    optBool(o, 'calling');
  if (o['type'] === 'welcome' && num(o, 'protocol') && who) return o as unknown as LiveWelcome;
  if (o['type'] === 'refuse' && str(o, 'message')) return o as unknown as LiveRefuse;
  if (o['type'] === 'call' && num(o, 'id') && str(o, 'tool') && isObj(o['args']) && optNum(o, 'until'))
    return o as unknown as LiveCall;
  return null;
}
