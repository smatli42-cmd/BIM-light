// Části programu stahované až za běhu (vlákna, knihovny, písmo výkresu). Po vydání nové verze je stará otevřená
// stránka na webu nenajde (nález ZN2812-1). Tady se pozná proč a drží se stav společné lišty
// (ui/safe/UpdateBanner.tsx); bez připojení se lišta neukazuje, jen se to řekne.
import { BUILD } from './channel.ts';

/** `version` = vyšla nová verze, `broken` = nestáhlo se z jiného důvodu, `offline` = chybí připojení. */
export type PartProblem = 'version' | 'broken' | 'offline';

/** Část programu se nestáhla (chyba v kódu části to není). */
export class PartMissing extends Error {}

/** Stáhne část programu; nestažený modul i soubor hlásí prohlížeče jako TypeError. */
export async function loadPart<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (e) {
    throw e instanceof TypeError ? new PartMissing(e.message, { cause: e }) : e;
  }
}

/** Stáhne soubor programu. */
export const loadFile = (url: string): Promise<ArrayBuffer> =>
  loadPart(async () => {
    const r = await fetch(url);
    if (!r.ok) throw new PartMissing(`${url}: ${r.status}`);
    return r.arrayBuffer();
  });

/** Vlákno, jehož soubor se nestáhl, hlásí prohlížeč bez textu; chyba v jeho kódu text má. */
export const workerMissing = (e: { readonly message?: string }) => !e.message;

const WAIT_MS = 10_000;

/** Porovná běžící sestavení s tím, co je na webu (verze.txt, stejná složka i v pracovní verzi). */
export async function findProblem(build = BUILD): Promise<PartProblem> {
  try {
    const url = `${import.meta.env.BASE_URL}verze.txt?v=${Date.now()}`;
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(WAIT_MS) });
    const onWeb = r.ok ? /^[0-9a-f]{40}\b/.exec(await r.text())?.[0] : undefined;
    return onWeb && !(build && onWeb.startsWith(build)) ? 'version' : 'broken';
  } catch {
    return 'offline';
  }
}

type Bar = Exclude<PartProblem, 'offline'>;
let bar: Bar | null = null;
const listeners = new Set<() => void>();
let sayOffline: (text: string) => void = () => {};
const told = new Set<string>();

/** Co má ukazovat lišta; null = nic. */
export const partBar = () => bar;

export function watchPartBar(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Kam se hlásí chybějící připojení (hláška otevřeného projektu). */
export function onPartOffline(fn: (text: string) => void) {
  sayOffline = fn;
}

/** Část se nestáhla: zjistí proč a podle toho ukáže lištu. */
export async function missingPart(): Promise<PartProblem> {
  const p = await findProblem();
  if (p !== 'offline' && bar !== 'version') {
    bar = p;
    for (const fn of listeners) fn();
  }
  return p;
}

/** Totéž a bez připojení to řekne hláškou, pro každou část jednou. */
export async function reportPart(what: string): Promise<void> {
  if ((await missingPart()) !== 'offline' || told.has(what)) return;
  told.add(what);
  sayOffline(`Chybí připojení k internetu: ${what} se nestáhlo. Až připojení bude, načti stránku znovu.`);
}
