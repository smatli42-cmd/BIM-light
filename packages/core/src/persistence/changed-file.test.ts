// Soubor změněný někým jiným se pozná průběžně, ne až při Uložit (docs/STAV-ukladani.md 38).
import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { adoptFile, checkFile, keepUnsaved, readChangedFile } from './changed-file.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { saveProjectFile, UNSAVED_WORK } from './project-io.ts';

const T = 'STAV-ukladani 38 / soubor změněný jinde';
const FILE = 'Dům.bim';

async function saved() {
  let t = Date.parse('2026-12-28T08:00:00Z');
  const p = memoryProjectPlatform(() => new Date((t += 60_000)));
  const archive = new ProjectArchive(p.archive, p.now);
  const f = fixture();
  p.files.saveAsName = FILE;
  const r = await saveProjectFile(p, archive, f.model);
  if (!r.ok) throw new Error('neuložilo se');
  const write = (text: string, at: number) => (p.files.disk.set(FILE, text), p.files.dates.set(FILE, at));
  const own = p.files.disk.get(FILE) as string;
  return { p, archive, f, ref: r.ref, own, write, key: f.model.project.id };
}
const foreign = (text: string) => text.replace('"name"', '"cizi":1,"name"');

describe(T, () => {
  it(`${T}: obsah se čte jen při jiném datu nebo velikosti; stejný obsah s jiným datem není změna`, async () => {
    const { p, ref, own, write } = await saved();
    const first = await checkFile(p.files, ref);
    expect(first?.change).toBeNull();
    expect(p.files.contentReads).toBe(1);
    expect(await checkFile(p.files, ref, first?.seen)).toBeUndefined();
    expect(p.files.contentReads).toBe(1);
    write(own, 5000);
    expect((await checkFile(p.files, ref, first?.seen))?.change).toBeNull();
    expect(p.files.contentReads).toBe(2);
  });

  it(`${T}: jiný obsah = změna s časem souboru a otiskem`, async () => {
    const { p, ref, own, write } = await saved();
    write(foreign(own), 5000);
    const r = await checkFile(p.files, ref);
    expect(r?.change).toMatchObject({ at: new Date(5000), newer: false });
    expect(r?.change?.stamp).not.toBe(ref.stamp);
  });

  it(`${T}: soubor z novější verze programu se pozná a načíst nejde`, async () => {
    const { p, ref, own, write, key } = await saved();
    write(own.replace(/"schemaVersion":\s*\d+/, '"schemaVersion":99999'), 5000);
    expect((await checkFile(p.files, ref))?.change?.newer).toBe(true);
    expect((await readChangedFile(p.files, ref, key)).ok).toBe(false);
  });

  it(`${T}: smazaný, nedostažený, nečitelný a soubor bez otisku nehlásí nic`, async () => {
    const { p, ref, own, write } = await saved();
    write(own.slice(0, 200), 5000);
    expect(await checkFile(p.files, ref)).toBeUndefined();
    write('', 6000);
    expect(await checkFile(p.files, ref)).toBeUndefined();
    p.files.disk.delete(FILE);
    expect(await checkFile(p.files, ref)).toBeUndefined();
    write(foreign(own), 7000);
    expect(await checkFile(p.files, { ...ref, stamp: undefined })).toBeUndefined();
    const failing = Object.assign(Object.create(p.files) as typeof p.files, {
      peek: async () => ({ at: 1, size: 1, text: () => Promise.reject(new Error('stahuje se')) }),
    });
    expect(await checkFile(failing, ref)).toBeUndefined();
  });

  it(`${T}: načtení nechá projektu jeho klíč a neuloženou práci mezi verzemi, příští Uložit se neptá`, async () => {
    const { p, archive, f, ref, own, write, key } = await saved();
    room(f);
    await archive.save({ model: f.model, kind: 'auto', dirty: true, fileName: FILE });
    write(foreign(own).replaceAll(key, 'jiny-klic'), 5000);
    const r = await readChangedFile(p.files, ref, key);
    if (!r.ok) throw new Error(r.error);
    expect(r.model.project.id).toBe(key);
    expect(await keepUnsaved(archive, key)).toBeUndefined();
    await adoptFile(p, archive, r);
    expect((await archive.versions(key)).map((v) => v.label ?? v.kind)).toContain(UNSAVED_WORK);
    expect(await archive.store.getMeta(key)).toMatchObject({ dirty: false });
    const again = await p.files.recall(key);
    expect((await checkFile(p.files, again ?? ref))?.change).toBeNull();
    expect(await saveProjectFile(p, archive, r.model, { ref: again })).toMatchObject({ ok: true });
  });

  it(`${T}: soubor ze starší verze programu nechá mezi verzemi i svůj původní text před převodem`, async () => {
    const { p, archive, ref, own, write, key } = await saved();
    const version = Number(/"schemaVersion":\s*(\d+)/.exec(own)?.[1]);
    write(foreign(own).replace(/"schemaVersion":\s*\d+/, `"schemaVersion":${version - 1}`), 5000);
    const r = await readChangedFile(p.files, ref, key);
    if (!r.ok) throw new Error(r.error);
    expect(await adoptFile(p, archive, r)).toBe(true);
    const [first] = await archive.versions(key);
    expect(first).toMatchObject({ kind: 'original', schemaVersion: version - 1 });
  });

  it(`${T}: nejde-li nová verze zapsat do prohlížeče, zůstane starý otisk a Uložit se zase zeptá`, async () => {
    const { p, archive, ref, own, write, key } = await saved();
    write(foreign(own), 5000);
    const r = await readChangedFile(p.files, ref, key);
    if (!r.ok) throw new Error(r.error);
    p.archive.failNextWrite = new Error('plno');
    expect(await adoptFile(p, archive, r)).toBe(false);
    expect((await p.files.recall(key))?.stamp).toBe(ref.stamp);
  });

  it(`${T}: když v prohlížeči není žádná verze práce, odložení se nepovede`, async () => {
    const { p, archive, key } = await saved();
    p.archive.versions.clear();
    expect(await keepUnsaved(archive, key)).toContain('není žádná čitelná verze');
  });
});
