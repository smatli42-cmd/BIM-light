// site_fetchBackdrops (docs/navrh-situace.md kap. 7 a 8): dotaz jen na ČÚZK a jen s výřezem, dryRun nic nepošle, výpadek
// snímku nezahodí parcely. Síť je náhradní, živá služba se nevolá.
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

const ring = [[-741710, -1043980], [-741680, -1043980], [-741680, -1043950], [-741710, -1043950], [-741710, -1043980]]; // prettier-ignore
const PARCELS = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        id: 1,
        cisloparcely: '882',
        druhcislovanikod: 1,
        katastralniuzemi: 5,
        vymeraparcely: 900,
      },
      geometry: { type: 'Polygon', coordinates: [ring] },
    },
  ],
};

async function project() {
  const dir = mkdtempSync(join(tmpdir(), 'bim-situace-'));
  dirs.push(dir);
  const router = new Router(new Bridge(), new LivePages({ client: () => 'test', port: () => 0 }));
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = await router.callTool(name, args);
    const t = r.content.find((c) => c.type === 'text');
    return JSON.parse(t?.type === 'text' ? t.text : 'null') as Record<string, never>;
  };
  await call('project_open', { path: `${dir.replace(/\\/g, '/')}/dum.bim`, create: true, sample: 'situace' });
  return call;
}

it('navrh-situace S1 7 a 9: dryRun nic nepošle; parcely přijdou i bez snímku; odejde jen výřez na ČÚZK', async () => {
  const call = await project();
  const fetch = vi.fn((url: string) =>
    url.includes('ORTOFOTO')
      ? Promise.resolve(new Response('x', { status: 503 }))
      : Promise.resolve(new Response(JSON.stringify(PARCELS))),
  );
  vi.stubGlobal('fetch', fetch);
  const plan = await call('site_fetchBackdrops', { sheet: 'c3', dryRun: true });
  expect(plan).toMatchObject({ dryRun: true, to: expect.stringContaining('ags.cuzk.gov.cz') });
  expect(fetch).not.toHaveBeenCalled();
  const done = await call('site_fetchBackdrops', { sheet: 'c3' });
  expect(done).toMatchObject({
    parcels: { count: 1 },
    photo: { error: expect.stringMatching(/není dostupná/) },
  });
  for (const [url] of fetch.mock.calls) {
    expect(url).toMatch(/^https:\/\/(ags|services|dmvs)\.cuzk\.gov\.cz\//);
    expect(decodeURIComponent(url)).not.toMatch(/dum|Situace/i);
  }
  const rows = await call('command_run', { name: 'site.parcels', args: {}, fields: ['number'] });
  expect(JSON.stringify(rows)).toContain('st. 882');
});

const jpeg = (w: number, h: number) =>
  new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 8, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 0xff, 0xd9]);

it('základy 6: jedno stažení je jeden krok Zpět; prázdné parcely nesmažou, co v projektu je', async () => {
  const call = await project();
  const numbers = async () =>
    JSON.stringify(await call('command_run', { name: 'site.parcels', args: {}, fields: ['number'] }));
  const before = await numbers();
  let parcels: unknown = PARCELS;
  vi.stubGlobal('fetch', (url: string) => {
    const [w, h] = (new URL(url).searchParams.get('size') ?? '0,0').split(',').map(Number);
    const body = url.includes('ORTOFOTO') ? jpeg(w!, h!) : JSON.stringify(parcels);
    return Promise.resolve(new Response(body));
  });
  const done = await call('site_fetchBackdrops', { sheet: 'c3' });
  expect(done).toMatchObject({ parcels: { count: 1 }, photo: { kB: expect.any(Number) } });
  expect(await numbers()).not.toBe(before);
  await call('history_undo', {});
  expect(await numbers()).toBe(before);

  parcels = { type: 'FeatureCollection', features: [] };
  const empty = await call('site_fetchBackdrops', { sheet: 'c3', photo: false });
  expect(empty).toMatchObject({ parcels: { error: expect.stringMatching(/mapa tu není/) } });
  expect(await numbers()).toBe(before);
});

it('navrh-situace S2 6: území bez digitální mapy vrátí důvod, obrázek mapy se stáhne na pokyn', async () => {
  const call = await project();
  const areas = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: null,
        properties: { kod: 670553, nazev: 'Vzorov', existujedigitalnimapa: '0' },
      },
    ],
  };
  const asked: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    const q = new URL(url).searchParams;
    if (url.includes('MapServer/7')) return Promise.resolve(new Response(JSON.stringify(areas)));
    if (url.includes('wms.asp'))
      return Promise.resolve(new Response(jpeg(Number(q.get('WIDTH')), Number(q.get('HEIGHT')))));
    return Promise.resolve(new Response(JSON.stringify(PARCELS)));
  });
  const only = { sheet: 'c2', parcels: false, names: false, photo: false };
  const plan = await call('site_fetchBackdrops', { ...only, dryRun: true });
  expect(plan).toMatchObject({ parts: ['cadastre'] });
  expect(asked).toEqual([]);
  const none = await call('site_fetchBackdrops', only);
  expect(none).toMatchObject({ cadastre: { error: expect.stringMatching(/^Území Vzorov nemá digitální/) } });
  expect(asked.some((u) => u.includes('/dxf/'))).toBe(false);
  const done = await call('site_fetchBackdrops', { ...only, cadastre: false, picture: true });
  expect(done).toMatchObject({ picture: { kB: expect.any(Number) } });
  const sources = await call('command_run', { name: 'site.sources', args: {} });
  expect(JSON.stringify(sources)).toMatch(/"kind":\s*"cadastre"/);
});

it('navrh-situace S3 3: AI se zeptá na síť v bodě; odejde jen bod, výpadek vrátí důvod', async () => {
  const call = await project();
  const asked: string[] = [];
  const properties = { objektovytypnazev: 'Trasa vodovodní sítě', nazevspravce: 'Vymyšlené vodovody' };
  let up = true;
  vi.stubGlobal('fetch', (url: string) => {
    asked.push(url);
    return up
      ? Promise.resolve(new Response(JSON.stringify({ features: [{ properties }] })))
      : Promise.reject(new TypeError('offline'));
  });
  const at = [-741_648.6, -1_043_967.4];
  const ok = await call('site_networkInfo', { at });
  expect(JSON.stringify(ok)).toContain('Vymyšlené vodovody');
  expect(asked.every((u) => u.startsWith('https://dmvs.cuzk.gov.cz/api/wms/dtm_ti_ver?'))).toBe(true);
  up = false;
  expect(JSON.stringify(await call('site_networkInfo', { at }))).toMatch(/není dostupná/);
});
