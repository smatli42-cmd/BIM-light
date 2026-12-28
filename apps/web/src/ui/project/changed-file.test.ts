// Hlídání souboru otevřeného projektu a načtení nové verze (docs/STAV-ukladani.md 38). Platforma je v paměti.
import {
  buildSample,
  findSample,
  memoryProjectPlatform,
  ProjectArchive,
  saveProjectFile,
  sequentialIds,
  type Sample,
} from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { liveAppState } from '../../ai/live/live-state.ts';
import { closeChange, foreignChange, shownChange } from '../../session/changed-file.ts';
import { setEditLock } from '../../session/edit-lock.ts';
import { keepView, viewKept } from '../../session/keep-view.ts';
import { flushAutosave, initProject, isDirty, projectState } from '../../session/project.ts';
import { Session } from '../../session/session.ts';
import { isStacked, stackWindows, unstackWindows } from '../../session/windows.ts';
import { CHECK_MS, checkChanged, loadChanged, watchChanged, type ChangedFileDeps } from './changed-file.ts';

vi.mock('../../app/boot.ts', () => ({ openSession: () => undefined, isCurrentSession: () => true }));

const T = 'STAV-ukladani 38 / soubor změněný jinde';
const FILE = 'Dům.bim';

async function setup() {
  let t = Date.parse('2026-12-28T08:00:00Z');
  const platform = memoryProjectPlatform(() => new Date((t += 60_000)));
  const archive = new ProjectArchive(platform.archive, platform.now);
  platform.files.saveAsName = FILE;
  const s = new Session();
  const r = await saveProjectFile(platform, archive, s.model);
  if (!r.ok) throw new Error('neuložilo se');
  initProject(s, { ref: r.ref });
  const opened: Session[] = [];
  const d: ChangedFileDeps = {
    isCurrent: () => true,
    platform,
    archive,
    open: (model, init) => {
      const n = new Session(model);
      initProject(n, init);
      opened.push(n);
      return n;
    },
  };
  let at = 1000;
  const foreign = (name: string) => {
    const p = JSON.parse(platform.files.disk.get(FILE) as string) as { project: { name: string } };
    p.project.name = name;
    platform.files.disk.set(FILE, JSON.stringify(p));
    platform.files.dates.set(FILE, (at += 1000));
  };
  const change = () => s.run('storey.create', { name: 'Přidané', elevation: 30_000, height: 3000 });
  return { s, d, platform, archive, opened, foreign, change };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe(T, () => {
  it(`${T}: cizí změna se ukáže, po zavření lišty zase až další změna`, async () => {
    const { s, d, foreign } = await setup();
    await checkChanged(s, d);
    expect(shownChange(s)).toBeNull();
    foreign('A');
    await checkChanged(s, d);
    expect(shownChange(s)).not.toBeNull();
    closeChange(s);
    await checkChanged(s, d);
    expect(shownChange(s)).toBeNull();
    expect(foreignChange(s)).not.toBeNull();
    foreign('B');
    await checkChanged(s, d);
    expect(shownChange(s)).not.toBeNull();
  });

  it(`${T}: AI se z app_state dozví, že program má starou verzi, i po zavření lišty`, async () => {
    const { s, d, foreign } = await setup();
    await checkChanged(s, d);
    expect(liveAppState(s, null).project.fileChanged).toBeNull();
    foreign('A');
    await checkChanged(s, d);
    expect(liveAppState(s, null).project.fileChanged).toMatch(
      /Dům\.bim změnil .*stará verze.*klikne na Načíst/,
    );
    closeChange(s);
    expect(liveAppState(s, null).project.fileChanged).toMatch(/stará verze.*Soubor › Otevřít/);
  });

  it(`${T}: vlastní uložení během kontroly se nehlásí`, async () => {
    const { s, d, platform, foreign } = await setup();
    foreign('A');
    const peek = platform.files.peek.bind(platform.files);
    platform.files.peek = async (ref) => {
      const p = await peek(ref);
      projectState(s).ref = { ...ref, stamp: 'vlastní uložení' };
      return p;
    };
    await checkChanged(s, d);
    platform.files.peek = peek;
    expect(shownChange(s)).toBeNull();
  });

  it(`${T}: cvičný projekt lekce nic nehlásí`, async () => {
    const { s, d, foreign } = await setup();
    foreign('A');
    await checkChanged(s, d);
    s.editor.load(new Session().model);
    expect(shownChange(s)).toBeNull();
  });

  it(`${T}: Načíst bez neuložené práce otevře novou verzi se stejným souborem`, async () => {
    const { s, d, opened, foreign } = await setup();
    foreign('Od kolegy');
    await loadChanged(s, d);
    const n = opened[0] as Session;
    expect(n.model.project.name).toBe('Od kolegy');
    expect(isDirty(n)).toBe(false);
    expect(viewKept(n)).toBe(true);
    await checkChanged(n, d);
    expect(shownChange(n)).toBeNull();
  });

  it(`${T}: neuložená práce zůstane mezi verzemi a program řekne kde`, async () => {
    const { s, d, archive, opened, foreign, change } = await setup();
    expect(change().ok).toBe(true);
    foreign('Od kolegy');
    await loadChanged(s, d);
    expect(opened[0]?.toasts.at(-1)?.text).toContain('Tvoje práce zůstala v Soubor › Zálohy');
    const kept = (await archive.versions(projectState(s).key)).find((v) =>
      v.label?.includes('neuložená práce'),
    );
    const back = await archive.load(kept?.id ?? '');
    expect(back.ok && Object.values(back.model.storeys).map((x) => x.name)).toContain('Přidané');
  });

  it(`${T}: když práci nejde odložit, nic se nenačte`, async () => {
    const { s, d, platform, opened, foreign, change } = await setup();
    change();
    foreign('Od kolegy');
    platform.archive.failNextWrite = new Error('plno');
    await loadChanged(s, d);
    expect(opened).toHaveLength(0);
    expect(s.toasts.some((t) => t.text.includes('Nic se nenačetlo'))).toBe(true);
    expect(isDirty(s)).toBe(true);
  });

  it(`${T}: úprava přidaná během načítání se nezahodí a otisk souboru zůstane starý`, async () => {
    const { s, d, platform, opened, foreign, change } = await setup();
    const { key, ref } = projectState(s);
    foreign('Od kolegy');
    expect(change().ok).toBe(true);
    // Další úprava přijde, až když se práce odkládá mezi verze.
    const put = platform.archive.putVersion.bind(platform.archive);
    platform.archive.putVersion = async (v) => {
      if (v.kind === 'manual') s.run('storey.create', { name: 'Pozdní', elevation: 40_000, height: 3000 });
      return put(v);
    };
    await loadChanged(s, d);
    expect(opened).toHaveLength(0);
    expect((await platform.files.recall(key))?.stamp).toBe(ref?.stamp);
  });

  it(`${T}: dvojklik načte jednou a mezitím otevřený jiný projekt se nepřepne zpět`, async () => {
    const { s, d, opened, foreign } = await setup();
    foreign('Od kolegy');
    await Promise.all([loadChanged(s, d), loadChanged(s, d)]);
    expect(opened).toHaveLength(1);
    await loadChanged(s, { ...d, isCurrent: () => false });
    expect(opened).toHaveLength(1);
  });

  it(`${T}: během dávky AI Načíst počká`, async () => {
    const { s, d, opened, foreign } = await setup();
    foreign('Od kolegy');
    setEditLock(s, 'AI upravuje projekt');
    await loadChanged(s, d);
    expect(opened).toHaveLength(0);
    setEditLock(s, null);
    await loadChanged(s, d);
    expect(opened).toHaveLength(1);
  });

  it(`${T}: kontroluje se hned, po 30 s a při návratu do okna, skrytá stránka ne`, async () => {
    vi.useFakeTimers();
    const s = new Session();
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const win = new EventTarget();
    vi.stubGlobal('document', page);
    vi.stubGlobal('window', win);
    const check = vi.fn(async () => undefined);
    const off = watchChanged(s, check);
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(CHECK_MS);
    expect(check).toHaveBeenCalledTimes(2);
    win.dispatchEvent(new Event('focus'));
    expect(check).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(0);
    page.visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(CHECK_MS * 3);
    expect(check).toHaveBeenCalledTimes(3);
    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    expect(check).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(0);
    off();
    await vi.advanceTimersByTimeAsync(CHECK_MS * 2);
    win.dispatchEvent(new Event('focus'));
    expect(check).toHaveBeenCalledTimes(4);
  });

  it(`${T}: nové sezení převezme pohled a přiblížení; zmizelý pohled nahradí první půdorys`, async () => {
    const { s } = await setup();
    s.viewport.zoomToBox(0, 0, 1234, 1234);
    const same = new Session(s.model);
    keepView(s, same);
    expect(same.viewId).toBe(s.viewId);
    expect(same.viewport).toEqual(s.viewport);
    expect(same.viewport).not.toBe(s.viewport);
    const other = new Session();
    keepView(s, other);
    expect(other.model.views[other.viewId]).toBeDefined();
  });

  it(`${T}: dvě okna podhledu pod sebou zůstanou a jdou vrátit na jedno`, () => {
    const s = new Session(buildSample(findSample('podhledy-ostruvek') as Sample, sequentialIds()));
    s.viewId = Object.values(s.model.views).find((v) =>
      Object.values(s.model.ceilings).some((c) => c.storeyId === v.storeyId),
    )?.id as string;
    stackWindows(s);
    expect(isStacked(s)).toBe(true);
    const n = new Session(s.model);
    keepView(s, n);
    expect(isStacked(n)).toBe(true);
    unstackWindows(n);
    expect(n.windows).toHaveLength(1);
    expect(s.windows).toHaveLength(2);
  });

  it(`${T}: průběžné uložení práce soubor ani jeho otisk nemění`, async () => {
    const { s, d, archive, platform, foreign, change } = await setup();
    foreign('A');
    await checkChanged(s, d);
    change();
    await flushAutosave(s, archive);
    expect(shownChange(s)).not.toBeNull();
    expect(platform.files.disk.get(FILE)).toContain('"A"');
  });
});
