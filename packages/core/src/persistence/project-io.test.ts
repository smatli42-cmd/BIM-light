import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { serializeProject } from './project-file.ts';
import { openProjectFile, saveProjectFile } from './project-io.ts';

const T = 'rozhodnutí 17 / soubor projektu';

function setup() {
  const p = memoryProjectPlatform(() => new Date(2026, 10, 21, 9, 15));
  return { p, archive: new ProjectArchive(p.archive, p.now), f: fixture() };
}

describe(T, () => {
  it(`${T}: Uložit jako → otevřít dá stejný model; Undo po otevření začíná čistě`, async () => {
    const { p, archive, f } = setup();
    room(f);
    p.files.saveAsName = 'Dům.bim';
    const saved = await saveProjectFile(p, archive, f.model);
    expect(saved.ok && saved.ref.name).toBe('Dům.bim');
    p.files.picked = 'Dům.bim';
    const opened = await openProjectFile(p, archive);
    if (!opened.ok) throw new Error('neotevřel se');
    expect(opened.model).toEqual(f.model);
    expect(f.editor.canUndo).toBe(true);
    f.editor.load(opened.model);
    expect(f.editor.canUndo).toBe(false);
  });

  it(`${T}: ruční uložení vytvoří datovanou verzi „Dům_2026-11-21_0915.bim“`, async () => {
    const { p, archive, f } = setup();
    p.files.saveAsName = 'Dům.bim';
    const r = await saveProjectFile(p, archive, f.model);
    expect(r.ok && r.label).toBe('Dům_2026-11-21_0915.bim');
    const versions = await archive.versions(f.model.project.id);
    expect(versions.map((v) => [v.kind, v.label])).toEqual([['manual', 'Dům_2026-11-21_0915.bim']]);
    expect((await archive.projects())[0]).toMatchObject({ dirty: false, fileName: 'Dům.bim' });
  });

  it('STAV-ukladani 36: uložení beze změny nezaloží další ruční verzi, změna a jiný název ano', async () => {
    const { p, archive, f } = setup();
    const { id } = f.model.project;
    const manual = async () => (await archive.versions(id)).filter((v) => v.kind === 'manual').length;
    const first = await saveProjectFile(p, archive, f.model);
    if (!first.ok) throw new Error('neuložilo se');
    await archive.setDirty(id, true);
    const again = await saveProjectFile(p, archive, f.model, { ref: first.ref });
    expect(again).toMatchObject({ ok: true, label: first.label });
    expect(await manual()).toBe(1);
    expect((await archive.store.getMeta(id))?.dirty).toBe(false);
    // Poškozená verze se nepočítá, uloží se znovu.
    for (const [k, v] of p.archive.versions) p.archive.versions.set(k, { ...v, text: 'x' });
    await saveProjectFile(p, archive, f.model, { ref: first.ref });
    expect(await manual()).toBe(2);
    p.files.saveAsName = 'Jiný.bim';
    await saveProjectFile(p, archive, f.model, { as: true });
    expect(await manual()).toBe(3);
    expect((await archive.store.getMeta(id))?.fileName).toBe('Jiný.bim');
    room(f);
    await saveProjectFile(p, archive, f.model, { ref: await p.files.recall(id) });
    expect(await manual()).toBe(4);
  });

  it(`${T}: Uložit přepíše zapamatovaný soubor bez dialogu; zrušený dialog nic neuloží`, async () => {
    const { p, archive, f } = setup();
    p.files.saveAsName = null;
    expect(await saveProjectFile(p, archive, f.model)).toEqual({ ok: false, cancelled: true });
    expect(p.files.disk.size).toBe(0);
    const ref = { name: 'Stávající.bim', writable: true };
    const r = await saveProjectFile(p, archive, f.model, { ref });
    expect(r.ok && r.ref).toMatchObject(ref);
    expect(p.files.disk.get('Stávající.bim')).toBe(serializeProject(f.model));
    expect(await p.files.recall(f.model.project.id)).toMatchObject(ref);
  });

  it(`${T}: neplatný nebo novější soubor = srozumitelná hláška, nic se neuloží`, async () => {
    const { p, archive } = setup();
    p.files.disk.set('rozbitý.bim', 'nesmysl');
    p.files.disk.set('novější.bim', '{"format":"bim-light-project","schemaVersion":999}');
    p.files.picked = 'rozbitý.bim';
    expect(await openProjectFile(p, archive)).toMatchObject({ ok: false, error: /rozbitý.bim: .*JSON/ });
    p.files.picked = 'novější.bim';
    expect(await openProjectFile(p, archive)).toMatchObject({ ok: false, error: /novější verze/ });
    expect(p.archive.versions.size).toBe(0);
  });

  it(`${T}: starší soubor – migrace nad kopií, původní soubor ani jeho text se nezmění`, async () => {
    const { p, archive, f } = setup();
    const prev = f.model.schemaVersion - 1;
    const text = JSON.stringify({ ...JSON.parse(serializeProject(f.model)), schemaVersion: prev });
    p.files.disk.set('starý.bim', text);
    p.files.picked = 'starý.bim';
    const r = await openProjectFile(p, archive);
    expect(r.ok && r.migratedFrom).toBe(prev);
    expect(p.files.disk.get('starý.bim')).toBe(text);
    const [v] = await archive.versions(f.model.project.id);
    expect(v).toMatchObject({ kind: 'original', schemaVersion: prev });
  });

  it(`${T}: soubor se uloží i při plném úložišti prohlížeče (jen varování)`, async () => {
    const { p, archive, f } = setup();
    p.archive.quota = 5;
    const r = await saveProjectFile(p, archive, f.model);
    expect(r.ok && r.warning).toMatch(/místo/);
    expect(p.files.disk.size).toBe(1);
  });
});
