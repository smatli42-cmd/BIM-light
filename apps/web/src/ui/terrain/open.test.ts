// Načíst znovu v info boxu terénu (navrh-teren T1a): stejné místo z ČÚZK jedním krokem Zpět, výpadek nic nezmění.
import {
  buildSample,
  createGlobalId,
  findSample,
  gridBox,
  type DownloadRequest,
  type GridSource,
} from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { answer } from './fake-cuzk.ts';
import { canReload, reloadAll, reloadSources, todayIn } from './open.ts';
import { TerrainWizard } from './wizard.ts';

const net = { download: async (r: DownloadRequest) => answer(r.url) };
const dead = { download: () => Promise.reject(Object.assign(new Error('x'), { name: 'TimeoutError' })) };

async function withTerrain(parcels = true) {
  const s = new Session(buildSample(findSample('nastroj-3d')!, () => createGlobalId()));
  const w = new TerrainWizard(
    () => s.model,
    net,
    '2026-12-23',
    () => {},
  );
  w.setText('Riegrovy sady, Praha');
  w.setWant('parcels', parcels);
  await w.search();
  await w.download();
  expect(s.run('terrain.create', w.params()!).ok).toBe(true);
  return s;
}
const source = (s: Session) => s.model.site!.terrain!.sources[0] as GridSource;

it('navrh-teren T1a / Načíst znovu: stejný výřez, nové id zdroje ne, jeden krok Zpět', async () => {
  const s = await withTerrain();
  const [before, site] = [source(s), s.model.site];
  expect(canReload(before)).toBe(true);
  await reloadSources(s, [before], net);
  expect(source(s)).toMatchObject({ x0: before.x0, y0: before.y0, cols: 101, rows: 101, origin: 'cuzk' });
  expect(source(s).heights).toBe(before.heights);
  expect(s.model.site!.images).toHaveLength(1);
  s.undo();
  expect(s.model.site).toBe(site);
});

it('navrh-teren T1a 4 / Načíst znovu při výpadku: projekt beze změny', async () => {
  const s = await withTerrain();
  const { model } = s;
  await reloadSources(s, [source(s)], dead);
  expect(s.model).toBe(model);
});

it('navrh-teren T1a / Načíst znovu: vlastní výšky se z ČÚZK nepřepíšou', () => {
  const s = new Session(buildSample(findSample('teren')!, () => createGlobalId()));
  expect(canReload(source(s))).toBe(false);
});

it('kontrola rozdílu T1a / Načíst znovu: parcely, které v projektu nejsou, nepřidá', async () => {
  const s = await withTerrain(false);
  await reloadSources(s, [source(s)], net);
  expect(s.model.site!.parcels).toEqual([]);
});

it('navrh-situace 6.3 (revize RS-4): Načíst znovu nechá parcelám místo čísla, druh pozemku a den stažení', async () => {
  const s = await withTerrain();
  expect(s.model.site!.parcels.every((p) => p.fetched)).toBe(true);
  const parcels = s.model.site!.parcels.map(({ id: _id, ...p }) => {
    const [a, b, c] = p.rings[0]!;
    const labelAt = [(a![0] + b![0] + c![0]) / 3, (a![1] + b![1] + c![1]) / 3];
    return { ...p, labelAt, landKind: 13, fetched: '2026-12-01' };
  });
  s.run('site.setParcels', { parcels, box: gridBox(source(s)) });
  const before = s.model.site!.parcels;
  // Skutečná služba posílá i druh pozemku.
  const kinds = {
    download: async (r: DownloadRequest) =>
      r.url.includes('geojson')
        ? new TextEncoder().encode(
            new TextDecoder().decode(answer(r.url)).replace('"vymera', '"druhpozemkukod":14,"vymera'),
          )
        : answer(r.url),
  };
  await reloadSources(s, [source(s)], kinds);
  const after = s.model.site!.parcels;
  expect(after).not.toBe(before);
  expect(after.map((p) => p.labelAt)).toEqual(before.map((p) => p.labelAt));
  expect(after.every((p) => p.landKind === 14 && p.fetched && p.fetched > '2026-12-01')).toBe(true);
});

it('navrh-teren T1a (revize RS-6): Načíst znovu obnoví všechny podklady z ČÚZK, ne jen první', async () => {
  const s = await withTerrain();
  const { id: _i, kind: _k, ...grid } = source(s);
  s.run('terrain.addSource', { grid: { ...grid, x0: grid.x0 + 100 } });
  const old = s.model.site!.terrain!.sources;
  await reloadAll(s, net);
  const now = s.model.site!.terrain!.sources;
  expect(now.map((g) => g.id)).toEqual(old.map((g) => g.id));
  expect(now.every((g) => g.fetched !== '2026-12-23' || todayIn(new Date()) === '2026-12-23')).toBe(true);
  expect(now.every((g, i) => g !== old[i])).toBe(true);
});

/** Terén se dvěma podklady vedle sebe; snímek patří prvnímu. */
async function twoSources() {
  const s = await withTerrain();
  const { id: _i, kind: _k, ...grid } = source(s);
  s.run('terrain.addSource', { grid: { ...grid, x0: grid.x0 + 600 } });
  return s;
}

it('navrh-teren T1a (revize RS-6): snímek zůstane u svého podkladu a vše je jeden krok Zpět', async () => {
  const s = await twoSources();
  const { site } = s.model;
  await reloadAll(s, net);
  expect(s.model.site).not.toBe(site);
  expect(s.model.site!.images.map((i) => i.box)).toEqual(site!.images.map((i) => i.box));
  s.undo();
  expect(s.model.site).toBe(site);
});

it('navrh-teren T1a (revize RS-6): výpadek u druhého podkladu nezmění ani první', async () => {
  const s = await twoSources();
  const { model } = s;
  let heights = 0;
  // Druhý podklad: výšky už služba nevydá.
  const failing = {
    download: (r: DownloadRequest) => {
      if (/dmr/i.test(r.url)) heights++;
      return heights > 1 ? dead.download() : net.download(r);
    },
  };
  await reloadAll(s, failing);
  expect(heights).toBeGreaterThan(1);
  expect(s.model).toBe(model);
});
