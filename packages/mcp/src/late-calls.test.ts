// Zápis bez včasné odpovědi (nález z praxe 2. 1. 2027, docs/STAV-ai.md): AI se dozví, jestli se provedl, a zopakovaný
// se nespustí podruhé. Stránku zastupuje fronta: odpoví, až jí test řekne, nebo volání zahodí jako opožděné.
import { LIVE_PROTOCOL_VERSION, parseBridgeMessage, type ToolReply } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Bridge, type McpResult } from './bridge.ts';
import { writes, type LateRow } from './late-calls.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';

const P = 'nález z praxe 2027-01-02 / most, zápis bez včasné odpovědi';
const WALL = { name: 'wall.delete', args: { wallId: 'w1' } };
const OTHER = { name: 'wall.delete', args: { wallId: 'w2' } };

const json = (r: McpResult) => {
  const t = r.content.find((c) => c.type === 'text');
  return JSON.parse(t && t.type === 'text' ? t.text : 'null') as Record<string, unknown>;
};
const code = (r: McpResult) => (json(r)['error'] as { code: string } | undefined)?.code;
const states = (r: McpResult) => ((json(r)['lateCalls'] ?? []) as LateRow[]).map((x) => x.state);

async function setup() {
  const pages = new LivePages({ client: () => 'claude-code', port: () => 17321, timeoutMs: 20 });
  const router = new Router(new Bridge(), pages);
  const queue: { id: number; tool: string }[] = [];
  let busy = false;
  let [toBridge, closed]: [(t: string) => void, () => void] = [() => {}, () => {}];
  const answer = (id: number, r: ToolReply) => toBridge(JSON.stringify({ type: 'reply', id, ...r }));
  pages.attach({
    send: (text) => {
      const m = parseBridgeMessage(text);
      if (m?.type !== 'call') return;
      queue.push(m);
      if (!busy) queueMicrotask(() => answer(m.id, { ok: true, data: { created: [`n${m.id}`] } }));
    },
    close: () => {},
    onMessage: (fn) => (toBridge = fn),
    onClose: (fn) => (closed = fn),
  });
  const hello = { type: 'hello', protocol: LIVE_PROTOCOL_VERSION, appVersion: 'test', schemaVersion: 1 };
  toBridge(JSON.stringify({ ...hello, projectName: 'Hala', url: 'http://localhost:5173/', busy: false }));
  await router.callTool('app_use');
  return {
    router,
    answer,
    close: () => closed(),
    /** Stránka se ozvala, že zase běží. */
    status: () => toBridge(JSON.stringify({ type: 'status', projectName: 'Hala', busy: false })),
    /** Zápis, na který stránka do konce lhůty neodpoví; vrátí jeho číslo. */
    late: async (args: Record<string, unknown>, tool = 'command_run') => {
      busy = true;
      const r = await router.callTool(tool, args);
      busy = false;
      expect(code(r)).toBe('timeout');
      expect(JSON.stringify(json(r))).toContain('lateCalls');
      return queue.at(-1)!.id;
    },
    sent: () => queue.length,
  };
}

describe(P, () => {
  it(`${P}: dotazy a nástroje pohledu se nehlídají, zápisy ano`, () => {
    expect(writes('command.run', WALL)).toBe(true);
    expect(writes('ai.batch', { action: 'begin' })).toBe(true);
    expect(writes('command.run', { name: 'levelDim.targets', args: {} })).toBe(false);
    expect(writes('app.capture', {})).toBe(false);
  });

  it(`${P}: stránka ho dopočítala pozdě = app_state řekne done i s tím, co vzniklo`, async () => {
    const s = await setup();
    const id = await s.late(WALL);
    s.answer(id, { ok: true, data: { created: ['k1'] } });
    const r = json(await s.router.callTool('app_state'));
    expect(r['lateCalls']).toMatchObject([{ state: 'done', args: WALL, created: ['k1'] }]);
    // AI výsledek dostala: podruhé se nehlásí.
    expect(states(await s.router.callTool('app_state'))).toEqual([]);
  });

  it(`${P}: stránka ho zahodila = skipped a smí se zopakovat; odmítnutý = failed`, async () => {
    const s = await setup();
    await s.late(WALL);
    const failed = await s.late(OTHER);
    s.answer(failed, { ok: false, error: { code: 'command', message: 'Stěna neexistuje' } });
    expect(states(await s.router.callTool('app_state'))).toEqual(['skipped', 'failed']);
    expect(json(await s.router.callTool('command_run', WALL))['created']).toBeDefined();
  });

  it(`${P}: stejný zápis se podruhé nespustí – nejdřív pending, po doběhnutí vrátí první výsledek`, async () => {
    const s = await setup();
    const id = await s.late(WALL);
    const before = s.sent();
    expect(code(await s.router.callTool('command_run', WALL))).toBe('pending');
    s.answer(id, { ok: true, data: { created: ['k1'] } });
    const again = json(await s.router.callTool('command_run', WALL));
    expect(again).toMatchObject({ created: ['k1'], late: expect.stringContaining('podruhé se nespustil') });
    expect(s.sent()).toBe(before);
    // Další stejný zápis už je záměr.
    await s.router.callTool('command_run', WALL);
    expect(s.sent()).toBe(before + 1);
  });

  it(`${P}: po Zpět, po vrácení dávky a po odpojení je stav unknown, ne done`, async () => {
    for (const undo of ['history_undo', 'ai_batch']) {
      const s = await setup();
      s.answer(await s.late(WALL), { ok: true, data: {} });
      await s.router.callTool(undo, undo === 'ai_batch' ? { action: 'rollback' } : {});
      expect(states(await s.router.callTool('app_state')), undo).toEqual(['unknown']);
    }
    const s = await setup();
    await s.late(WALL);
    s.close();
    expect(states(await s.router.callTool('app_list'))).toEqual(['unknown']);
  });

  it('STAV-odolnost / záznam kroků 3: most ví, kdy se stránka odpojila, při jakém volání a jak dlouho čekalo', async () => {
    const s = await setup();
    await s.router.callTool('command_run', OTHER);
    expect(json(await s.router.callTool('app_state'))['disconnects']).toBeUndefined();
    // Most už čekat přestal, stránka ale pořád počítá.
    await s.late(WALL);
    s.close();
    const { disconnects } = json(await s.router.callTool('app_list')) as {
      disconnects: { at: string; waiting: { tool: string; waitedMs: number }[] }[];
    };
    expect(disconnects).toHaveLength(1);
    expect(Date.parse(disconnects[0]!.at)).toBeGreaterThan(0);
    expect(disconnects[0]!.waiting.map((w) => w.tool)).toEqual(['wall.delete']);
    expect(disconnects[0]!.waiting[0]!.waitedMs).toBeGreaterThanOrEqual(19);
    expect(JSON.stringify(disconnects)).not.toContain('w1');
  });

  it('STAV-odolnost / záznam kroků 3: volání, které stránka po lhůtě přeskočila, se při odpojení neuvádí', async () => {
    const s = await setup();
    await s.late(WALL);
    await new Promise((r) => setTimeout(r, 5));
    s.status();
    s.close();
    const { disconnects } = json(await s.router.callTool('app_list')) as {
      disconnects: { waiting: unknown[] }[];
    };
    expect(disconnects.map((d) => d.waiting)).toEqual([[]]);
  });

  it(`${P}: opožděné otevření dávky nezablokuje další dávku se stejným názvem`, async () => {
    const s = await setup();
    const begin = { action: 'begin', label: 'Kóty' };
    s.answer(await s.late(begin, 'ai_batch'), { ok: true, data: {} });
    const before = s.sent();
    await s.router.callTool('ai_batch', begin);
    expect(s.sent()).toBe(before + 1);
  });
});
