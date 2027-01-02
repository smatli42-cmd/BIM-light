// Spojení stránky s mostem k AI (navrh-most-nazivo část 2, 4; M1). Poprvé ho otevře uživatel (Soubor › Připojit
// AI), po přerušení a novém načtení se do Odpojit obnovuje samo (live-again.ts). Při kliknutí stránka zkusí všech 20 portů na 127.0.0.1 najednou, s každým mostem si vymění hello /
// welcome a při jednom se připojí rovnou, při více ukáže výběr (volající most první, jediný volající = rovnou).
// Volání nástrojů od mostu spustí live-runner; odpojení nebo Přerušit vrátí rozpracovanou dávku (RC 6). Jedno spojení na stránku, platí pro právě
// otevřený projekt (Nový / Otevřít vymění sezení, spojení zůstane).
import { LIVE_PORTS, LIVE_RELOAD_TOOL, parseBridgeMessage, type ToolReply } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { recordLive } from '../../session/step-log/install.ts';
import {
  forgetBridge,
  moveAgain,
  rememberBridge,
  restartAgain,
  waitsForAi,
  watchAgain,
} from './live-again.ts';
import { startLiveErrors, stopLiveErrors } from './live-errors.ts';
import { callingFirst, clientName, onlyCaller, type BridgeChoice } from './live-label.ts';
import { busyOf, searchBridges, type Found } from './live-probe.ts';
import { liveReload } from './live-reload.ts';
import { abortLive, moveLive, runLiveCall } from './live-runner.ts';

export { setLiveSocketFactory } from './live-probe.ts';

export type LiveStatus = 'off' | 'searching' | 'choose' | 'on';

export interface LiveLink {
  status: LiveStatus;
  client: string;
  port: number;
  /** Složka okna Claude Code připojeného mostu (pruh „AI připojena (Claude Code · složka)“). */
  folder: string;
  /** Při více mostech: nabídka k výběru (status 'choose'). */
  found: BridgeChoice[];
}

export const liveLink: LiveLink = { status: 'off', client: '', port: 0, folder: '', found: [] };
let current: Session | null = null;
let socket: WebSocket | null = null;
let pending: Found[] = [];
let lastBusy = false;
/** Číslo probíhajícího hledání; Zrušit ho zvýší a doběhnuté staré hledání už nic nepřipojí ani nehlásí. */
let search = 0;

const changed = () => current?.changed();

/** Sezení, se kterým most pracuje (start stránky, Nový / Otevřít); mostu se ohlásí nový projekt. */
export function setLiveSession(s: Session) {
  const from = current;
  current = s;
  if (from && from !== s) {
    if (liveLink.status === 'on') {
      moveLive(from, s);
      moveAgain(from, s);
    } else restartAgain();
  }
  sendStatus(true);
}

/** Start stránky: povolené spojení se obnovuje samo (live-again.ts). */
export const watchLive = () =>
  watchAgain({ session: () => current, free: () => liveLink.status === 'off', adopt });

/** Projekt čeká na AI: připojí se sama, až se její okno ozve (nabídka Soubor). */
export const isWaitingForAi = (s: Session) => liveLink.status === 'off' && waitsForAi(s);

/** Soubor › Nepřipojovat AI samo: zruší čekání, dokud uživatel znovu nepřipojí. */
export function stopWaitingForAi(s: Session) {
  forgetBridge(s);
  restartAgain(false);
  s.changed();
}

function sendStatus(force = false) {
  if (!current || !socket || liveLink.status !== 'on') return;
  const busy = busyOf(current);
  if (!force && busy === lastBusy) return;
  lastBusy = busy;
  const { name: projectName, id: projectId } = current.model.project;
  socket.send(JSON.stringify({ type: 'status', projectName, projectId, busy }));
}

/** Soubor › Připojit AI: najde mosty a při jednom se připojí rovnou. */
export async function connectAi(s: Session) {
  current = s;
  if (liveLink.status !== 'off') return;
  liveLink.status = 'searching';
  restartAgain(false);
  changed();
  const mine = ++search;
  const cancelled = () => mine !== search;
  const found = await searchBridges(s, LIVE_PORTS, cancelled);
  if (cancelled()) return found.forEach((f) => f.socket.close());
  if (found.length === 1 && found[0]) return adopt(found[0]);
  if (found.length > 1) {
    pending = callingFirst(found);
    for (const f of pending) watch(f.port, f.socket);
    return showChoices();
  }
  liveLink.status = 'off';
  s.toast(
    'Most k AI nenalezen. Spusť Claude Code s mostem bim-light (nápověda Most k AI) a zkus to znovu.',
    'bad',
  );
  changed();
}

/** Nabídka mostů; jediný volající most („volá vás“ – AI v jeho okně hledá stránku) se připojí rovnou. */
function showChoices() {
  const caller = onlyCaller(pending);
  if (caller !== null) return chooseBridge(caller);
  const choices = pending.map(({ socket: _socket, ...choice }) => choice);
  Object.assign(liveLink, { status: choices.length ? 'choose' : 'off', found: choices });
  changed();
}

/** Během výběru: most, který začne volat (app_list v jeho okně), pošle welcome znovu; zavřený most zmizí. */
function watch(port: number, ws: WebSocket) {
  ws.onmessage = (e: MessageEvent) => {
    const m = parseBridgeMessage(String(e.data));
    if (m?.type !== 'welcome' || liveLink.status !== 'choose') return;
    pending = callingFirst(pending.map((p) => (p.port === port ? { ...p, calling: m.calling === true } : p)));
    showChoices();
  };
  ws.onclose = () => {
    if (liveLink.status !== 'choose' || !pending.some((p) => p.port === port)) return;
    pending = pending.filter((p) => p.port !== port);
    showChoices();
  };
}

/** Výběr mostu, když jich běží víc (víc oken Claude Code). */
export function chooseBridge(port: number) {
  const f = pending.find((p) => p.port === port);
  for (const p of pending) if (p !== f) p.socket.close();
  pending = [];
  if (f) return adopt(f);
  Object.assign(liveLink, { status: 'off', found: [] });
  changed();
}

function adopt(f: Found) {
  socket = f.socket;
  Object.assign(liveLink, {
    status: 'on',
    client: f.client,
    port: f.port,
    folder: f.folder ?? '',
    found: [],
  });
  lastBusy = false;
  f.socket.onmessage = (e: MessageEvent) => void onCall(String(e.data));
  startLiveErrors();
  if (current) rememberBridge(current, f);
  f.socket.onclose = () => dropped(f.socket);
  f.socket.onerror = () => f.socket.close();
  current?.toast(`AI připojena (${connectedName()}).`);
  sendStatus(true);
  changed();
}

/** Rozpracovaná asynchronní volání (snímek, pohled); další volání počkají, ať jdou v pořadí od mostu. */
let waiting = 0;
let chain: Promise<void> = Promise.resolve();

function onCall(raw: string) {
  const m = parseBridgeMessage(raw);
  if (m?.type !== 'call' || !current || !socket) return;
  const ws = socket;
  // Odpověď jde jen do spojení, ze kterého přišel dotaz (snímek a pohled čekají na vykreslení – M2).
  const send = (r: ToolReply) => {
    if (ws !== socket) return;
    ws.send(JSON.stringify({ type: 'reply', id: m.id, ...r }));
    sendStatus();
  };
  const run = (): Promise<void> | undefined => {
    if (ws !== socket || !current) return undefined;
    // Na odpověď už nikdo nečeká (AI dostala timeout): nepočítat ani nezapisovat.
    // Stav řekne mostu, že stránka zase odpovídá a volání přeskočila.
    if (m.until !== undefined && Date.now() > m.until) return void sendStatus();
    const s = current;
    // Načtení souboru po project_save mostu (není nástroj sady pro AI, starší stránka ho nezná).
    const r =
      m.tool === LIVE_RELOAD_TOOL
        ? recordLive(current, m.tool, {}, () => liveReload(s, m.args))
        : runLiveCall(current, m.tool, m.args);
    if (r instanceof Promise) return r.then(send);
    send(r);
    return undefined;
  };
  if (waiting === 0) {
    const p = run();
    if (!p) return;
    waiting++;
    chain = p.finally(() => waiting--);
    return;
  }
  waiting++;
  chain = chain.then(run).finally(() => waiting--);
}

function dropped(ws: WebSocket) {
  if (ws !== socket) return;
  socket = null;
  stopLiveErrors();
  restartAgain();
  Object.assign(liveLink, { status: 'off', client: '', port: 0, folder: '' });
  if (!current) return;
  const label = abortLive(current);
  current.toast(
    label ? `AI odpojena – rozpracovaná úprava „${label}“ se vrátila.` : 'AI odpojena.',
    label ? 'bad' : 'ok',
  );
  changed();
}

/**
 * Odpojit, nebo Zrušit hledání a výběr (pruh, Soubor › Odpojit AI); rozpracovaná dávka se vrátí. Po Odpojit i Zrušit se
 * stránka sama nepřipojí, dokud uživatel znovu neklikne Připojit AI.
 */
export function disconnectAi() {
  if (current) forgetBridge(current);
  search++;
  for (const p of pending) p.socket.close();
  pending = [];
  if (liveLink.status === 'choose' || liveLink.status === 'searching')
    Object.assign(liveLink, { status: 'off', found: [] });
  // Hned odpojit: zprávy, které ještě dorazí do zavírajícího se spojení, se už neprovedou.
  const ws = socket;
  if (ws) dropped(ws);
  ws?.close();
  changed();
}

/** Přerušit: vrátí rozpracovanou dávku AI, spojení zůstane (AI se to dozví při dalším volání). */
export function interruptAi() {
  if (!current) return;
  const label = abortLive(current, true);
  if (label) current.toast(`Úprava AI „${label}“ přerušena a vrácena.`);
  sendStatus();
}

/** Připojený most do pruhu a hlášky: „Claude Code · BIM-light“ (bez složky jen klient). */
export const connectedName = () => [clientName(liveLink.client), liveLink.folder].filter(Boolean).join(' · ');
