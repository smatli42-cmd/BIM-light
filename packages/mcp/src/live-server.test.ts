// Server mostu naživo (navrh-most-nazivo část 4, bezpečnost): první volný port, jen 127.0.0.1, jen známé
// adresy stránky (Origin). Testovací porty 17381–17383, aby se nepotkaly s mostem uživatele.
import { LIVE_PROTOCOL_VERSION } from '@bim-light/core';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket, WebSocketServer } from 'ws';
import { LivePages } from './live-pages.ts';
import { startLiveServer, type LiveServer } from './live-server.ts';

const P = 'navrh-most-nazivo';
const PORTS = [17381, 17382, 17383];
const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const c of cleanup.splice(0)) await c();
});

async function start(ports = PORTS): Promise<{ live: LiveServer; pages: LivePages }> {
  let port = 0;
  const pages = new LivePages({ client: () => 'claude-code', port: () => port });
  const live = await startLiveServer(pages, { ports });
  if (!live) throw new Error('žádný volný port');
  port = live.port;
  cleanup.push(() => live.close());
  return { live, pages };
}

/** Připojí se jako stránka z dané adresy; vrátí první zprávu mostu, nebo chybu spojení. */
function connect(port: number, origin: string): Promise<string> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { origin });
    ws.on('open', () =>
      ws.send(
        JSON.stringify({
          type: 'hello',
          protocol: LIVE_PROTOCOL_VERSION,
          appVersion: 'test',
          schemaVersion: 1,
          projectName: 'Test',
          url: `${origin}/BIM-light/`,
          busy: false,
        }),
      ),
    );
    ws.on('message', (d: Buffer) => {
      resolve(d.toString());
      ws.close();
    });
    ws.on('error', (e) => resolve(`error: ${e.message}`));
  });
}

describe(`${P} / M1 – server WebSocket`, () => {
  it(`${P} / část 4: obsazený port se přeskočí, vezme se první volný`, async () => {
    const busy = new WebSocketServer({ host: '127.0.0.1', port: PORTS[0] });
    await new Promise((r) => busy.once('listening', r));
    cleanup.push(() => new Promise((r) => busy.close(() => r())));
    const { live } = await start();
    expect(live.port).toBe(PORTS[1]);
  });

  it(`${P} / část 4: všechny porty obsazené = null (most pracuje dál se soubory)`, async () => {
    const busy = new WebSocketServer({ host: '127.0.0.1', port: PORTS[2] });
    await new Promise((r) => busy.once('listening', r));
    cleanup.push(() => new Promise((r) => busy.close(() => r())));
    const pages = new LivePages({ client: () => 'x', port: () => 0 });
    expect(await startLiveServer(pages, { ports: [PORTS[2] as number] })).toBeNull();
  });

  it(`${P} / bezpečnost: stránka ze známé adresy dostane welcome, cizí web se nepřipojí`, async () => {
    const { live, pages } = await start();
    const ok = await connect(live.port, 'http://localhost:5173');
    expect(JSON.parse(ok)).toMatchObject({ type: 'welcome', client: 'claude-code', port: live.port });
    expect(await connect(live.port, 'https://evil.example')).toMatch(/^error: .*403/);
    expect(await connect(live.port, 'https://smatli42-cmd.github.io.evil.example')).toMatch(/^error/);
    await new Promise((r) => setTimeout(r, 50));
    expect(pages.list()).toHaveLength(0);
  });
});

describe('revize 2026-12-24 / RD-9: vadná zpráva spojení', () => {
  it('RD-9: neplatný rámec WebSocketu odpojí jen tu stránku, most běží dál', async () => {
    const { live, pages } = await start();
    const ws = new WebSocket(`ws://127.0.0.1:${live.port}`, { origin: 'http://localhost:5173' });
    ws.on('error', () => undefined);
    await new Promise((r) => ws.once('open', r));
    const closed = new Promise((r) => ws.once('close', r));
    // Nemaskovaný rámec s vyhrazenými bity: protokol ho zakazuje (jako zpráva nad povolenou velikost).
    (ws as unknown as { _socket: { write(b: Buffer): void } })._socket.write(Buffer.from([0xf1, 0x01, 0x41]));
    await closed;
    expect(pages.list()).toHaveLength(0);
    expect(JSON.parse(await connect(live.port, 'http://localhost:5173'))).toMatchObject({ type: 'welcome' });
  });
});
