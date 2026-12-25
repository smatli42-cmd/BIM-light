// site_fetchLimits (navrh-situace kap. 7 a 8, S4): dryRun nic nepošle, odejde jen obrys, výpadek služby = nezjištěno.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { Bridge } from './bridge.ts';
import { LivePages } from './live-pages.ts';
import { Router } from './router.ts';

const dirs: string[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true }));
});

it('navrh-situace S4 2: AI zjistí ochrany; mlčící služba je nezjištěno a starší údaj zůstane', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bim-omezeni-'));
  dirs.push(dir);
  const router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  const call = async (name: string, args: Record<string, unknown>) => {
    const t = (await router.callTool(name, args)).content.find((c) => c.type === 'text');
    return JSON.parse(t?.type === 'text' ? t.text : 'null') as Record<string, unknown>;
  };
  await call('project_open', { path: `${dir.replace(/\\/g, '/')}/dum.bim`, create: true, sample: 'situace' });
  const down = new Set(['ags.vuv.cz']);
  const fetch = vi.fn((url: string) => {
    if (down.has(new URL(url).host)) return Promise.reject(new TypeError('offline'));
    const zone = url.includes('CP_UAP/MapServer/19');
    const features = zone ? [{ attributes: { PrStavNazev: 'Vzorová zóna' } }] : [];
    return Promise.resolve(new Response(JSON.stringify({ features })));
  });
  vi.stubGlobal('fetch', fetch);

  expect(await call('site_fetchLimits', { dryRun: true })).toMatchObject({
    dryRun: true,
    place: expect.any(String),
  });
  expect(fetch).not.toHaveBeenCalled();
  const state = (r: Record<string, unknown>, kind: string) =>
    (r['rows'] as { kind: string; state: string }[]).find((x) => x.kind === kind)?.state;
  const first = await call('site_fetchLimits', {});
  expect(['zone', 'flood', 'nature', 'radon'].map((k) => state(first, k))).toEqual([
    'yes',
    'unknown',
    'no',
    'unknown',
  ]);
  expect(first['warning']).toMatch(/Nenahrazuje vyjádření úřadů/);
  for (const [url] of fetch.mock.calls) expect(decodeURIComponent(url)).not.toMatch(/dum|Situace/i);

  down.clear();
  down.add('geoportal.npu.cz');
  const second = await call('site_fetchLimits', {});
  expect(['zone', 'flood'].map((k) => state(second, k))).toEqual(['yes', 'no']);
  await call('history_undo', {});
  const back = await call('command_run', { name: 'site.limits', args: {} });
  expect(JSON.stringify(back)).toContain('nezjištěno');

  ['ags.vuv.cz', 'gis.nature.cz', 'mapy.geology.cz', 'ags.cuzk.gov.cz'].forEach((h) => down.add(h));
  expect(JSON.stringify(await call('site_fetchLimits', {}))).toMatch(/Žádná služba neodpověděla/);
});
