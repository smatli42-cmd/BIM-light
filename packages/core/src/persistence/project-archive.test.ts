import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { QuotaError } from './archive.ts';
import { MemoryArchive } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { serializeProject } from './project-file.ts';

const T = 'rozhodnutí 17a / ukládání do prohlížeče';

function setup(keep = 20) {
  let t = Date.UTC(2026, 10, 29, 8, 0);
  const store = new MemoryArchive();
  const archive = new ProjectArchive(store, () => new Date((t += 60_000)), keep);
  const f = fixture();
  return { store, archive, f };
}

describe(T, () => {
  it(`${T}: uložení a načtení poslední verze dá stejný model`, async () => {
    const { archive, f } = setup();
    room(f);
    const r = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(r.ok).toBe(true);
    const back = await archive.loadLatest(f.model.project.id);
    expect(back.ok && back.model).toEqual(f.model);
    expect(back.ok && back.fallback).toBe(false);
  });

  it(`${T}: atomický zápis – při chybě zápisu zůstane ukazatel na staré dobré verzi`, async () => {
    const { store, archive, f } = setup();
    const first = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    room(f);
    store.failNextWrite = new Error('výpadek');
    const second = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(second.ok).toBe(false);
    const meta = await store.getMeta(f.model.project.id);
    expect(first.ok && meta?.head).toBe(first.ok && first.versionId);
    expect(store.versions.size).toBe(1);
  });

  it('revize 02-6: chyba záznamu projektu = odmítnutí { ok: false }, ne výjimka; ukazatel zůstane', async () => {
    const { store, archive, f } = setup();
    const first = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    room(f);
    store.putMeta = () => Promise.reject(new Error('výpadek záznamu'));
    const second = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(second).toMatchObject({ ok: false, quota: false, error: /výpadek záznamu/ });
    expect(first.ok && (await store.getMeta(f.model.project.id))?.head).toBe(first.ok && first.versionId);
    expect(store.versions.size).toBe(1);
  });

  it('revize 02-6: chyba úklidu starých verzí uložení nezmaří', async () => {
    const { store, archive, f } = setup(1);
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    store.removeVersion = () => Promise.reject(new Error('úklid selhal'));
    const r = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(r.ok).toBe(true);
    expect((await store.getMeta(f.model.project.id))?.head).toBe(r.ok && r.versionId);
  });

  it(`${T}: drží se posledních N průběžných verzí, ruční verze zůstanou všechny`, async () => {
    const { archive, f } = setup(3);
    await archive.save({ model: f.model, kind: 'manual', dirty: false, label: 'A_2026.bim' });
    for (let i = 0; i < 6; i++) {
      f.run('storey.create', { name: `NP${i}`, elevation: 3000 * (i + 1), height: 3000 });
      await archive.save({ model: f.model, kind: 'auto', dirty: true });
    }
    const versions = await archive.versions(f.model.project.id);
    expect(versions.filter((v) => v.kind === 'auto')).toHaveLength(3);
    expect(versions.filter((v) => v.kind === 'manual')).toHaveLength(1);
    const latest = await archive.loadLatest(f.model.project.id);
    expect(latest.ok && latest.model).toEqual(f.model);
  });

  it('fronta 02-11: původní text před migrací průběžné verze nevytlačí', async () => {
    const { archive, f } = setup(3);
    const original = await archive.save({ model: f.model, kind: 'original', dirty: true, text: 'původní' });
    for (let i = 0; i < 6; i++) await archive.save({ model: f.model, kind: 'auto', dirty: true });
    const versions = await archive.versions(f.model.project.id);
    expect(versions.some((v) => original.ok && v.id === original.versionId)).toBe(true);
    expect(versions.filter((v) => v.kind === 'auto')).toHaveLength(3);
  });

  it(`${T}: poškozená poslední verze → otevře se předchozí a výsledek to řekne`, async () => {
    const { store, archive, f } = setup();
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    const good = f.model;
    room(f);
    const bad = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    if (!bad.ok) throw new Error('zápis');
    const v = store.versions.get(bad.versionId);
    if (v) store.versions.set(v.id, { ...v, text: '{"format":"bim-light-project", poškozeno' });
    const r = await archive.loadLatest(good.project.id);
    expect(r.ok && r.fallback).toBe(true);
    expect(r.ok && r.model).toEqual(good);
  });

  it(`${T}: migrace nad kopií – uložený text starší verze se načtením nezmění`, async () => {
    const { store, archive, f } = setup();
    const old = { ...JSON.parse(serializeProject(f.model)), schemaVersion: f.model.schemaVersion - 1 };
    const text = JSON.stringify(old);
    await archive.save({ model: f.model, kind: 'auto', dirty: true, text, schemaVersion: old.schemaVersion });
    const r = await archive.loadLatest(f.model.project.id);
    expect(r.ok && r.migratedFrom).toBe(old.schemaVersion);
    expect([...store.versions.values()][0]?.text).toBe(text);
  });

  it(`${T}: hlídání kvóty – málo místa = chyba s příznakem, žádná tichá ztráta`, async () => {
    const { store, archive, f } = setup();
    store.quota = 10;
    const r = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(r).toMatchObject({ ok: false, quota: true });
    store.quota = undefined;
    store.failNextWrite = new QuotaError();
    const r2 = await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(r2).toMatchObject({ ok: false, quota: true });
  });

  it(`${T}: trvalé úložiště se vyžádá hned při prvním uložení (jen jednou)`, async () => {
    const { store, archive, f } = setup();
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect(store.persistCalls).toBe(1);
    expect(archive.persisted).toBe(true);
  });

  it(`${T}: obnova po pádu nabídne jen projekty s neuloženou prací, od nejnovějšího`, async () => {
    const { archive, f } = setup();
    const base = fixture().model;
    const other = { model: { ...base, project: { ...base.project, id: 'jiny-projekt' } } };
    await archive.save({ model: other.model, kind: 'auto', dirty: true });
    await archive.save({ model: f.model, kind: 'manual', dirty: false });
    expect((await archive.recoverable()).map((m) => m.key)).toEqual([other.model.project.id]);
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect((await archive.recoverable()).map((m) => m.key)).toEqual([
      f.model.project.id,
      other.model.project.id,
    ]);
    await archive.setDirty(f.model.project.id, false);
    expect(await archive.recoverable()).toHaveLength(1);
  });
});
