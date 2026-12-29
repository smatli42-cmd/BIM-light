import { describe, expect, it } from 'vitest';
import { toBase64 } from '../terrain/base64.ts';
import { fixture } from '../testing/fixture.ts';
import { MemoryArchive } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';

/** JPEG 64 × 64 bodů: jen hlavička a výplň. */
const HEAD = [0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 64, 0, 64, 3, 1, 34, 0, 2, 17, 1, 3, 17, 1];
const photo = (fill: string) =>
  `data:image/jpeg;base64,${toBase64(Uint8Array.from(HEAD))}${fill.repeat(80_000)}`;
const GRID = { x0: -741_610, y0: -1_044_010, step: 10, cols: 3, rows: 3, elevations: Array(9).fill(250), fetched: '2026-12-23' }; // prettier-ignore
const image = (fill: string) => ({ box: { x0: -741_610, y0: -1_044_010, x1: -741_590, y1: -1_043_990 }, data: photo(fill), fetched: '2026-12-23' }); // prettier-ignore

function setup(keep = 20) {
  const f = fixture();
  const georef = { sjtskY: 741_600, sjtskX: 1_044_000, rotationDeg: 0, elevationBpv: 250 };
  f.run('terrain.create', { grid: GRID, georef, image: image('A') });
  const store = new MemoryArchive();
  let t = 0;
  const archive = new ProjectArchive(store, () => new Date(1_800_000_000_000 + 1000 * t++), keep);
  const save = () => archive.save({ model: f.model, kind: 'auto', dirty: true });
  return { f, store, archive, save };
}

describe('navrh-teren kap. 5: průběžné ukládání s leteckým snímkem', () => {
  it('snímek se zapíše jednou, verze na něj odkazují a otevřou se s ním', async () => {
    const { f, store, archive, save } = setup();
    for (let i = 0; i < 5; i++) expect(await save()).toMatchObject({ ok: true });
    expect(store.imageWrites).toBe(1);
    for (const v of store.versions.values()) expect(v.text).not.toContain('A'.repeat(100));
    const back = await archive.loadLatest(f.model.project.id);
    expect(back.ok && back.model.site).toEqual(f.model.site);
  });

  it('snímek, na který už žádná verze neodkazuje, se uklidí; smazaný projekt nenechá nic', async () => {
    const { f, store, save } = setup(2);
    await save();
    f.run('terrain.update', { image: image('B') });
    await save();
    expect(store.pictures.size).toBe(2);
    await save();
    await save();
    expect(store.pictures.size).toBe(1);
    await store.removeProject(f.model.project.id);
    expect(store.pictures.size).toBe(0);
  });

  it('souběh dvou karet: snímek, který jiná karta uklidí před zápisem verze, se zapíše znovu', async () => {
    const { f, store, archive, save } = setup();
    const put = store.putVersion.bind(store);
    store.putVersion = async (v) => {
      store.pictures.clear();
      await put(v);
    };
    await save();
    const back = await archive.loadLatest(f.model.project.id);
    expect(back.ok && back.model.site).toEqual(f.model.site);
  });

  it('ztracený snímek nezabrání otevření projektu', async () => {
    const { f, store, archive, save } = setup();
    await save();
    store.pictures.clear();
    const back = await archive.loadLatest(f.model.project.id);
    expect(back).toMatchObject({ ok: true, fallback: false });
    expect(back.ok && back.model.site?.images[0]?.data).toBe('');
    expect(back.ok && back.model.site?.terrain).toEqual(f.model.site?.terrain);
  });

  it('revize 2026-12-29: ztracený snímek se po otevření ohlásí, uložení by ho zahodilo i ze souboru', async () => {
    const { f, store, archive, save } = setup();
    await save();
    const fine = await archive.loadLatest(f.model.project.id);
    expect(fine.ok && fine.issues).toEqual([]);
    store.pictures.clear();
    const back = await archive.loadLatest(f.model.project.id);
    expect(back.ok && back.issues.map((i) => [i.severity, i.message])).toEqual([
      ['error', expect.stringMatching(/chybí 1 obrázek .*Otevři ho ze souboru/)],
    ]);
  });

  it('projekt bez terénu se ukládá stejně jako dřív', async () => {
    const f = fixture();
    const store = new MemoryArchive();
    await new ProjectArchive(store, () => new Date()).save({ model: f.model, kind: 'auto', dirty: true });
    expect('images' in ([...store.versions.values()][0] as object)).toBe(false);
    expect(store.imageWrites).toBe(0);
  });
});
