// Načtení souboru po project_save mostu ve stránce (oprava 2026-12-09): týž projekt se načte jako Soubor ›
// Otevřít, neuložené změny = dotaz, odmítnutí nic nemění, jiný projekt a dávka AI = nenačítá se.
import {
  buildSample,
  findSample,
  LIVE_RELOAD_LATE,
  LIVE_RELOAD_OTHER_FILE,
  LIVE_RELOAD_REFUSED,
  loadProjectText,
  sequentialIds,
  serializeProject,
  type Model,
  type ProjectArchive,
  type Sample,
} from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { setEditLock } from '../../session/edit-lock.ts';
import { projectState, type ProjectInit } from '../../session/project.ts';
import { Session } from '../../session/session.ts';
import { liveReload, type ReloadDeps } from './live-reload.ts';

const P = 'navrh-most-nazivo / soubor vs. program';
const app = () => new Session(buildSample(findSample('most-nazivo') as Sample, sequentialIds()));

/** Náhrady: dotaz s pevnou odpovědí, otevření sezení si zapíše model, úložiště jen počítá verze. */
function deps(answer: boolean) {
  const opened: { model: Model; init: ProjectInit }[] = [];
  const asked: string[] = [];
  const saved: string[] = [];
  const archive = {
    save: (v: { kind: string }) => (saved.push(v.kind), Promise.resolve({ ok: true })),
  } as unknown as ProjectArchive;
  const d: ReloadDeps = {
    confirm: (t) => (asked.push(t), answer),
    open: (model, init) => {
      opened.push({ model, init });
      return new Session(model);
    },
    load: loadProjectText,
    archive,
  };
  return { d, opened, asked, saved };
}

/** Soubor, jak ho uložil most: týž projekt s jiným názvem (změna z AI). */
function fileOf(s: Session) {
  const model = { ...s.model, project: { ...s.model.project, name: 'Hala od AI' } };
  return { fileName: 'hala.bim', text: serializeProject(model), projectId: s.model.project.id };
}

describe(P, () => {
  it(`${P}: týž projekt bez neuložených změn se načte bez dotazu (verze „otevřeno“ v prohlížeči)`, async () => {
    const s = app();
    const t = deps(true);
    const r = await liveReload(s, fileOf(s), t.d);
    expect(r).toMatchObject({
      ok: true,
      data: { reloaded: true, fileName: 'hala.bim', discardedUnsaved: false },
    });
    expect(t.asked).toEqual([]);
    expect(t.opened[0]?.model.project.name).toBe('Hala od AI');
    expect(t.opened[0]?.init.fileName).toBe('hala.bim');
    expect(t.saved).toContain('opened');
    // Most posílá jen jméno souboru: odkaz (Ctrl+S přepíše) se nepřenáší – nic cizího se nepřepíše.
    expect(t.opened[0]?.init.ref).toBeUndefined();
  });

  it(`${P}: výjimka při načtení = chyba pro AI (ne zamítnutý slib); změna během čekání = nenačte se`, async () => {
    const s = app();
    const t = deps(true);
    t.d.open = () => {
      throw new Error('pád');
    };
    expect((await liveReload(s, fileOf(s), t.d)).error).toMatchObject({ code: 'exception', message: 'pád' });
    const u = deps(true);
    const load = u.d.load;
    u.d.load = async (a, text, name) => {
      setEditLock(s, 'AI upravuje');
      return load(a, text, name);
    };
    expect((await liveReload(s, fileOf(s), u.d)).error?.code).toBe('changed');
    expect(u.opened).toEqual([]);
  });

  it(`${P}: neuložené změny = dotaz; odmítnutí nic nemění a vrátí refused`, async () => {
    const s = app();
    projectState(s).saved = null;
    const no = deps(false);
    const r = await liveReload(s, fileOf(s), no.d);
    expect(r.error?.code).toBe(LIVE_RELOAD_REFUSED);
    expect(no.asked[0]).toMatch(/hala\.bim.*zahodí/);
    expect(no.opened).toEqual([]);
    const yes = deps(true);
    expect(await liveReload(s, fileOf(s), yes.d)).toMatchObject({ data: { discardedUnsaved: true } });
    expect(yes.opened).toHaveLength(1);
  });

  it(`fronta MV1209-3: OK až po platnosti obsahu nic nenačte a poradí Soubor › Otevřít`, async () => {
    const s = app();
    projectState(s).saved = null;
    const t = deps(true);
    let now = 1000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      const args = { ...fileOf(s), savedAt: 1000, validMs: 60_000 };
      const confirm = t.d.confirm;
      t.d.confirm = (q) => ((now += 61_000), confirm(q));
      const before = s.model;
      expect((await liveReload(s, args, t.d)).error?.code).toBe(LIVE_RELOAD_LATE);
      expect(t.asked).toHaveLength(1);
      expect(t.opened).toEqual([]);
      expect(s.model).toBe(before);
      expect(s.toasts.at(-1)?.text).toMatch(/Soubor › Otevřít/);
      // Čekalo-li volání ve frontě stránky, na nic se neptá.
      expect((await liveReload(s, args, t.d)).error?.code).toBe(LIVE_RELOAD_LATE);
      expect(t.asked).toHaveLength(1);
      // Včasné OK i starší most bez času načtou jako dřív.
      t.d.confirm = confirm;
      expect((await liveReload(s, { ...args, savedAt: now }, t.d)).ok).toBe(true);
      expect((await liveReload(s, fileOf(s), t.d)).ok).toBe(true);
    } finally {
      clock.mockRestore();
    }
  });

  it(`fronta MV1209-4: otevřená kopie pod jiným názvem souboru se nenačte ani bez neuložených změn`, async () => {
    const s = app();
    const t = deps(true);
    projectState(s).fileName = 'hala-kopie.bim';
    const r = await liveReload(s, fileOf(s), t.d);
    expect(r.error).toMatchObject({
      code: LIVE_RELOAD_OTHER_FILE,
      message: expect.stringContaining('hala-kopie.bim'),
    });
    expect([t.asked, t.opened]).toEqual([[], []]);
    projectState(s).fileName = 'HALA.bim';
    expect((await liveReload(s, fileOf(s), t.d)).ok).toBe(true);
  });

  it(`${P}: jiný projekt, dávka AI nebo vadný obsah = nenačte se`, async () => {
    const s = app();
    const t = deps(true);
    expect((await liveReload(s, { ...fileOf(s), projectId: 'jiny' }, t.d)).error?.code).toBe('other-project');
    expect((await liveReload(s, { fileName: 'x.bim' }, t.d)).error?.code).toBe('invalid');
    expect((await liveReload(s, { ...fileOf(s), text: 'nesmysl' }, t.d)).error?.code).toBe('file');
    setEditLock(s, 'AI upravuje');
    expect((await liveReload(s, fileOf(s), t.d)).error?.code).toBe('busy');
    expect(t.opened).toEqual([]);
  });
});
