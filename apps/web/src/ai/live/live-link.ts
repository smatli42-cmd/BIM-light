// Spojení stránky s mostem k AI (navrh-most-nazivo část 2, 4; M1). Spojení otevírá jen uživatel (Soubor ›
// Připojit AI), nikdy samo: stránka zkusí všech pět portů na 127.0.0.1, s každým mostem si vymění hello /
// welcome a při jednom se připojí rovnou, při více ukáže výběr. Volání nástrojů od mostu spustí live-runner;
// odpojení nebo Přerušit vrátí rozpracovanou dávku (RC 6). Jedno spojení na stránku, platí pro právě
// otevřený projekt (Nový / Otevřít vymění sezení, spojení zůstane).
import {
  LIVE_HOST,
  LIVE_PORTS,
  LIVE_PROTOCOL_VERSION,
  parseBridgeMessage,
  SCHEMA_VERSION,
  type LiveHello,
  type ToolReply,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { startLiveErrors, stopLiveErrors } from './live-errors.ts';
import type { BridgeChoice } from './live-label.ts';
import { abortLive, liveBatch, runLiveCall } from './live-runner.ts';

export type LiveStatus = 'off' | 'searching' | 'choose' | 'on';

/** Nalezený most: port, jméno klienta MCP (Claude Code), složka okna, čas spuštění a otevřené spojení. */
interface Found extends BridgeChoice {
  readonly socket: WebSocket;
}

export interface LiveLink {
  status: LiveStatus;
  client: string;
  port: number;
  /** Složka okna Claude Code připojeného mostu (pruh „AI připojena (Claude Code · složka)“). */
  folder: string;
  /** Při více mostech: nabídka k výběru (status 'choose'). */
  found: BridgeChoice[];
}

/** Jak dlouho čekat na odpověď mostu při hledání (ms). */
const PROBE_MS = 2000;

export const liveLink: LiveLink = { status: 'off', client: '', port: 0, folder: '', found: [] };
let current: Session | null = null;
let socket: WebSocket | null = null;
let pending: Found[] = [];
let lastBusy = false;
/** Náhrada WebSocketu v testech (jsdom ho nemá). */
let createSocket = (url: string): WebSocket => new WebSocket(url);

export function setLiveSocketFactory(fn: (url: string) => WebSocket) {
  createSocket = fn;
}

const changed = () => current?.changed();
const busyOf = (s: Session) => liveBatch(s) !== null;

function hello(s: Session): LiveHello {
  return {
    type: 'hello',
    protocol: LIVE_PROTOCOL_VERSION,
    appVersion: `web ${import.meta.env.MODE}`,
    schemaVersion: SCHEMA_VERSION,
    projectName: s.model.project.name,
    url: typeof location === 'undefined' ? '' : location.href,
    busy: busyOf(s),
  };
}

/** Sezení, se kterým most pracuje (start stránky, Nový / Otevřít); mostu se ohlásí nový projekt. */
export function setLiveSession(s: Session) {
  current = s;
  sendStatus(true);
}

function sendStatus(force = false) {
  if (!current || !socket || liveLink.status !== 'on') return;
  const busy = busyOf(current);
  if (!force && busy === lastBusy) return;
  lastBusy = busy;
  socket.send(JSON.stringify({ type: 'status', projectName: current.model.project.name, busy }));
}

/** Jeden port: otevřít, poslat hello, počkat na welcome; jinak null (a hláška z refuse). */
function probe(s: Session, port: number): Promise<Found | null> {
  return new Promise((resolve) => {
    let ws: WebSocket;
    try {
      ws = createSocket(`ws://${LIVE_HOST}:${port}`);
    } catch {
      return resolve(null);
    }
    const done = (f: Found | null) => {
      clearTimeout(timer);
      if (!f) ws.close();
      resolve(f);
    };
    const timer = setTimeout(() => done(null), PROBE_MS);
    ws.onopen = () => ws.send(JSON.stringify(hello(s)));
    ws.onerror = () => done(null);
    ws.onclose = () => done(null);
    ws.onmessage = (e: MessageEvent) => {
      const m = parseBridgeMessage(String(e.data));
      if (m?.type === 'welcome') {
        const { client, folder, startedAt } = m;
        return done({
          port,
          client,
          socket: ws,
          ...(folder ? { folder } : {}),
          ...(startedAt ? { startedAt } : {}),
        });
      }
      if (m?.type !== 'refuse') return;
      s.toast(m.message, 'bad');
      done(null);
    };
  });
}

/** Soubor › Připojit AI: najde mosty a při jednom se připojí rovnou. */
export async function connectAi(s: Session) {
  current = s;
  if (liveLink.status !== 'off') return;
  liveLink.status = 'searching';
  changed();
  const found = (await Promise.all(LIVE_PORTS.map((p) => probe(s, p)))).filter((f) => f !== null);
  if (found.length === 1 && found[0]) return adopt(found[0]);
  if (found.length > 1) {
    pending = found;
    const choices = found.map(({ socket: _socket, ...choice }) => choice);
    Object.assign(liveLink, { status: 'choose', found: choices });
    return changed();
  }
  liveLink.status = 'off';
  s.toast(
    'Most k AI nenalezen. Spusť Claude Code s mostem bim-light (nápověda Most k AI) a zkus to znovu.',
    'bad',
  );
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
    const r = runLiveCall(current, m.tool, m.args);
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
  Object.assign(liveLink, { status: 'off', client: '', port: 0, folder: '' });
  if (!current) return;
  const label = abortLive(current);
  current.toast(
    label ? `AI odpojena – rozpracovaná úprava „${label}“ se vrátila.` : 'AI odpojena.',
    label ? 'bad' : 'ok',
  );
  changed();
}

/** Odpojit (pruh nebo Soubor › Odpojit AI); rozpracovaná dávka se vrátí. */
export function disconnectAi() {
  for (const p of pending) p.socket.close();
  pending = [];
  if (liveLink.status === 'choose') Object.assign(liveLink, { status: 'off', found: [] });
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

/** Jméno klienta MCP česky do pruhu: claude-code → Claude Code. */
export const clientName = (c: string) => (c === 'claude-code' ? 'Claude Code' : c || 'AI');

/** Připojený most do pruhu a hlášky: „Claude Code · BIM-light“ (bez složky jen klient). */
export const connectedName = () => [clientName(liveLink.client), liveLink.folder].filter(Boolean).join(' · ');
