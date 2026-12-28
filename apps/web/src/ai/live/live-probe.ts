// Hledání mostu k AI (navrh-most-nazivo část 2, 4; M1): stránka zkusí port na 127.0.0.1, pošle hello a počká
// na welcome. Vrátí nalezený most s otevřeným spojením; co s ním dál (připojit, výběr), řeší live-link.ts.
import {
  LIVE_HOST,
  LIVE_PROTOCOL_VERSION,
  parseBridgeMessage,
  SCHEMA_VERSION,
  type LiveHello,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { BridgeChoice } from './live-label.ts';
import { liveBatch } from './live-runner.ts';

/** Nalezený most: port, jméno klienta MCP (Claude Code), složka okna, čas spuštění a otevřené spojení. */
export interface Found extends BridgeChoice {
  readonly socket: WebSocket;
}

/*
 * Chromium nová spojení WebSocket na 127.0.0.1 samo zdržuje (ochrana proti zahlcení): náhodně až 5 s, tím víc,
 * čím víc jich právě čeká nebo dřív selhalo. Při 20 portech najednou to napoprvé zdrží poslední porty a po
 * jednom neúspěšném hledání všechny (změřeno 2026-12-09: most na 17335 napoprvé 0,5–0,9 s, pak 1,3–5 s).
 * Poslouchající most se proto nesmí zahodit dřív než za ROUND_MS (fronta DS2-6, pád CI #455 a #467).
 */
/** Jeden pokus: nejdelší čekání na odpověď mostu (ms) – víc než největší zdržení prohlížečem. */
export const ROUND_MS = 6000;
/** Když už nějaký most odpověděl, na ostatní porty se nečeká déle než do této doby od začátku pokusu (ms). */
const PROBE_MS = 2000;
/** Po prvním volajícím mostu („volá vás“) ještě chvíli počkat na ostatní volající, pak konec pokusu. */
export const AFTER_FOUND_MS = 400;
/** Bez nálezu se pokus opakuje (most otevírá port až na požádání AI), nové pokusy začínají do této doby (ms). */
export const SEARCH_MS = 10_000;
/** Pauza před druhým pokusem (ms); každá další je dvojnásobná. */
const FIRST_PAUSE_MS = 500;

/** Náhrada WebSocketu v testech (jsdom ho nemá). */
let createSocket = (url: string): WebSocket => new WebSocket(url);

export function setLiveSocketFactory(fn: (url: string) => WebSocket) {
  createSocket = fn;
}

export const busyOf = (s: Session) => liveBatch(s) !== null;

function hello(s: Session, background: boolean): LiveHello {
  return {
    type: 'hello',
    protocol: LIVE_PROTOCOL_VERSION,
    appVersion: `web ${import.meta.env.MODE}`,
    schemaVersion: SCHEMA_VERSION,
    projectName: s.model.project.name,
    projectId: s.model.project.id,
    url: typeof location === 'undefined' ? '' : location.href,
    busy: busyOf(s),
    choosing: true,
    ...(background ? { background } : {}),
  };
}

/** Jeden port: otevřít, poslat hello, počkat na welcome; jinak null (a hláška z refuse, když není `quiet`). */
export function probe(s: Session, port: number, refused?: () => void, quiet = false): Promise<Found | null> {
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
    const timer = setTimeout(() => done(null), ROUND_MS);
    ws.onopen = () => ws.send(JSON.stringify(hello(s, quiet)));
    ws.onerror = () => done(null);
    ws.onclose = () => done(null);
    /** Nalezený most; welcome, které přijde ještě během hledání ostatních portů, jen obnoví „volá vás“. */
    let found: { -readonly [K in keyof Found]: Found[K] } | null = null;
    ws.onmessage = (e: MessageEvent) => {
      const m = parseBridgeMessage(String(e.data));
      if (m?.type === 'welcome' && found) return void (found.calling = m.calling === true);
      if (m?.type === 'welcome') {
        const { client, folder, startedAt, calling } = m;
        found = {
          port,
          client,
          socket: ws,
          ...(folder ? { folder } : {}),
          ...(startedAt ? { startedAt } : {}),
          ...(calling ? { calling: true } : {}),
        };
        return done(found);
      }
      if (m?.type !== 'refuse') return;
      if (!quiet) s.toast(m.message, 'bad');
      refused?.();
      done(null);
    };
  });
}

/**
 * Jeden pokus, všechny porty najednou (navrh-most-nazivo, 20 portů): konec, až odpoví všechny, nebo AFTER_FOUND_MS
 * po prvním volajícím mostu. Nevolající most (starší, nebo okno bez app_list) pokus před PROBE_MS nezkrátí – pod
 * zátěží by volající most odpověděl až po něm a chyběl. Bez nálezu se čeká až ROUND_MS. Most nalezený po konci
 * pokusu se zavře.
 */
export function probeAll(s: Session, ports: readonly number[], refused?: () => void): Promise<Found[]> {
  return new Promise((resolve) => {
    const found: Found[] = [];
    let left = ports.length;
    let over = false;
    let late = false;
    let soon: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(enough);
      clearTimeout(limit);
      if (soon) clearTimeout(soon);
      resolve(found.sort((a, b) => ports.indexOf(a.port) - ports.indexOf(b.port)));
    };
    const enough = setTimeout(() => {
      late = true;
      if (found.length) finish();
    }, PROBE_MS);
    const limit = setTimeout(finish, ROUND_MS);
    if (!left) finish();
    for (const port of ports)
      void probe(s, port, refused).then((f) => {
        if (f && over) f.socket.close();
        else if (f) {
          found.push(f);
          if (f.calling || late) soon ??= setTimeout(finish, AFTER_FOUND_MS);
        }
        if (--left === 0) finish();
      });
  });
}

/**
 * Hledání mostů: pokusy s rostoucí pauzou, dokud se něco nenajde a další pokus začne do SEARCH_MS. Odmítnutí
 * (jiná verze protokolu) se neopakuje. `cancelled` = uživatel dal Zrušit; nalezená spojení zavře volající.
 */
export async function searchBridges(
  s: Session,
  ports: readonly number[],
  cancelled: () => boolean,
): Promise<Found[]> {
  const start = Date.now();
  let stop = false;
  for (let pause = FIRST_PAUSE_MS; ; pause *= 2) {
    const found = await probeAll(s, ports, () => (stop = true));
    if (found.length || stop || cancelled() || Date.now() - start + pause >= SEARCH_MS) return found;
    await new Promise((r) => setTimeout(r, pause));
    if (cancelled()) return [];
  }
}
