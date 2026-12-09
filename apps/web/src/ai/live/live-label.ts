// Popis mostu v nabídce Připojit AI (navrh-most-nazivo část 2): při víc oknech Claude Code musí být poznat,
// které tlačítko je které – složka okna, čas spuštění mostu a nejnovější most. Starší most složku a čas
// neposílá, ukáže se jen port. „Volá vás“ = AI v tom okně právě hledá stránku (app_list) – ten most jde první.
/** Jméno klienta MCP česky do pruhu: claude-code → Claude Code. */
export const clientName = (c: string) => (c === 'claude-code' ? 'Claude Code' : c || 'AI');

export interface BridgeChoice {
  readonly port: number;
  readonly client: string;
  readonly folder?: string;
  readonly startedAt?: string;
  /** AI v tomto okně právě hledá stránku (welcome › calling). */
  readonly calling?: boolean;
}

/** Volající mosty první, jinak pořadí portů. */
export const callingFirst = <T extends BridgeChoice>(found: readonly T[]): T[] =>
  [...found].sort((a, b) => Number(!!b.calling) - Number(!!a.calling));

/** Port jediného volajícího mostu, jinak null (žádný nebo víc volajících = výběr). */
export function onlyCaller(found: readonly BridgeChoice[]): number | null {
  const callers = found.filter((f) => f.calling);
  return callers.length === 1 ? (callers[0]?.port ?? null) : null;
}

const two = (n: number) => String(n).padStart(2, '0');

/** Čas spuštění místně: „10:42“, jiný den „8. 12. 10:42“. */
export function startedLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${d.getHours()}:${two(d.getMinutes())}`;
  return d.toDateString() === now.toDateString() ? time : `${d.getDate()}. ${d.getMonth() + 1}. ${time}`;
}

/**
 * Port nejnověji spuštěného mostu, jinak null. Jen když čas znají všechny (aspoň dva) mosty – starší most bez
 * času mohl běžet později a „nejnovější“ by ukázal špatné okno (kontrola rozdílu).
 */
export function newestPort(found: readonly BridgeChoice[]): number | null {
  const dated = found.filter((f) => f.startedAt && !Number.isNaN(Date.parse(f.startedAt)));
  if (dated.length < 2 || dated.length < found.length) return null;
  const t = (f: BridgeChoice) => Date.parse(f.startedAt ?? '');
  return dated.reduce((a, b) => (t(b) > t(a) ? b : a)).port;
}

/** Text tlačítka: „Claude Code · BIM-light · od 10:42 · nejnovější · port 17323 · volá vás“. */
export function bridgeLabel(f: BridgeChoice, newest: boolean, now = new Date()): string {
  const started = f.startedAt ? startedLabel(f.startedAt, now) : '';
  return [
    clientName(f.client),
    f.folder,
    started && `od ${started}`,
    newest && 'nejnovější',
    `port ${f.port}`,
    f.calling && 'volá vás',
  ]
    .filter(Boolean)
    .join(' · ');
}
