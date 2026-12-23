// Server WebSocket mostu naživo (navrh-most-nazivo část 4, bezpečnost): poslouchá jen na 127.0.0.1, vezme
// první volný port z LIVE_PORTS a přijme jen spojení ze známých adres stránky (hlavička Origin, seznam
// LIVE_ORIGINS v jádře). Node umí jen klienta WebSocket, proto balíček `ws`.
import { isLiveOrigin, LIVE_HOST, LIVE_PORTS } from '@bim-light/core';
import { WebSocketServer, type WebSocket } from 'ws';
import type { LivePages, PageSocket } from './live-pages.ts';

export interface LiveServer {
  readonly port: number;
  close(): Promise<void>;
}

export interface LiveServerOptions {
  readonly ports?: readonly number[];
  readonly host?: string;
}

function wrap(ws: WebSocket): PageSocket {
  // Vadný rámec nebo zpráva nad povolenou velikost: bez posluchače by chyba shodila celý most i s neuloženou
  // prací (RD-9). Spojení zavře sama knihovna, stránka se připojí znovu.
  ws.on('error', (e) => console.error(`BIM-light most naživo: spojení se stránkou selhalo (${e.message})`));
  return {
    send: (text) => ws.send(text),
    close: (code, reason) => ws.close(code, reason),
    onMessage: (fn) => ws.on('message', (data: Buffer, binary: boolean) => !binary && fn(data.toString())),
    onClose: (fn) => ws.on('close', fn),
  };
}

function listen(port: number, host: string): Promise<WebSocketServer | null> {
  return new Promise((resolve) => {
    const wss = new WebSocketServer({
      host,
      port,
      // Cizí adresa stránky = 403 (stránka se vůbec nepřipojí).
      verifyClient: (info: { origin: string }, done: (ok: boolean, code?: number) => void) =>
        done(isLiveOrigin(info.origin), 403),
    });
    wss.once('listening', () => resolve(wss));
    wss.once('error', () => {
      wss.close();
      resolve(null);
    });
  });
}

/** Spustí server na prvním volném portu; null = všechny porty obsazené (most pak pracuje jen se soubory). */
export async function startLiveServer(
  pages: LivePages,
  o: LiveServerOptions = {},
): Promise<LiveServer | null> {
  for (const port of o.ports ?? LIVE_PORTS) {
    const wss = await listen(port, o.host ?? LIVE_HOST);
    if (!wss) continue;
    wss.on('connection', (ws) => pages.attach(wrap(ws)));
    return {
      port,
      close: () =>
        new Promise<void>((resolve) => {
          for (const c of wss.clients) c.terminate();
          wss.close(() => resolve());
        }),
    };
  }
  return null;
}
