// Most naživo M2 ve stránce (navrh-most-nazivo část 3, 4): app_view přepne podlaží / 3D a přiblíží, app_selection
// vybere jako myš, app_capture poradí app_view, když cíl není vidět, app_state nese chyby programu od připojení.
// Model ani Zpět se nemění. Plátno (snímek PNG) ověřuje e2e most-nazivo-snimek.spec.ts.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { Guard } from '../../ui/guard/Guard.tsx';
import { view3d } from '../../view3d/state.ts';
import { recordLiveError, startLiveErrors, stopLiveErrors } from './live-errors.ts';
import { runLiveCall, runLiveTool } from './live-runner.ts';

const P = 'navrh-most-nazivo / M2';
const app = () => new Session(buildSample(findSample('most-nazivo') as Sample, sequentialIds()));

afterEach(() => stopLiveErrors());

describe(`${P} – pohled a výběr pro AI`, () => {
  it(`${P} / část 3: app_view storey přepne půdorys podlaží (id i název), model a Zpět beze změny`, async () => {
    const s = app();
    const model = s.model;
    const [first, second] = Object.values(s.model.storeys);
    const r = await runLiveCall(s, 'app.view', { storey: second?.name.toUpperCase(), zoomTo: 'all' });
    expect(r).toMatchObject({ ok: true, data: { view: { mode: '2d', storey: { id: second?.id } } } });
    expect(s.storeyId).toBe(second?.id);
    expect((await runLiveCall(s, 'app.view', { storey: first?.id })).ok).toBe(true);
    expect(s.storeyId).toBe(first?.id);
    expect(s.model).toBe(model);
    expect(s.editor.history).toEqual([]);
    expect((await runLiveCall(s, 'app.view', { storey: 'Sklep 9' })).error?.code).toBe('unknown-storey');
  });

  it(`${P} / část 3: app_view mode 3d otevře 3D okno, mode 2d vrátí půdorys`, async () => {
    const s = app();
    const r = await runLiveCall(s, 'app.view', { mode: '3d' });
    expect(r).toMatchObject({ ok: true, data: { view: { mode: '3d', view3d: { id: expect.any(String) } } } });
    expect(view3d(s).open).toBe(true);
    expect(runLiveTool(s, 'app.state', {}).data).toMatchObject({ view: { mode: '3d' } });
    expect(await runLiveCall(s, 'app.view', { mode: '2d' })).toMatchObject({
      data: { view: { mode: '2d' } },
    });
    expect(view3d(s).open).toBe(false);
  });

  it('nález z praxe 2026-12-31 / most: app_view otevře i řez a app_state ho ohlásí jako pohled, kde se pracuje', async () => {
    const s = app();
    const sec = Object.values(s.model.sections)[0];
    const view = { id: sec?.id, name: sec?.name, storey: null, scale: sec?.scale, mode: '2d' };
    expect(await runLiveCall(s, 'app.view', { viewId: sec?.id })).toMatchObject({ ok: true, data: { view } });
    expect(runLiveTool(s, 'app.state', {}).data).toMatchObject({
      view,
      windows: [{ viewId: sec?.id, name: sec?.name, active: true }],
    });
    // Půdorys pod řezem teď vidět není.
    const plan = s.view.id;
    expect((await runLiveCall(s, 'app.capture', { target: plan })).error?.code).toBe('not-shown');
    await runLiveCall(s, 'app.view', { viewId: plan });
    expect(runLiveTool(s, 'app.state', {}).data).toMatchObject({ view: { id: plan } });
  });

  it(`${P}: app_view zoomTo na prvky přiblíží výřez; prvek jiného podlaží = not-in-view`, async () => {
    const s = app();
    const wall = Object.values(s.model.elements)
      .filter((e) => e.category === 'wall')
      .find((w) => w.storeyId === s.storeyId);
    const before = s.viewport.s;
    expect((await runLiveCall(s, 'app.view', { zoomTo: [wall?.id ?? ''] })).ok).toBe(true);
    expect(s.viewport.s).not.toBe(before);
    const other = Object.values(s.model.elements)
      .filter((e) => e.category === 'wall')
      .find((w) => w.storeyId !== s.storeyId);
    if (other)
      expect((await runLiveCall(s, 'app.view', { zoomTo: [other.id] })).error?.code).toBe('not-in-view');
    expect((await runLiveCall(s, 'app.view', { zoomTo: 7 })).error?.code).toBe('invalid');
  });

  it(`${P} / část 3: app_selection vybere jako klik (neznámé id v missing), [] výběr zruší`, async () => {
    const s = app();
    const wall = Object.values(s.model.elements).filter((e) => e.category === 'wall')[0]?.id ?? '';
    const r = await runLiveCall(s, 'app.selection', { ids: [wall, 'nic'] });
    expect(r).toMatchObject({
      ok: true,
      data: { selected: [wall], missing: ['nic'], selection: { wallIds: [wall] } },
    });
    expect(s.selection.has(wall)).toBe(true);
    expect(runLiveTool(s, 'app.state', {}).data).toMatchObject({ selection: { wallIds: [wall] } });
    expect((await runLiveCall(s, 'app.selection', { ids: [] })).ok).toBe(true);
    expect(s.selection.ids()).toEqual([]);
    expect(s.editor.history).toEqual([]);
  });

  it(`${P} / část 4: app_capture bez viditelného cíle poradí app_view (3D zavřené, neznámý pohled)`, async () => {
    const s = app();
    expect((await runLiveCall(s, 'app.capture', { target: '3d' })).error).toMatchObject({
      code: 'no-3d',
      message: expect.stringContaining('app_view'),
    });
    expect((await runLiveCall(s, 'app.capture', { target: 'nic' })).error?.code).toBe('unknown-view');
    const v3 = Object.keys(s.model.views3d)[0] ?? '';
    expect((await runLiveCall(s, 'app.capture', { target: v3 })).error?.code).toBe('no-3d');
  });
});

describe(`${P} – chyby programu v app_state`, () => {
  it(`${P} / část 3: console.error, výjimka a hranice chyb od připojení; před připojením a po odpojení ne`, () => {
    const s = app();
    recordLiveError('console', ['před připojením']);
    startLiveErrors();
    const quiet = console.error;
    try {
      console.error = (() => {}) as typeof console.error;
      recordLiveError('console', ['Chyba kresby', new Error('detail')]);
      recordLiveError('exception', [new Error('Nezachycená')]);
    } finally {
      console.error = quiet;
    }
    // Hranice chyb hlásí přes hák (setBoundaryReporter), který si most při připojení zapojí.
    const quiet2 = console.error;
    console.error = (() => {}) as typeof console.error;
    try {
      new Guard({ name: 'Info box' }).componentDidCatch(new Error('pád'));
    } finally {
      console.error = quiet2;
    }
    const st = runLiveTool(s, 'app.state', {}).data as { errors: { source: string; message: string }[] };
    expect(st.errors.map((e) => [e.source, e.message])).toEqual([
      ['console', 'Chyba kresby detail'],
      ['exception', 'Nezachycená'],
      ['boundary', 'část „Info box“: pád'],
    ]);
    stopLiveErrors();
    recordLiveError('console', ['po odpojení']);
    expect(runLiveTool(s, 'app.state', {}).data).toMatchObject({ errorCount: 3 });
  });

  it(`${P}: drží se jen nejnovější chyby, celkový počet zůstane`, () => {
    startLiveErrors();
    for (let i = 0; i < 30; i++) recordLiveError('console', [`chyba ${i}`]);
    const st = runLiveTool(app(), 'app.state', {}).data as {
      errors: { message: string }[];
      errorCount: number;
    };
    expect(st.errorCount).toBe(30);
    expect(st.errors).toHaveLength(20);
    expect(st.errors.at(-1)?.message).toBe('chyba 29');
  });
});
