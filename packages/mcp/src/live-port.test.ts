// Port mostu naživo na požádání (oprava 2026-12-09: pět oken Claude Code drželo všech pět portů a šesté se
// nepřipojilo). Bez sítě: server je náhrada, hodiny falešné; skutečný port ověřuje stdio.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { LivePages, type PageSocket } from './live-pages.ts';
import { IDLE_MS, LivePort } from './live-port.ts';
import type { LiveServer } from './live-server.ts';
import { Router } from './router.ts';

const P = 'navrh-most-nazivo / port na požádání';

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

/** Náhrada serveru: `free` = volné porty; zapisuje otevřené a zavřené porty. */
function setup(free: number[] = [17321]) {
  const log: string[] = [];
  const pages = new LivePages({ client: () => 'claude-code', port: (): number => live.port() });
  const start = (_: LivePages, ports: readonly number[]): Promise<LiveServer | null> => {
    const port = ports.find((p) => free.includes(p));
    if (port === undefined) return Promise.resolve(null);
    log.push(`open ${port}`);
    return Promise.resolve({ port, close: () => Promise.resolve(void log.push(`close ${port}`)) });
  };
  const live = new LivePort(pages, { start });
  return { pages, live, log, router: new Router(new Bridge(), pages, live) };
}

/** Stránka připojená k mostu; vrátí funkci, která ji odpojí. */
function page(pages: LivePages) {
  let toBridge: (t: string) => void = () => {};
  let closed: () => void = () => {};
  const socket: PageSocket = {
    send: () => {},
    close: () => closed(),
    onMessage: (fn) => (toBridge = fn),
    onClose: (fn) => (closed = fn),
  };
  pages.attach(socket);
  const hello = { type: 'hello', protocol: 1, appVersion: 't', schemaVersion: 1, projectName: 'Hala' };
  toBridge(JSON.stringify({ ...hello, url: 'http://localhost:5173/BIM-light/', busy: false }));
  return () => closed();
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe(P, () => {
  it(`${P}: bez app_list port neotevřen (ani práce se souborem ho neotevře)`, async () => {
    const { live, log, router } = setup();
    await router.callTool('project_summary');
    expect(live.port()).toBe(0);
    expect(log).toEqual([]);
  });

  it(`${P}: app_list port otevře a most volá; bez stránky se po 2 min zavře`, async () => {
    const { live, log, router } = setup();
    const r = json(await router.callTool('app_list'));
    expect(r).toMatchObject({
      bridge: { port: 17321 },
      calling: { tellUser: expect.stringMatching(/17321/) },
    });
    expect(live.port()).toBe(17321);
    await vi.advanceTimersByTimeAsync(IDLE_MS - 1);
    expect(live.port()).toBe(17321);
    await vi.advanceTimersByTimeAsync(1);
    expect(live.port()).toBe(0);
    expect(log).toEqual(['open 17321', 'close 17321']);
    // Další app_list port otevře znovu.
    await router.callTool('app_list');
    expect(live.port()).toBe(17321);
  });

  it(`${P}: připojená stránka port drží; po odpojení se zavře až po 2 min (čas na nové připojení)`, async () => {
    const { pages, live, router } = setup();
    await router.callTool('app_list');
    const drop = page(pages);
    await vi.advanceTimersByTimeAsync(IDLE_MS * 5);
    expect(live.port()).toBe(17321);
    drop();
    await vi.advanceTimersByTimeAsync(IDLE_MS / 2);
    page(pages); // stránka se znovu připojila
    await vi.advanceTimersByTimeAsync(IDLE_MS * 2);
    expect(live.port()).toBe(17321);
  });

  it(`${P}: jiný nástroj programu (app_use) port také otevře`, async () => {
    const { live, router } = setup();
    expect(json(await router.callTool('app_use'))).toMatchObject({ error: { code: 'no-app' } });
    expect(live.port()).toBe(17321);
  });

  it(`${P}: všechny porty obsazené = app_list to řekne srozumitelně (ne tiché bridge: null)`, async () => {
    const { live, router } = setup([]);
    const r = json(await router.callTool('app_list'));
    expect(r['bridge']).toBeNull();
    expect(String(r['bridgeError'])).toMatch(/Všech 20 portů.*jiná okna Claude Code.*zavři nebo archivuj/);
    expect(live.port()).toBe(0);
  });

  it(`${P}: dvě volání najednou otevřou jen jeden port`, async () => {
    const { live, log } = setup([17321, 17322]);
    await Promise.all([live.open(), live.open()]);
    expect(log).toEqual(['open 17321']);
  });

  it(`${P}: chyba při spuštění serveru = most bez portu, app_list odpoví (ne pád nástroje)`, async () => {
    const pages = new LivePages({ client: () => 'c', port: () => 0 });
    const live = new LivePort(pages, { start: () => Promise.reject(new Error('port 99999')) });
    const r = json(await new Router(new Bridge(), pages, live).callTool('app_list'));
    expect(r['bridge']).toBeNull();
  });

  it(`${P}: zavření během otevírání port nenechá otevřený`, async () => {
    const { live, log } = setup();
    const opening = live.open();
    await live.close();
    await opening;
    expect(live.port()).toBe(0);
    expect(log).toEqual(['open 17321', 'close 17321']);
  });
});
