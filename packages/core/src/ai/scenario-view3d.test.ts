// AI scénář: 3D pohled jen JSON voláními nástrojů – nový pohled, podlaží, ořezový kvádr, fáze, výpis.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface View3dRow {
  id: string;
  name: string;
  storeyNames: string[] | null;
  sectionBox: unknown;
  phaseFilterId: string | null;
}

describe('AI scénář: 3D pohled', () => {
  it('AI vytvoří 3D pohled jednoho podlaží s ořezem, zapne bourací práce a ořez zase vypne', () => {
    const c = start();
    room(c);
    const [id] = c.ai.call<string[]>('view3d.create', { name: 'Kontrola 1.NP' });
    c.ai.call('view3d.setStoreys', { viewId: id, storeyIds: [c.storeyId] });
    const box = { min: { x: -500, y: -500, z: 0 }, max: { x: 6500, y: 4500, z: 1200 } };
    c.ai.call('view3d.setSectionBox', { viewId: id, sectionBox: box });
    const info = c.ai.call<{ phaseFilters: { id: string; name: string }[] }>('view.info', {
      viewId: c.viewId,
    });
    const demolition = must(info.phaseFilters.find((p) => p.name.includes('bourací')));
    c.ai.call('view3d.setPhaseFilter', { viewId: id, filterId: demolition.id });
    let row = must(c.ai.call<View3dRow[]>('view3d.list').find((v) => v.id === id));
    expect(row).toMatchObject({ name: 'Kontrola 1.NP', storeyNames: ['1.NP'], sectionBox: box });
    expect(row.phaseFilterId).toBe(demolition.id);
    c.ai.call('view3d.setSectionBox', { viewId: id, sectionBox: null });
    row = must(c.ai.call<View3dRow[]>('view3d.list').find((v) => v.id === id));
    expect(row.sectionBox).toBeNull();
    expect(c.ai.call<View3dRow[]>('view3d.list')).toHaveLength(2);
  });

  it('AI přepne 3D pohled na axonometrii ve skice, zapne stíny 21. 6. v 15:00, řez a mřížku', () => {
    const c = start();
    room(c);
    const [id] = c.ai.call<string[]>('view3d.create', { name: 'Studie' });
    c.ai.call('view3d.setProjection', { viewId: id, projection: 'axonometric' });
    c.ai.call('view3d.setRenderMode', { viewId: id, mode: 'sketch' });
    c.ai.call('view3d.setSun', {
      viewId: id,
      sun: { shadows: true, mode: 'time', date: '2026-06-21', time: '15:00' },
    });
    const plane = { origin: { x: 3000, y: 2000, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    c.ai.call('view3d.setCutPlane', { viewId: id, plane });
    c.ai.call('view3d.setGrid', { viewId: id, grid: true });
    const row = must(
      c.ai.call<(View3dRow & Record<string, unknown>)[]>('view3d.list').find((v) => v.id === id),
    );
    expect(row).toMatchObject({
      projection: 'axonometric',
      renderMode: 'sketch',
      cutPlane: plane,
      grid: true,
    });
    // Odpoledne je slunce na jihozápadě, vysoko nad obzorem.
    expect(row['sunAzimuth']).toBeGreaterThan(220);
    expect(row['sunAzimuth']).toBeLessThan(260);
    expect(row['sunAltitude']).toBeGreaterThan(40);
  });

  it('úkol skrytí ve 3D: AI skryje vrstvu ve 3D pohledu, izoluje krokev, skryje stěnu v půdorysu a vše vrátí', () => {
    const c = start();
    const walls = room(c);
    const beam = { storeyId: c.storeyId, role: 'rafter', start: { x: 0, y: 0, z: 800 } };
    const [rafter] = c.ai.call<string[]>('beam.create', { ...beam, end: { x: 0, y: 4000, z: 4800 } });
    type Row = { id: string; layers: { id: string; name: string; visible: boolean }[] };
    const v3 = must(c.ai.call<Row[]>('view3d.list')[0]);
    const walls3d = must(v3.layers.find((l) => l.name === 'Stěny a sloupy'));
    c.ai.call('view3d.setLayerState', { viewId: v3.id, layerId: walls3d.id, visible: false });
    expect(must(c.ai.call<Row[]>('view3d.list')[0]).layers.find((l) => l.id === walls3d.id)?.visible).toBe(
      false,
    );
    c.ai.call('view.isolateTemporary', { viewId: v3.id, elementIds: [rafter] });
    expect(c.ai.call('view.temporary', { viewId: v3.id })).toMatchObject({
      mode: 'isolate',
      elements: [{ id: rafter, category: 'beam' }],
    });
    c.ai.call('view.hideTemporary', { viewId: c.viewId, elementIds: [must(walls[0])] });
    expect(c.ai.call('view.temporary', { viewId: c.viewId })).toMatchObject({ mode: 'hide' });
    c.ai.call('view.resetTemporary', { viewId: v3.id });
    c.ai.call('view.resetTemporary', { viewId: c.viewId });
    expect(c.ai.call('view.temporary', { viewId: v3.id })).toMatchObject({ mode: null, elements: [] });
  });

  it('úkol Skrýt v pohledu: AI skryje krokev ve 3D pohledu trvale, přečte seznam skrytých a odkryje vše', () => {
    const c = start();
    room(c);
    const beam = { storeyId: c.storeyId, role: 'rafter', start: { x: 0, y: 0, z: 800 } };
    const [rafter] = c.ai.call<string[]>('beam.create', { ...beam, end: { x: 0, y: 4000, z: 4800 } });
    const v3 = must(c.ai.call<{ id: string }[]>('view3d.list')[0]).id;
    c.ai.call('view.hideElements', { viewId: v3, elementIds: [rafter] });
    expect(c.ai.call('view.hidden', { viewId: v3 })).toMatchObject({
      elements: [{ id: rafter, category: 'beam' }],
    });
    expect(c.ai.call('view.hidden', { viewId: c.viewId })).toMatchObject({ elements: [] });
    c.ai.call('view.unhideElements', { viewId: v3 });
    expect(c.ai.call('view.hidden', { viewId: v3 })).toMatchObject({ elements: [] });
  });

  it('AI vloží na výkres axonometrii 1:50 a perspektivu, titulky mají měřítko a „perspektiva“', () => {
    const c = start();
    room(c);
    const [axo] = c.ai.call<string[]>('view3d.create', {
      name: 'Axonometrie',
      camera: { direction: 'south-east', projection: 'axonometric' },
    });
    c.ai.call('view3d.setScale', { viewId: axo, scale: 50 });
    const [eye] = c.ai.call<string[]>('view3d.create', {
      fromViewId: axo,
      name: 'Od vchodu',
      camera: {
        projection: 'perspective',
        position: { x: 14000, y: -9000, z: 4000 },
        target: { x: 3000, y: 2000, z: 1000 },
      },
    });
    c.ai.call('view3d.setScale', { viewId: eye, paperWidth: 120 });
    const list = c.ai.call<Record<string, unknown>[]>('view3d.list');
    expect(list.find((v) => v['id'] === axo)).toMatchObject({ scale: 50, paperWidth: null, inViews: true });
    expect(list.find((v) => v['id'] === eye)).toMatchObject({ scale: null, paperWidth: 120 });

    const at = { x: 110, y: 200 };
    c.ai.call('sheet.place', { source: { kind: 'view3d', id: axo }, at });
    const sheets = c.ai.call<{ unfiled: { id: string }[]; views: { kind: string; scaleLabel: string }[] }>(
      'sheet.list',
    );
    const sheetId = must(sheets.unfiled[0]).id;
    c.ai.call('sheet.place', { sheetId, source: { kind: 'view3d', id: eye }, at: { x: 110, y: 90 } });
    expect(sheets.views.filter((v) => v.kind === 'view3d').map((v) => v.scaleLabel)).toEqual([
      '1:50',
      'perspektiva',
    ]);
    const drawn = c.ai.call<{ drawings: { titleText: string; rect: { w: number }; at: unknown }[] }>(
      'sheet.drawings',
      { sheetId },
    ).drawings;
    expect(drawn.map((d) => d.titleText)).toEqual([
      expect.stringMatching(/AXONOMETRIE.*1:50/),
      expect.stringMatching(/OD VCHODU.*perspektiva/),
    ]);
    expect(drawn[1]?.rect.w).toBeCloseTo(120);
    expect(drawn[0]?.at).toEqual(at);
    const picture = c.ai.call<{ svg: string; caption: string }>('drawing.render', { viewId: axo });
    expect(picture.caption).toContain('1:50');
    expect(picture.svg).toMatch(/<path|<poly|<line/);
  });
});
