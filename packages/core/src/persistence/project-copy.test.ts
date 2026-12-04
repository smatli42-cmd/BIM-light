import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { openProjectFile, saveProjectFile } from './project-io.ts';

const T = 'revize 02-3';

/** Projekt uložený jako „Dům A.bim“ s rozpracovanou neuloženou prací v prohlížeči. */
async function savedA() {
  const p = memoryProjectPlatform(() => new Date(2026, 10, 21, 9, 15));
  const archive = new ProjectArchive(p.archive, p.now);
  const f = fixture();
  room(f);
  p.files.saveAsName = 'Dům A.bim';
  await saveProjectFile(p, archive, f.model);
  await archive.save({ model: f.model, kind: 'auto', dirty: true });
  return { p, archive, f, id: f.model.project.id, text: p.files.disk.get('Dům A.bim') ?? '' };
}

describe(`${T}: kopie souboru projektu má v prohlížeči vlastní řadu verzí`, () => {
  it(`${T}: otevřená kopie dostane nové id projektu, originál v prohlížeči zůstane beze změny`, async () => {
    const { p, archive, id, text } = await savedA();
    const before = await archive.versions(id);
    p.files.disk.set('Dům B.bim', text);
    p.files.picked = 'Dům B.bim';
    const r = await openProjectFile(p, archive);
    if (!r.ok) throw new Error('neotevřel se');
    expect(r.copyOf).toBe('Dům A.bim');
    expect(r.model.project.id).not.toBe(id);
    expect(await archive.versions(id)).toEqual(before);
    expect(await archive.recoverable()).toMatchObject([{ key: id, fileName: 'Dům A.bim' }]);
    const copy = await archive.loadLatest(r.model.project.id);
    expect(copy.ok && copy.model.project.id).toBe(r.model.project.id);
    expect(await p.files.recall(id)).toMatchObject({ name: 'Dům A.bim' });
  });

  it(`${T}: tentýž soubor (i jako „Dům A (1).bim“ ze stažení) zůstane týž projekt`, async () => {
    const { p, archive, id, text } = await savedA();
    p.files.picked = 'Dům A.bim';
    const same = await openProjectFile(p, archive);
    expect(same.ok && same.model.project.id).toBe(id);
    expect(same.ok && same.copyOf).toBeUndefined();
    p.files.disk.set('dům a (1).bim', text);
    p.files.picked = 'dům a (1).bim';
    const download = await openProjectFile(p, archive);
    expect(download.ok && download.model.project.id).toBe(id);
  });
});
