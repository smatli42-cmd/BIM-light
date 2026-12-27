// AI scénář Výkresy (návrh výkresových listů 3.9, etapa V2): „Vytvoř výkres D.1.1 s půdorysem 1.NP a řezem A
// vedle a vyplň vypracoval.“ AI založí složku z předvolby, umístí podlaží (uloží se jako pohled) do nového
// výkresu, řez vedle, vyplní údaj výkresu a z dotazů ověří číslo, měřítko a polohu kreseb.
import { describe, expect, it } from 'vitest';
import { room, start } from './scenario-helpers.ts';

interface Row {
  id: string;
  number: string;
  name: string;
  scale: string;
  drawings: number;
}
interface List {
  folders: { id: string; prefix: string; sheets: Row[] }[];
  unfiled: Row[];
  views: { kind: string; id: string; name: string; sheets: string[] }[];
}
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Sheet {
  number: string;
  data: Record<string, string>;
  drawings: { id: string; source: { kind: string; name: string }; rect: Rect; missing: boolean }[];
}

describe('AI scénář: výkresy (V2)', () => {
  it('navrh-vykresove-listy / 3.9: výkres D.1.1 s půdorysem 1.NP a řezem A vedle, vyplněný vypracoval', () => {
    const c = start();
    room(c);
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    const [folderId] = c.ai.call<string[]>('sheetFolder.create', { preset: 'architektura' });
    const [sheetId] = c.ai.call<string[]>('sheet.place', {
      folderId,
      source: { kind: 'storey', id: c.storeyId },
      at: { x: 120, y: 180 },
    });
    // Řez vedle půdorysu: střed o 220 mm vpravo, stejná výška na papíře.
    c.ai.call('sheet.place', { sheetId, source: { kind: 'section', id: sectionId }, at: { x: 300, y: 180 } });
    c.ai.call('sheet.update', { sheetId, data: { drawnBy: 'J. Novák' } });

    const list = c.ai.call<List>('sheet.list');
    const folder = list.folders.find((f) => f.id === folderId);
    expect(folder?.prefix).toBe('D.1.1');
    expect(folder?.sheets).toEqual([
      expect.objectContaining({ id: sheetId, number: 'D.1.1.01', drawings: 2 }),
    ]);

    const sheet = c.ai.call<Sheet>('sheet.drawings', { sheetId });
    expect(sheet.data['drawnBy']).toBe('J. Novák');
    expect(sheet.drawings.map((d) => d.source.kind)).toEqual(['view', 'section']);
    expect(sheet.drawings.every((d) => !d.missing)).toBe(true);
    const [plan, section] = sheet.drawings.map((d) => d.rect);
    // Řez leží vpravo od půdorysu, kresby se nepřekrývají.
    expect((section?.x ?? 0) > (plan?.x ?? 0) + (plan?.w ?? 0)).toBe(true);
  });

  it('navrh-vykresove-listy / připomínka V2-3: spárořez místnosti mezi Pohledy a odtud na nový výkres', () => {
    const c = start();
    room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const [elevationId] = c.ai.call<string[]>('roomElevation.create', { roomId });
    c.ai.call('organizer.addView', { source: { kind: 'roomElevation', id: elevationId } });
    const [planId] = c.ai.call<string[]>('organizer.addView', { source: { kind: 'storey', id: c.storeyId } });
    const views = c.ai.call<List>('sheet.list').views;
    expect(views.map((v) => [v.kind, v.id])).toEqual([
      ['view', planId],
      ['roomElevation', elevationId],
    ]);
    const [sheetId] = c.ai.call<string[]>('sheet.place', {
      source: { kind: 'roomElevation', id: elevationId },
    });
    const sheet = c.ai.call<Sheet>('sheet.drawings', { sheetId });
    expect(sheet.drawings.map((d) => d.source.kind)).toEqual(['roomElevation']);
    c.ai.call('organizer.removeView', { source: { kind: 'roomElevation', id: elevationId } });
    expect(c.ai.call<List>('sheet.list').views.map((v) => v.kind)).toEqual(['view']);
  });

  it('navrh-obsah / 2.8: AI zjistí, které pohledy ještě nejsou na výkresu, a u ostatních číslo výkresu', () => {
    const c = start();
    room(c);
    const add = () =>
      c.ai.call<string[]>('organizer.addView', { source: { kind: 'storey', id: c.storeyId } })[0] as string;
    const [first, second] = [add(), add()];
    const free = () => c.ai.call<List>('sheet.list').views.filter((v) => !v.sheets.length);
    expect(free().map((v) => v.id)).toEqual([first, second]);
    const [folderId] = c.ai.call<string[]>('sheetFolder.create', { preset: 'architektura' });
    c.ai.call('sheet.place', { folderId, source: { kind: 'view', id: first } });
    expect(free().map((v) => v.id)).toEqual([second]);
    const placed = c.ai.call<List>('sheet.list').views.find((v) => v.id === first);
    expect(placed?.sheets).toEqual(['D.1.1.01']);
  });

  it('připomínka uživatele 2026-12-13: AI zduplikuje řez a výkres místnosti a kopii řezu dá na výkres jako řez', () => {
    const c = start();
    room(c);
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    const [copyId] = c.ai.call<string[]>('section.duplicate', { sectionId });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const [elevationId] = c.ai.call<string[]>('roomElevation.create', { roomId });
    const [elevationCopy] = c.ai.call<string[]>('roomElevation.duplicate', { roomElevationId: elevationId });
    expect(elevationCopy).not.toBe(elevationId);
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'section', id: copyId } });
    const sheet = c.ai.call<Sheet>('sheet.drawings', { sheetId });
    expect(sheet.drawings.map((d) => [d.source.kind, d.source.name])).toEqual([['section', 'Řez A (2)']]);
  });

  it('připomínka uživatele 2026-12-13 / Projekt → Pohledy: AI dá kopii řezu, výkresu místnosti i půdorysu do Pohledů – stejný druh jako myš', () => {
    const c = start();
    room(c);
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    const [elevationId] = c.ai.call<string[]>('roomElevation.create', { roomId });
    const [viewId] = c.ai.call<string[]>('organizer.addView', { source: { kind: 'storey', id: c.storeyId } });
    const add = (kind: string, id: string) =>
      c.ai.call<string[]>('organizer.addView', { source: { kind, id }, copy: true })[0];
    const ids = [
      add('section', sectionId ?? ''),
      add('roomElevation', elevationId ?? ''),
      add('view', viewId ?? ''),
    ];
    const views = c.ai.call<List>('sheet.list').views;
    expect(ids.map((id) => views.find((v) => v.id === id)?.kind)).toEqual([
      'section',
      'roomElevation',
      'view',
    ]);
    expect(views.find((v) => v.id === ids[0])?.name).toBe('Řez A (2)');
  });

  it('navrh-vykresove-listy / výkres pro truhláře: AI ořízne kresbu na polovinu a skryje její titulek', () => {
    const c = start();
    room(c);
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    type D = {
      id: string;
      rect: Rect;
      box: { min: { x: number; y: number }; max: { x: number; y: number } };
    };
    const [d] = c.ai.call<{ drawings: D[] }>('sheet.drawings', { sheetId }).drawings;
    if (!d) throw new Error('kresba chybí');
    const mid = (d.box.min.x + d.box.max.x) / 2;
    c.ai.call('sheet.cropDrawing', {
      sheetId,
      drawingId: d.id,
      crop: { min: d.box.min, max: { x: mid, y: d.box.max.y } },
    });
    c.ai.call('sheet.setDrawingTitle', { sheetId, drawingId: d.id, showTitle: false });
    type After = { rect: Rect; showTitle: boolean; crop: unknown };
    const [after] = c.ai.call<{ drawings: After[] }>('sheet.drawings', { sheetId }).drawings;
    expect(after?.rect.w).toBeCloseTo(d.rect.w / 2, 6);
    expect(after?.showTitle).toBe(false);
    expect(after?.crop).not.toBeNull();
  });

  it('navrh-vykresove-listy / titulek kresby: AI přepíše celý řádek s poli, přesune titulek nad kresbu a nastaví vzor výkresu', () => {
    const c = start();
    room(c);
    const [sheetId] = c.ai.call<string[]>('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
    type D = { id: string; rect: Rect; titleText: string; titleRect: Rect; titlePos: unknown; scale: number };
    const get = () => c.ai.call<{ drawings: D[] }>('sheet.drawings', { sheetId }).drawings[0] as D;
    const d = get();
    c.ai.call('sheet.setDrawingTitle', { sheetId, drawingId: d.id, title: 'Detail {Měřítko}' });
    expect(get().titleText).toBe(`Detail 1:${d.scale}`);
    c.ai.call('sheet.setTitlePos', {
      sheetId,
      drawingId: d.id,
      pos: { x: 0, y: d.rect.h + 4, align: 'left' },
    });
    expect(get().titleRect.y).toBeGreaterThan(d.rect.y + d.rect.h);
    c.ai.call('sheet.setDrawingTitle', { sheetId, drawingId: d.id, title: null });
    c.ai.call('sheet.setTitleTemplate', { sheetId, template: '{Číslo kresby} – {Měřítko}' });
    expect(get().titleText).toBe(`1 – 1:${d.scale}`);
  });
});
