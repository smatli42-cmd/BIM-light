// Ochrana práce při otevření a uložení souboru (revize 2026-12-24, body 1–3): soubor změněný jinde, projekt
// otevřený v jiné kartě a neuložená práce v prohlížeči po pádu.
import { describe, expect, it } from 'vitest';
import { fixture, room } from '../testing/fixture.ts';
import { memoryProjectPlatform } from './memory-archive.ts';
import { ProjectArchive } from './project-archive.ts';
import { serializeProject } from './project-file.ts';
import { openProjectFile, saveProjectFile, UNSAVED_WORK } from './project-io.ts';

const FILE = 'Dům.bim';

/** Projekt uložený do souboru Dům.bim; pak se v programu změní. */
async function saved() {
  let t = Date.parse('2026-12-24T08:00:00Z');
  const p = memoryProjectPlatform(() => new Date((t += 60_000)));
  const archive = new ProjectArchive(p.archive, p.now);
  const f = fixture();
  p.files.saveAsName = FILE;
  p.files.picked = FILE;
  const r = await saveProjectFile(p, archive, f.model);
  if (!r.ok) throw new Error('neuložilo se');
  const old = f.model;
  room(f);
  return { p, archive, f, ref: r.ref, old, key: f.model.project.id };
}

describe('revize 2026-12-24 / RD-25: soubor změněný jinde', () => {
  const foreign = (text: string) => text.replace('"name"', '"cizi":1,"name"');

  it('RD-25: Uložit cizí změnu bez dotazu nepřepíše; přepíše ji až s potvrzením', async () => {
    const { p, archive, f, ref } = await saved();
    const other = foreign(p.files.disk.get(FILE) ?? '');
    p.files.disk.set(FILE, other);
    expect(await saveProjectFile(p, archive, f.model, { ref })).toMatchObject({ ok: false, changed: FILE });
    expect(p.files.disk.get(FILE)).toBe(other);
    expect(await saveProjectFile(p, archive, f.model, { ref, overwrite: true })).toMatchObject({ ok: true });
    expect(p.files.disk.get(FILE)).toBe(serializeProject(f.model));
  });

  it('RD-25: vlastní soubor se ukládá opakovaně bez dotazu, i po otevření z Posledních projektů', async () => {
    const { p, archive, f, ref, key } = await saved();
    const r = await saveProjectFile(p, archive, f.model, { ref });
    expect(r.ok).toBe(true);
    const again = await saveProjectFile(p, archive, f.model, { ref: await p.files.recall(key) });
    expect(again.ok).toBe(true);
  });

  it('RD-25: otevřený soubor změněný jinde se pozná; bez otisku (starý odkaz) se program také zeptá', async () => {
    const { p, archive, f, key } = await saved();
    const o = await openProjectFile(p, archive);
    if (!o.ok) throw new Error('neotevřel se');
    p.files.disk.set(FILE, foreign(p.files.disk.get(FILE) ?? ''));
    expect(await saveProjectFile(p, archive, f.model, { ref: o.ref })).toMatchObject({ changed: FILE });
    const bare = { name: FILE, writable: true };
    await p.files.remember(key, bare);
    expect(await saveProjectFile(p, archive, f.model, { ref: bare })).toMatchObject({ changed: FILE });
  });

  it('RD-25: smazaný soubor se uloží znovu, není co přepsat', async () => {
    const { p, archive, f, ref } = await saved();
    p.files.disk.delete(FILE);
    expect((await saveProjectFile(p, archive, f.model, { ref })).ok).toBe(true);
  });
});

describe('revize 2026-12-24 / RD-26: projekt otevřený v jiné kartě', () => {
  it('RD-26: soubor se otevře jako kopie s novým id a verze první karty zůstanou netknuté', async () => {
    const { p, archive, f, key } = await saved();
    await archive.save({ model: f.model, kind: 'auto', dirty: true, fileName: FILE });
    const before = await p.archive.getMeta(key);
    const versions = (await archive.versions(key)).length;
    const r = await openProjectFile(p, archive, { elsewhere: async (id) => id === key });
    if (!r.ok) throw new Error('neotevřel se');
    expect(r.elsewhere).toBe(true);
    expect(r.model.project.id).not.toBe(key);
    expect(await p.archive.getMeta(key)).toEqual(before);
    expect((await archive.versions(key)).length).toBe(versions);
    // Kopie nemá soubor: Uložit musí nabídnout nový.
    expect(await p.files.recall(r.model.project.id)).toBeUndefined();
    expect((await p.archive.getMeta(r.model.project.id))?.fileName).toBeUndefined();
  });
});

describe('revize 2026-12-24 / RD-27: neuložená práce v prohlížeči', () => {
  async function crashed() {
    const x = await saved();
    await x.archive.save({ model: x.f.model, kind: 'auto', dirty: true, fileName: FILE });
    return x;
  }

  it('RD-27: Otevřít se zeptá; zrušení i volba práce nechají nabídku obnovy být', async () => {
    const { p, archive, f, key } = await crashed();
    const asked: string[] = [];
    const answer = (a: 'work' | 'cancel') =>
      openProjectFile(p, archive, { unsaved: async (m) => (asked.push(m.key), a) });
    expect(await answer('cancel')).toEqual({ ok: false, cancelled: true });
    expect(await answer('work')).toEqual({ ok: false, cancelled: true, work: key });
    expect(asked).toEqual([key, key]);
    expect((await archive.recoverable()).map((m) => m.key)).toEqual([key]);
    const back = await archive.loadLatest(key);
    expect(back.ok && back.model).toEqual(f.model);
  });

  it('RD-27: po volbě souboru zůstane práce ve verzích, i když se pak dlouho kreslí', async () => {
    const { p, archive, f, old, key } = await crashed();
    const r = await openProjectFile(p, archive, { unsaved: async () => 'file' });
    expect(r.ok && r.model).toEqual(old);
    expect(r.ok && r.keptWork).toBe(true);
    for (let i = 0; i < 25; i++) await archive.save({ model: old, kind: 'auto', dirty: true });
    const kept = (await archive.versions(key)).find((v) => v.label === UNSAVED_WORK);
    const work = await archive.load(kept?.id ?? '');
    expect(work.ok && work.model).toEqual(f.model);
  });

  it('RD-27 + RD-25: soubor změněný po pádu se po volbě práce bez dotazu nepřepíše', async () => {
    const { p, archive, f, key } = await crashed();
    p.files.disk.set(FILE, (p.files.disk.get(FILE) ?? '').replace('"name"', '"cizi":1,"name"'));
    await openProjectFile(p, archive, { unsaved: async () => 'work' });
    const ref = await p.files.recall(key);
    expect(await saveProjectFile(p, archive, f.model, { ref })).toMatchObject({ changed: FILE });
  });

  it('RD-27: po odložené nabídce obnovy („Teď ne“) je práce dál neuložená a Otevřít se na ni zeptá', async () => {
    const { p, archive, f, key } = await crashed();
    await archive.postpone(key);
    expect(await archive.recoverable()).toEqual([]);
    const asked: string[] = [];
    await openProjectFile(p, archive, { unsaved: async (m) => (asked.push(m.key), 'cancel') });
    expect(asked).toEqual([key]);
    // Další práce na projektu se po pádu zase nabídne.
    await archive.save({ model: f.model, kind: 'auto', dirty: true });
    expect((await archive.recoverable()).map((m) => m.key)).toEqual([key]);
  });

  it('RD-27: když práci nejde odložit, soubor se neotevře a práce zůstane poslední', async () => {
    const { p, archive, f, key } = await crashed();
    p.archive.failNextWrite = new Error('plný disk');
    const r = await openProjectFile(p, archive, { unsaved: async () => 'file' });
    expect(r).toMatchObject({ ok: false, cancelled: false });
    expect(!r.ok && !r.cancelled && r.error).toContain('plný disk');
    const back = await archive.loadLatest(key);
    expect(back.ok && back.model).toEqual(f.model);
    expect(await archive.recoverable()).toHaveLength(1);
  });

  it('RD-27: bez neuložené práce se Otevřít neptá', async () => {
    const { p, archive } = await saved();
    const r = await openProjectFile(p, archive, {
      unsaved: () => Promise.reject(new Error('neměl se ptát')),
    });
    expect(r.ok).toBe(true);
  });
});
