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

/** Jak dlouho čekat na odpověď mostu při hledání (ms). */
const PROBE_MS = 2000;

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
