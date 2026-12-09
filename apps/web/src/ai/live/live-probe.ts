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

/**
 * Jak dlouho čekat na odpověď mostu při hledání (ms). Změřeno 2026-12-09 (Chromium, Windows): most odpoví do
 * ~20 ms, zavřený port ale hlásí chybu až za 1–5 s – proto limit a dřívější konec po prvním nálezu (AFTER_FOUND_MS).
 */
const PROBE_MS = 2000;
/** Po prvním volajícím mostu („volá vás“) ještě chvíli počkat na ostatní volající, pak konec hledání. */
export const AFTER_FOUND_MS = 400;

/** Náhrada WebSocketu v testech (jsdom ho nemá). */
let createSocket = (url: string): WebSocket => new WebSocket(url);

export function setLiveSocketFactory(fn: (url: string) => WebSocket) {
  createSocket = fn;
}

export const busyOf = (s: Session) => liveBatch(s) !== null;

function hello(s: Session): LiveHello {
  return {
    type: 'hello',
    protocol: LIVE_PROTOCOL_VERSION,
    appVersion: `web ${import.meta.env.MODE}`,
    schemaVersion: SCHEMA_VERSION,
    projectName: s.model.project.name,
    projectId: s.model.project.id,
    url: typeof location === 'undefined' ? '' : location.href,
    busy: busyOf(s),
  };
}

/** Jeden port: otevřít, poslat hello, počkat na welcome; jinak null (a hláška z refuse). */
export function probe(s: Session, port: number): Promise<Found | null> {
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
      s.toast(m.message, 'bad');
      done(null);
    };
  });
}

/**
 * Všechny porty najednou (navrh-most-nazivo, 20 portů): konec, až odpoví všechny, nebo AFTER_FOUND_MS po prvním
 * volajícím mostu, nejpozději PROBE_MS. Nevolající most (starší, nebo okno bez app_list) hledání nezkrátí – pod
 * zátěží by volající most odpověděl až po něm a chyběl. Most nalezený po konci hledání se zavře.
 */
export function probeAll(s: Session, ports: readonly number[]): Promise<Found[]> {
  return new Promise((resolve) => {
    const found: Found[] = [];
    let left = ports.length;
    let over = false;
    let soon: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (over) return;
      over = true;
      clearTimeout(limit);
      if (soon) clearTimeout(soon);
      resolve(found.sort((a, b) => ports.indexOf(a.port) - ports.indexOf(b.port)));
    };
    const limit = setTimeout(finish, PROBE_MS);
    if (!left) finish();
    for (const port of ports)
      void probe(s, port).then((f) => {
        if (f && over) f.socket.close();
        else if (f) {
          found.push(f);
          if (f.calling) soon ??= setTimeout(finish, AFTER_FOUND_MS);
        }
        if (--left === 0) finish();
      });
  });
}
