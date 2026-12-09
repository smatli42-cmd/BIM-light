// Výběr mostu „okno, které volá“ (navrh-most-nazivo část 2, výběr mostu): app_list bez stránky = most 2 minuty
// „volá“, stránka to dostane ve `welcome` (i znovu, když už je u mostu s otevřenou nabídkou). Bez sítě.
import { Bridge, type McpResult } from './bridge.ts';
import { CALLING_MS, LivePages, type PageSocket } from './live-pages.ts';
import { Router } from './router.ts';
import { describe, expect, it } from 'vitest';

const P = 'navrh-most-nazivo / výběr mostu';

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};

const hello = {
  type: 'hello',
  protocol: 1,
  appVersion: 'test',
  schemaVersion: 1,
  projectName: 'Hala',
  url: 'http://localhost:5173/BIM-light/',
  busy: false,
};

/** Stránka, která jen sbírá zprávy mostu. */
function page(pages: LivePages) {
  const inbox: Record<string, unknown>[] = [];
  let toBridge: (t: string) => void = () => {};
  const socket: PageSocket = {
    send: (t) => inbox.push(JSON.parse(t) as Record<string, unknown>),
    close: () => {},
    onMessage: (fn) => (toBridge = fn),
    onClose: () => {},
  };
  pages.attach(socket);
  toBridge(JSON.stringify(hello));
  return inbox;
}

function setup(port = 17322) {
  let now = Date.parse('2026-12-09T10:00:00.000Z');
  const pages = new LivePages({ client: () => 'claude-code', port: () => port, now: () => now });
  const tick = (ms: number) => (now += ms);
  return { pages, router: new Router(new Bridge(), pages), tick };
}

describe(P, () => {
  it(`${P}: bez app_list most nevolá; app_list bez stránky = volá 2 min a řekne, co má udělat uživatel`, async () => {
    expect(page(setup().pages)[0]).not.toHaveProperty('calling');
    const fresh = setup();
    const r = json(await fresh.router.callTool('app_list'));
    expect(r['calling']).toMatchObject({ until: '2026-12-09T10:02:00.000Z' });
    expect(String((r['calling'] as { tellUser: string }).tellUser)).toMatch(
      /Soubor › Připojit AI.*port 17322/,
    );
    expect(page(fresh.pages)[0]).toMatchObject({ type: 'welcome', calling: true });
    fresh.tick(CALLING_MS);
    expect(page(fresh.pages)[0]).not.toHaveProperty('calling');
  });

  it(`${P}: stránka už u mostu (otevřená nabídka) dostane nové welcome s calling hned`, async () => {
    const { pages, router } = setup();
    const inbox = page(pages);
    const r = json(await router.callTool('app_list'));
    expect(inbox.at(-1)).toMatchObject({ type: 'welcome', calling: true, port: 17322 });
    expect((r['calling'] as { tellUser: string }).tellUser).toMatch(/app_use/);
  });

  it(`${P}: po app_use okno pracuje ve stránce – už nevolá; most bez portu nevolá vůbec`, async () => {
    const { pages, router } = setup();
    page(pages);
    await router.callTool('app_list');
    expect(pages.calling()).toBe(true);
    await router.callTool('app_use');
    expect(pages.calling()).toBe(false);
    expect(json(await router.callTool('app_list'))).not.toHaveProperty('calling');
    const off = setup(0);
    expect(json(await off.router.callTool('app_list'))).not.toHaveProperty('calling');
    expect(off.pages.calling()).toBe(false);
  });
});
