// Soubor z jiného vydání programu (docs/postup-ci-prepinace.md 8): záloha před převodem a novější soubor ve starší verzi.
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../model/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { serializeProject } from './project-file.ts';
import { openProjectFile, saveProjectFile } from './project-io.ts';

const T = 'postup-ci-prepinace 8 / záloha před převodem';
const FILE = 'Dům.bim';
const OLD = SCHEMA_VERSION - 1;
const COPY = `Dům – před převodem (formát ${OLD}).bim`;

const as = (text: string, schema: number) =>
  text.replace(`"schemaVersion":${SCHEMA_VERSION}`, `"schemaVersion":${schema}`);

/** Projekt na disku ve formátu `schema`, otevřený v programu. */
async function opened(schema: number) {
  let t = Date.parse('2027-01-20T08:00:00Z');
  const p = memoryProjectPlatform(() => new Date((t += 60_000)));
  const archive = new ProjectArchive(p.archive, p.now);
  const f = fixture();
  const text = as(serializeProject(f.model), schema);
  p.files.disk.set(FILE, text);
  p.files.picked = p.files.saveAsName = FILE;
  const r = await openProjectFile(p, archive);
  room(f);
  return { p, archive, f, text, r, ref: { name: FILE, writable: true, ...(r.ok && r.ref) } };
}

describe(T, () => {
  it(`${T}: první Uložit přes starší soubor zálohuje jeho původní text, další už ne`, async () => {
    const { p, archive, f, text, ref } = await opened(OLD);
    const first = await saveProjectFile(p, archive, f.model, { ref });
    expect(first).toMatchObject({ ok: true, backups: { converted: { name: COPY, inFolder: false } } });
    expect([...p.files.backups]).toEqual([[COPY, text]]);
    expect(p.files.disk.get(FILE)).toBe(serializeProject(f.model));
    p.files.backups.clear();
    const again = await saveProjectFile(p, archive, f.model, { ref: first.ok ? first.ref : ref });
    expect(again.ok && again.backups.converted).toBeUndefined();
    expect(p.files.backups.size).toBe(0);
  });

  it(`${T}: Uložit jako přes starší soubor ho zálohuje také`, async () => {
    const { p, archive, f, text } = await opened(OLD);
    const r = await saveProjectFile(p, archive, f.model, { as: true });
    expect(r).toMatchObject({ ok: true, backups: { converted: { name: COPY, inFolder: false } } });
    expect(p.files.backups.get(COPY)).toBe(text);
  });

  it(`${T}: starší soubor uložený Poznámkovým blokem (značka na začátku) se zálohuje také`, async () => {
    const { p, archive, f, text } = await opened(OLD);
    p.files.disk.set(FILE, `\ufeff${text}`);
    const r = await saveProjectFile(p, archive, f.model, { as: true });
    expect(r).toMatchObject({ ok: true, backups: { converted: { name: COPY } } });
    p.files.disk.set(
      FILE,
      `\ufeff${as(text.replace(`"schemaVersion":${OLD}`, `"schemaVersion":${SCHEMA_VERSION}`), SCHEMA_VERSION + 1)}`,
    );
    expect((await saveProjectFile(p, archive, f.model, { as: true })).ok).toBe(false);
  });

  it(`${T}: když záloha nejde zapsat, soubor se nepřepíše`, async () => {
    const { p, archive, f, text, ref } = await opened(OLD);
    p.files.failBackup = true;
    for (const how of [{ ref }, { as: true }]) {
      const r = await saveProjectFile(p, archive, f.model, how);
      expect(!r.ok && !r.cancelled && r.error).toMatch(/nepodařilo zálohovat/);
      expect(p.files.disk.get(FILE)).toBe(text);
    }
  });

  it(`${T}: původní text je vždy i mezi verzemi v prohlížeči; bez něj se soubor nepřepíše`, async () => {
    const { p, archive, f, text, ref } = await opened(OLD);
    const originals = () => [...p.archive.versions.values()].filter((v) => v.kind === 'original');
    await saveProjectFile(p, archive, f.model, { ref });
    expect(originals().map((v) => v.text)).toEqual([text]);
    // Soubor, který neprošel Otevřít (jiný projekt vybraný v Uložit jako): uloží se teď.
    const other = text.replace('{', '{ ');
    p.files.disk.set(FILE, other);
    p.archive.failNextWrite = new Error('dochází místo');
    expect((await saveProjectFile(p, archive, f.model, { as: true })).ok).toBe(false);
    expect(p.files.disk.get(FILE)).toBe(other);
    expect((await saveProjectFile(p, archive, f.model, { as: true })).ok).toBe(true);
    expect(originals().map((v) => v.text)).toEqual([text, other]);
  });

  it(`${T}: soubor dnešního formátu se ukládá bez zálohy`, async () => {
    const { p, archive, f, ref } = await opened(SCHEMA_VERSION);
    expect((await saveProjectFile(p, archive, f.model, { ref })).ok).toBe(true);
    expect(p.files.backups.size).toBe(0);
  });
});

const N = 'postup-ci-prepinace 8 / návrat k minulému vydání';

describe(N, () => {
  it(`${N}: novější soubor se neotevře ani nepřepíše, ani s potvrzením`, async () => {
    const { p, archive, f, text, r, ref } = await opened(SCHEMA_VERSION + 3);
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/novější verze programu.*otevřete/i) });
    expect(p.archive.versions.size).toBe(0);
    for (const force of [false, true])
      expect(await saveProjectFile(p, archive, f.model, { ref, overwrite: force })).toMatchObject({
        ok: false,
        changed: FILE,
        newer: true,
      });
    expect(await saveProjectFile(p, archive, f.model, { as: true })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/novější verze programu.*nepřepsal/),
    });
    expect(p.files.disk.get(FILE)).toBe(text);
    expect(p.files.backups.size).toBe(0);
  });

  /** V prohlížeči je starší verze projektu a po ní verze z novějšího programu. */
  async function newerHead() {
    const x = await opened(SCHEMA_VERSION);
    const key = x.f.model.project.id;
    const text = as(serializeProject(x.f.model), SCHEMA_VERSION + 3);
    const r = await x.archive.save({
      model: x.f.model,
      kind: 'auto',
      dirty: true,
      text,
      schemaVersion: SCHEMA_VERSION + 3,
    });
    return { ...x, key, newerId: r.ok ? r.versionId : '' };
  }

  it(`${N}: v prohlížeči se otevře poslední čitelná verze s upozorněním a novější zůstane natrvalo`, async () => {
    const { archive, f, key, newerId } = await newerHead();
    expect(await archive.loadLatest(key)).toMatchObject({ ok: true, fallback: true, newer: true });
    for (let i = 0; i < 25; i++) await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect((await archive.versions(key)).map((v) => v.id)).toContain(newerId);
    const now = await archive.loadLatest(key);
    expect(now.ok && now.newer).toBeUndefined();
  });

  it(`${N}: neuložená práce z novějšího programu se při otevření souboru odloží natrvalo`, async () => {
    const { p, archive, newerId } = await newerHead();
    const r = await openProjectFile(p, archive, { unsaved: async () => 'file' });
    expect(r).toMatchObject({ ok: true, keptWork: true });
    expect(p.archive.versions.get(newerId)?.kind).toBe('manual');
  });

  it(`${N}: jen novější verze v prohlížeči = srozumitelná chyba`, async () => {
    const { p, archive, key, newerId } = await newerHead();
    for (const id of [...p.archive.versions.keys()]) if (id !== newerId) p.archive.versions.delete(id);
    expect(await archive.loadLatest(key)).toMatchObject({ ok: false, error: /novější verze programu/ });
  });
});
