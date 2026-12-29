// Revize 2026-12-24 (RD-18, RD-19): otevření projektu z prohlížeče, když poslední verze nejde přečíst nebo se
// obnovená verze nepodaří uložit. Platforma je v paměti, místo celé aplikace vznikne jen sezení.
import { createEmptyProject, createGlobalId, memoryProjectPlatform, ProjectArchive } from '@bim-light/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerChoice, openChoice } from '../../session/choice.ts';
import { setCurrentSession } from '../../session/current.ts';
import { initProject, isDirty, projectState } from '../../session/project.ts';
import { Session } from '../../session/session.ts';
import { openRecent, restoreVersion, saveFile } from './actions.ts';

type Platform = ReturnType<typeof memoryProjectPlatform>;
const held = vi.hoisted(() => ({
  platform: null as unknown,
  archive: null as unknown,
  opened: null as unknown,
  elsewhere: new Set<string>(),
}));

vi.mock('../../platform/project-locks.ts', () => ({
  claimProject: async (key: string) => !held.elsewhere.has(key),
  holdOnly: () => undefined,
  openElsewhere: async () => held.elsewhere,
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
let archive: ProjectArchive;
const empty = () => {
  const s = new Session(createEmptyProject(() => createGlobalId(), 'Dům'));
  initProject(s);
  return s;
};
const opened = () => held.opened as Session;
const walls = (s: Session) => Object.keys(s.model.elements).length;
function addWall(s: Session, y: number) {
  const path = { kind: 'line', start: { x: 0, y }, end: { x: 4000, y } };
  s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
}

beforeEach(() => {
  let t = Date.parse('2026-12-23T10:00:00Z');
  const clock = () => new Date((t += 60_000));
  platform = memoryProjectPlatform(clock);
  archive = new ProjectArchive(platform.archive, clock);
  Object.assign(held, { platform, archive, opened: null, elsewhere: new Set() });
  platform.files.saveAsName = 'Dum.bim';
});

/** Projekt uložený s jednou stěnou a znovu se dvěma; vrací jeho klíč. */
async function savedTwice(): Promise<string> {
  const s = empty();
  addWall(s, 0);
  await saveFile(s);
  addWall(s, 5000);
  await saveFile(s);
  return s.model.project.id;
}

describe('revize 2026-12-24 / RD-18: poslední verze v prohlížeči nejde přečíst', () => {
  it('RD-18: otevřená starší verze není „uloženo v souboru“ – hvězdička a dotaz při odchodu platí', async () => {
    const key = await savedTwice();
    const head = platform.archive.metas.get(key)?.head ?? '';
    for (const v of await archive.versions(key)) {
      const full = platform.archive.versions.get(v.id);
      if (full && (v.id === head || walls_(full.text) === 2))
        platform.archive.versions.set(v.id, { ...full, text: full.text.slice(0, 400) });
    }
    await openRecent(empty(), key);
    expect(walls(opened())).toBe(1);
    expect(isDirty(opened())).toBe(true);
  });

  it('RD-18: čitelná poslední verze uloženého projektu se dál otevře jako uložená', async () => {
    const key = await savedTwice();
    await openRecent(empty(), key);
    expect(walls(opened())).toBe(2);
    expect(isDirty(opened())).toBe(false);
  });
});

const walls_ = (text: string) =>
  Object.keys((JSON.parse(text) as { elements: Record<string, unknown> }).elements).length;

describe('revize 2026-12-24 / RD-19: návrat k verzi', () => {
  it('RD-19: když se obnovená verze do prohlížeče neuloží, program to řekne', async () => {
    const key = await savedTwice();
    const first = (await archive.versions(key)).at(-1);
    const error = 'V úložišti prohlížeče dochází místo';
    vi.spyOn(archive, 'save').mockResolvedValue({ ok: false, quota: true, error });
    await restoreVersion(empty(), first?.id ?? '');
    expect(walls(opened())).toBe(1);
    expect(opened().toasts.map((t) => t.text)).toContain(error);
  });
});

describe('revize 2026-12-24 / RD-26: projekt otevřený v jiné kartě', () => {
  it('RD-26: Poslední projekty i návrat k verzi otevřou samostatnou kopii bez souboru', async () => {
    const key = await savedTwice();
    const file = platform.files.disk.get('Dum.bim');
    const count = (await archive.versions(key)).length;
    held.elsewhere.add(key);
    const old = (await archive.versions(key)).at(-1)?.id ?? '';
    for (const open of [() => openRecent(empty(), key), () => restoreVersion(empty(), old)]) {
      await open();
      const s = opened();
      expect(s.model.project.id).not.toBe(key);
      expect(projectState(s)).toMatchObject({ copyOf: 'Dum', ref: undefined });
    }
    expect((await archive.versions(key)).length).toBe(count);
    expect(platform.files.disk.get('Dum.bim')).toBe(file);
  });
});

describe('revize 2026-12-24 / RD-25: Ctrl+S a soubor změněný jinde', () => {
  const FILE = 'Dum.bim';
  const answered = async (s: Session, id: string | null) => {
    await vi.waitFor(() => expect(openChoice(s)).not.toBeNull());
    const first = openChoice(s)?.options[0]?.id;
    answerChoice(s, id);
    return first;
  };
  async function changedFile() {
    const s = empty();
    await saveFile(s);
    addWall(s, 0);
    platform.files.disk.set(FILE, 'cizí obsah');
    return s;
  }

  it('RD-25: výchozí odpověď je kopie; Zrušit nechá soubor i neuložený stav', async () => {
    const s = await changedFile();
    const saving = saveFile(s);
    expect(await answered(s, null)).toBe('copy');
    await saving;
    expect(platform.files.disk.get(FILE)).toBe('cizí obsah');
    expect(isDirty(s)).toBe(true);
  });

  it('RD-25: Uložit jako kopii založí nový soubor, Přepsat přepíše původní', async () => {
    const s = await changedFile();
    platform.files.saveAsName = 'Dum – kopie.bim';
    let saving = saveFile(s);
    await answered(s, 'copy');
    await saving;
    expect(platform.files.disk.get(FILE)).toBe('cizí obsah');
    expect(walls_(platform.files.disk.get('Dum – kopie.bim') ?? '')).toBe(1);
    expect(isDirty(s)).toBe(false);
    const t = await changedFile();
    platform.files.disk.set('Dum – kopie.bim', 'cizí');
    saving = saveFile(t);
    await answered(t, 'overwrite');
    await saving;
    expect(walls_(platform.files.disk.get('Dum – kopie.bim') ?? '')).toBe(1);
  });

  it('RD-25: Uložit jako během běžícího uložení založí nový soubor, původní zůstane', async () => {
    const s = empty();
    await saveFile(s);
    addWall(s, 0);
    const first = saveFile(s);
    platform.files.saveAsName = 'Druhý.bim';
    await Promise.all([first, saveFile(s, true)]);
    expect(walls_(platform.files.disk.get(FILE) ?? '')).toBe(1);
    expect(platform.files.disk.has('Druhý.bim')).toBe(true);
    expect(projectState(s).ref?.name).toBe('Druhý.bim');
  });

  it('RD-25: dvě Ctrl+S po sobě se neptají a uloží i změnu mezi nimi', async () => {
    const s = empty();
    await saveFile(s);
    addWall(s, 0);
    const first = saveFile(s);
    addWall(s, 5000);
    await Promise.all([first, saveFile(s)]);
    expect(openChoice(s)).toBeNull();
    expect(walls_(platform.files.disk.get(FILE) ?? '')).toBe(2);
    expect(isDirty(s)).toBe(false);
  });
});

describe('revize 2026-12-29 / uložení, které selže až po odchodu z projektu', () => {
  /** Uložení, které se rozběhne v jednom projektu a doběhne, když je otevřený jiný. */
  async function leftDuringSave(break_: () => void) {
    const s = empty();
    setCurrentSession(s);
    addWall(s, 0);
    await saveFile(s);
    addWall(s, 5000);
    break_();
    const saving = saveFile(s);
    const next = empty();
    setCurrentSession(next);
    await saving;
    return next.toasts.map((t) => t.text);
  }

  it('revize 2026-12-29: chyba zápisu se ukáže v otevřeném projektu a řekne, kde práce je', async () => {
    const texts = await leftDuringSave(() => {
      platform.files.save = async () => Promise.reject(new Error('na disku není dost místa'));
    });
    expect(texts).toHaveLength(1);
    expect(texts[0]).toMatch(/^Projekt Dum se do souboru neuložil: .*není dost místa.*Poslední projekty/);
  });

  it('revize 2026-12-29: soubor změněný jinde se bez dotazu nepřepíše, jen se to oznámí', async () => {
    const name = 'Dum.bim';
    const texts = await leftDuringSave(() => platform.files.disk.set(name, '{"cizi":1}'));
    expect(platform.files.disk.get(name)).toBe('{"cizi":1}');
    expect(texts[0]).toMatch(/Dum\.bim se mezitím změnil/);
  });
});
