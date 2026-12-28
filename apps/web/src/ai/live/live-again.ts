// Opakované připojení AI (pokyn uživatele 2026-12-28: „aby to fungovalo bez mých zásahů“; STAV-ai, Rozhodl Code –
// připojení samo). Souhlas dá uživatel jednou kliknutím Soubor › Připojit AI; stránka si zapamatuje složku okna
// AI a projekt a po přerušení i po novém načtení se k témuž oknu připojí sama. Zkouší jen most, který volá a má
// stejnou složku; cizí most, most bez složky nebo víc shodných = nic. Vypne to Odpojit. Neúspěch je tichý.
// Z víc záložek jen ta s připojeným projektem: týž projekt dvakrát otevřít nejde, druhá záložka dostane kopii
// s novým GlobalId (platform/project-locks.ts).
//
// Porty se zkoušejí obyčejným dotazem (fetch), ne spojením WebSocket: ta Chromium po neúspěších zdržuje (viz
// live-probe.ts) a ruční Připojit AI by pak hledalo déle. WebSocket se otevře jen tam, kde někdo poslouchá.
import { LIVE_HOST, LIVE_PORTS } from '@bim-light/core';
import { plainObject, readStored, writeStored, type StoredSpec } from '../../platform/stored.ts';
import type { Session } from '../../session/session.ts';
import { probe, type Found } from './live-probe.ts';

/** Pauza mezi pokusy, když je záložka vidět a když je skrytá (ms). */
export const AGAIN_MS = 10_000;
export const AGAIN_HIDDEN_MS = 30_000;
/** Po startu stránky, přerušení spojení nebo otevření projektu se zkusí skoro hned (ms). */
export const AGAIN_SOON_MS = 1000;
/** Volá víc shodných oken: vybrat musí uživatel, další pokus až za chvíli (ms). */
export const AGAIN_REST_MS = 60_000;
/** Kolik portů se zkusí spolu s naposledy použitým; postupně se vystřídají všechny. */
const MORE_PORTS = 3;
/** Cizí program může spojení přijmout a mlčet: déle se na port nečeká (ms). */
const PORT_MS = 4000;

/** Povolené opakování; prázdná složka = vypnuto. */
interface Again {
  readonly folder: string;
  readonly port: number;
  readonly projectId: string;
}

const OFF: Again = { folder: '', port: 0, projectId: '' };
const SPEC: StoredSpec<Again> = {
  key: 'bim-light.ai-again',
  version: 1,
  fallback: () => OFF,
  parse: (d) => {
    const { folder, port, projectId } = plainObject(d) ?? {};
    return typeof folder === 'string' && typeof port === 'number' && typeof projectId === 'string'
      ? { folder, port, projectId }
      : undefined;
  },
};

/** Složka okna bez popisu práce („BIM-light – pult“ → „BIM-light“): popis mění AI. */
export const baseFolder = (folder = '') => (folder.split(' – ')[0] ?? '').trim();

const idOf = (s: Session) => s.model.project.id;

/** Spojení navázané: od teď se obnovuje samo. Most bez složky by nešel poznat, ten se nepamatuje. */
export function rememberBridge(s: Session, f: Found) {
  const folder = baseFolder(f.folder);
  writeStored(SPEC, folder ? { folder, port: f.port, projectId: idOf(s) } : OFF);
}

/** V připojené stránce se otevřel jiný projekt: spojení platí dál pro něj. */
export function moveAgain(from: Session, to: Session) {
  const r = readStored(SPEC);
  if (r.folder && r.projectId === idOf(from)) writeStored(SPEC, { ...r, projectId: idOf(to) });
}

/** Čeká tento projekt na AI (připojí se sama, až okno zavolá)? */
export function waitsForAi(s: Session): boolean {
  const r = readStored(SPEC);
  return r.folder !== '' && r.projectId === idOf(s);
}

/** Odpojit: samo se už nepřipojí; povolení jiné záložky (jiný projekt) zůstane. */
export function forgetBridge(s: Session) {
  if (waitsForAi(s)) writeStored(SPEC, OFF);
}

/** Poslouchá na portu někdo? Odpověď se nečte, stačí, že přišla. */
let portOpen = (port: number): Promise<boolean> =>
  fetch(`http://${LIVE_HOST}:${port}/`, {
    mode: 'no-cors',
    cache: 'no-store',
    signal: AbortSignal.timeout(PORT_MS),
  }).then(
    () => true,
    () => false,
  );

/** Náhrada dotazu na port v testech. */
export function setPortCheck(fn: (port: number) => Promise<boolean>) {
  portOpen = fn;
}

/** Co opakování potřebuje od live-link.ts. */
export interface AgainHost {
  readonly session: () => Session | null;
  /** Stránka není připojená a uživatel sám nehledá ani nevybírá. */
  readonly free: () => boolean;
  readonly adopt: (f: Found) => void;
}

let host: AgainHost | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Číslo pokusu; ruční Připojit, Odpojit nebo jiný projekt ho zvýší a rozběhnutý pokus nic nepřipojí. */
let turn = 0;
let next = 0;

const hidden = () => typeof document !== 'undefined' && document.hidden;

function plan(ms: number) {
  if (!host) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void round(), ms);
}

/** Zruší rozběhnutý pokus; `soon` = zkusit znovu skoro hned (přerušené spojení, otevřený projekt). */
export function restartAgain(soon = true) {
  turn++;
  plan(soon ? AGAIN_SOON_MS : AGAIN_MS);
}

async function round() {
  const mine = ++turn;
  let pause = hidden() ? AGAIN_HIDDEN_MS : AGAIN_MS;
  try {
    if ((await attempt(() => mine === turn)) === 'more') pause = AGAIN_REST_MS;
  } catch (e) {
    console.error('[připojení AI]', e);
  }
  if (mine === turn) plan(pause);
}

/** Naposledy použitý port a další na řadě. */
function portsNow(last: number): number[] {
  const rest = LIVE_PORTS.filter((p) => p !== last);
  const more = Array.from({ length: MORE_PORTS }, (_, i) => rest[(next + i) % rest.length] as number);
  next = (next + MORE_PORTS) % rest.length;
  return LIVE_PORTS.includes(last) ? [last, ...more] : more;
}

/** Most, který během ověřování skončil (jeho spojení se nesmí převzít). */
const gone = new WeakSet<Found>();

async function look(s: Session, port: number): Promise<Found | null> {
  const f = (await portOpen(port)) ? await probe(s, port, undefined, true) : null;
  if (f) f.socket.onclose = () => void gone.add(f);
  return f;
}

/** Volající mosty stejné složky na portech; ostatní spojení se hned zavřou. */
async function callers(s: Session, ports: readonly number[], folder: string): Promise<Found[]> {
  const found = await Promise.all(ports.map((p) => look(s, p)));
  return found.filter((f): f is Found => {
    const ok = !!f?.calling && baseFolder(f.folder) === folder;
    if (!ok) f?.socket.close();
    return ok;
  });
}

async function attempt(valid: () => boolean): Promise<'more' | undefined> {
  const s = host?.session();
  if (!s || !host?.free() || !waitsForAi(s)) return;
  const { folder, port } = readStored(SPEC);
  const ports = portsNow(port);
  const found = await callers(s, ports, folder);
  const [one] = found;
  // Než se připojí, ověří i ostatní porty: volá-li víc shodných oken, vybírá uživatel.
  if (one && found.length === 1 && valid()) {
    const others = LIVE_PORTS.filter((p) => !ports.includes(p));
    found.push(...(await callers(s, others, folder)));
  }
  if (one?.calling && found.length === 1 && !gone.has(one) && valid() && host.free() && waitsForAi(s)) {
    host.adopt(one);
    return;
  }
  for (const f of found) f.socket.close();
  return found.length > 1 ? 'more' : undefined;
}

/** Start stránky: od teď se povolené spojení obnovuje samo. */
export function watchAgain(h: AgainHost) {
  if (!host && typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && host?.free()) restartAgain();
    });
  host = h;
  plan(AGAIN_SOON_MS);
}

/** Konec opakování (testy). */
export function stopAgain() {
  turn++;
  if (timer) clearTimeout(timer);
  timer = null;
  host = null;
}
