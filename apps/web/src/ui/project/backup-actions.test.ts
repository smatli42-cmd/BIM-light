// Obnovení zálohy ze složky a oznámení nepovedené zálohy (docs/STAV-ukladani.md 29, 32). Platforma je v paměti.
import {
  createEmptyProject,
  createGlobalId,
  MemoryBackups,
  memoryProjectPlatform,
  ProjectArchive,
} from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initProject, isDirty, projectState } from '../../session/project.ts';
import { Session } from '../../session/session.ts';
import { saveFile } from './actions.ts';
import { diskBackups, restoreBackup } from './backup-actions.ts';

type Platform = ReturnType<typeof memoryProjectPlatform>;
const held = vi.hoisted(() => ({
  platform: null as unknown,
  archive: null as unknown,
  opened: null as unknown,
}));

vi.mock('../../platform/project-locks.ts', () => ({
  claimProject: async (key: string) => key !== '',
  holdOnly: () => undefined,
  openElsewhere: async () => new Set<string>(),
}));

vi.mock('../../platform/project-platform.ts', () => {
  const via = (part: 'platform' | 'archive') =>
    new Proxy({}, { get: (_t, key) => bound(held[part] as Record<PropertyKey, unknown>, key) });
  const bound = (o: Record<PropertyKey, unknown>, key: PropertyKey) => {
    const v = o[key];
    return typeof v === 'function' ? (v.bind(o) as unknown) : v;
  };
  return { browserProjectPlatform: via('platform'), browserArchive: via('archive') };
});
vi.mock('../../app/boot.ts', () => ({
  openSession: (model: Session['model'], init: Parameters<typeof initProject>[1]) => {
    const s = new Session(model);
    initProject(s, init);
    held.opened = s;
    return s;
  },
}));

let platform: Platform;
let backups: MemoryBackups;
const FILE = 'Dům.bim';

beforeEach(() => {
  let t = Date.parse('2026-12-28T10:00:00Z');
  const clock = () => new Date((t += 60_000));
  backups = new MemoryBackups();
  platform = memoryProjectPlatform(clock, backups);
  Object.assign(held, { platform, archive: new ProjectArchive(platform.archive, clock), opened: null });
  platform.files.saveAsName = FILE;
});

const opened = () => held.opened as Session;
const walls = (s: Session) => Object.keys(s.model.elements).length;
const inFile = () =>
  Object.keys((JSON.parse(platform.files.disk.get(FILE) ?? '') as { elements: object }).elements).length;
let y = 0;
function addWall(s: Session) {
  y += 5000;
  const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
  s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
}

/** Projekt uložený s 1, 2 a 3 stěnami. */
async function savedThrice() {
  const s = new Session(createEmptyProject(() => createGlobalId(), 'Dům'));
  initProject(s);
  for (let i = 0; i < 3; i++) {
    addWall(s);
    await saveFile(s);
  }
  return s;
}

describe('STAV-ukladani 32 / obnovení zálohy', () => {
  const T = 'STAV-ukladani 32';

  it(`${T}: záloha se otevře jako týž projekt, Uložit jde do původního souboru a obnovení jde vrátit`, async () => {
    const s = await savedThrice();
    const key = s.model.project.id;
    const { list } = await diskBackups(key);
    expect(list.map((b) => b.file)).toEqual(['Dům.0002.bim', 'Dům.0001.bim']);
    await restoreBackup(s, list[1]!, 'dřív');
    const n = opened();
    expect(walls(n)).toBe(1);
    expect(n.model.project.id).toBe(key);
    expect(projectState(n)).toMatchObject({ key, fileName: FILE, copyOf: undefined });
    expect(isDirty(n)).toBe(true);
    expect(inFile()).toBe(3);

    await saveFile(n);
    expect(inFile()).toBe(1);
    expect([...platform.files.disk.keys()]).toEqual([FILE]);
    const after = (await diskBackups(key)).list;
    expect(after[0]?.file).toBe('Dům.0003.bim');
    await restoreBackup(n, after[0]!, 'teď');
    await saveFile(opened());
    expect(inFile()).toBe(3);
  });

  it(`${T}: neuložená práce před obnovením zůstane mezi verzemi v prohlížeči`, async () => {
    const s = await savedThrice();
    addWall(s);
    const { list } = await diskBackups(s.model.project.id);
    await restoreBackup(s, list[0]!, 'dřív');
    const versions = await (held.archive as ProjectArchive).versions(s.model.project.id);
    const texts = await Promise.all(versions.map((v) => platform.archive.getVersion(v.id)));
    const count = (t?: string) => Object.keys((JSON.parse(t ?? '') as { elements: object }).elements).length;
    expect(texts.map((v) => count(v?.text))).toContain(4);
  });

  it(`${T}: ani dlouhé kreslení po obnovení nevytlačí práci, která před ním nebyla v souboru`, async () => {
    const s = await savedThrice();
    addWall(s);
    const key = s.model.project.id;
    const archive = held.archive as ProjectArchive;
    const { list } = await diskBackups(key);
    await restoreBackup(s, list[0]!, 'dřív');
    const count = (t?: string) => Object.keys((JSON.parse(t ?? '') as { elements: object }).elements).length;
    const four = async () => {
      const all = await archive.versions(key);
      const texts = await Promise.all(all.map((v) => platform.archive.getVersion(v.id)));
      return texts.filter((v) => count(v?.text) === 4).map((v) => v?.label);
    };
    const n = opened();
    expect(n.model).toBe(projectState(n).restored);
    for (let i = 0; i < 25; i++) await archive.save({ model: n.model, kind: 'auto', dirty: true });
    expect(await four()).toEqual(['neuložená práce před otevřením souboru']);
    // Jen obnovená, nezměněná verze natrvalo nezůstává: další Obnovit nic nepřidá.
    const kept = async () => (await archive.versions(key)).filter((v) => v.kind === 'manual').length;
    const before = await kept();
    await restoreBackup(n, list[1]!, 'dřív');
    expect(await kept()).toBe(before);
  });

  it(`${T}: zálohu, kterou mezitím někdo přepsal, otevře, ale řekne to`, async () => {
    const s = await savedThrice();
    const { list } = await diskBackups(s.model.project.id);
    const files = backups.root?.dirs.get('Dům – zálohy')?.files;
    files?.set(list[1]!.file, files.get(list[0]!.file) ?? '');
    const said = () => opened().toasts.some((t) => t.text.includes('od té doby někdo změnil'));
    await restoreBackup(s, list[0]!, 'dřív');
    expect(said()).toBe(false);
    await restoreBackup(opened(), list[1]!, 'dřív');
    expect(said()).toBe(true);
  });

  it(`${T}: smazaná nebo poškozená záloha otevřený projekt nezmění`, async () => {
    const s = await savedThrice();
    const { list } = await diskBackups(s.model.project.id);
    const dir = backups.root?.dirs.get('Dům – zálohy');
    dir?.files.set(list[0]!.file, 'nesmysl');
    dir?.files.delete(list[1]!.file);
    for (const b of list) await restoreBackup(s, b, 'dřív');
    expect(held.opened).toBeNull();
    expect(s.toasts.filter((t) => t.kind === 'bad')).toHaveLength(2);
  });
});

describe('STAV-ukladani 29 / nepovedená záloha se oznámí jednou', () => {
  it('STAV-ukladani 29: druhé uložení mlčí; po povedené záloze se další chyba zase oznámí', async () => {
    const s = await savedThrice();
    s.toasts = [];
    const notes = () => s.toasts.filter((t) => t.text.includes('záloha se do složky nezapsala')).length;
    const save = async (problem?: string) => {
      s.toasts = [];
      backups.problem = problem;
      addWall(s);
      await saveFile(s);
      expect(isDirty(s)).toBe(false);
      return notes();
    };
    expect(await save('disk není')).toBe(1);
    expect(await save('disk není')).toBe(0);
    expect(await save()).toBe(0);
    expect(await save('disk není')).toBe(1);
    expect(inFile()).toBe(7);
  });
});
