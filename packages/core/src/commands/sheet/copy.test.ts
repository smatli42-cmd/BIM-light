// Kopie výkresu a přesun kresby (docs/akceptace-po-kontrolach-2026-12-30.md, A2). Údaje jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../../draw-cache/house.ts';
import type { Model } from '../../model/types.ts';
import { sheetName } from '../../sheet/fields.ts';
import { sheetNumber } from '../../sheet/folders.ts';
import { paperDrafts } from '../../sheet/paper-drafts.ts';
import { placedParts } from '../../sheet/schedule-paging.ts';

const T = 'návrhy 12-30 / A2';

function setup() {
  const h = houseEditor();
  const exec = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r;
  };
  const run = (name: string, p: unknown): string[] => [...(exec(name, p).created ?? [])];
  const m = (): Model => h.editor.model;
  const sheet = (id: string) => m().sheets[id]!;
  const [folderId] = run('sheetFolder.create', { name: 'Architektura', prefix: 'D.1.1' });
  const storeyId = m().views[h.viewId]!.storeyId;
  const [a = ''] = run('sheet.place', {
    folderId,
    source: { kind: 'storey', id: storeyId },
    at: { x: 120, y: 180 },
  });
  const elevation = Object.values(m().sections).find((s) => s.kind === 'elevation')!;
  run('sheet.place', { sheetId: a, source: { kind: 'section', id: elevation.id }, at: { x: 120, y: 80 } });
  const second = sheet(a).drawings[1]!.id;
  const crop = { min: { x: 0, y: 0 }, max: { x: 5000, y: 3000 } };
  run('sheet.cropDrawing', { sheetId: a, drawingId: second, crop });
  run('sheet.setDrawingTitle', { sheetId: a, drawingId: second, title: 'Jižní strana' });
  return { h, exec, run, m, sheet, a, second, folderId };
}
const without = ({ sheets: _s, drafts: _d, symbols: _y, ...rest }: Model) => JSON.stringify(rest);

describe(`${T}: sheet.duplicate`, () => {
  it(`${T}: kopie dostane další číslo, název „… (kopie)“ a stejné kresby; model ani původní výkres se nezmění`, () => {
    const s = setup();
    s.run('draft.create', {
      sheetId: s.a,
      shape: { kind: 'text', at: { x: 40, y: 40 }, text: 'Rozměry ověřit.', height: 3.5 },
    });
    s.run('sheet.update', { sheetId: s.a, titleBlockId: 'cz-studie', data: { revision: 'B' } });
    const before = s.m();
    const [copy = ''] = s.run('sheet.duplicate', { sheetId: s.a });
    const [old, neu] = [s.sheet(s.a), s.sheet(copy)];
    expect([sheetNumber(s.m(), old), sheetNumber(s.m(), neu)]).toEqual(['D.1.1.01', 'D.1.1.02']);
    expect(sheetName(s.m(), neu)).toBe(`${sheetName(s.m(), old)} (kopie)`);
    const bare = (x: typeof old) => ({
      ...{ ...x, id: '', name: '', order: 0 },
      drawings: x.drawings.map((d) => ({ ...d, id: '' })),
    });
    expect(bare(neu)).toEqual(bare(old));
    expect(neu.drawings.map((d) => d.id)).not.toEqual(old.drawings.map((d) => d.id));
    const [t, ...more] = paperDrafts(s.m(), 'sheet', copy);
    expect(more).toEqual([]);
    expect(t?.shape).toMatchObject({ text: 'Rozměry ověřit.', at: { x: 40, y: 40 } });
    // Původní výkres i jeho kresba stojí a zbytek modelu je tentýž.
    expect(old).toEqual(before.sheets[s.a]);
    expect(paperDrafts(s.m(), 'sheet', s.a)).toEqual(paperDrafts(before, 'sheet', s.a));
    expect(without(s.m())).toBe(without(before));
    s.h.editor.undo();
    expect(s.m()).toEqual(before);
  });

  it(`${T}: ruční číslo zůstane původnímu výkresu, druhá kopie je „(kopie 2)“`, () => {
    const s = setup();
    s.run('sheet.update', { sheetId: s.a, number: 'X-1', name: 'Přízemí' });
    const [one = ''] = s.run('sheet.duplicate', { sheetId: s.a });
    const [two = ''] = s.run('sheet.duplicate', { sheetId: one });
    expect(s.sheet(one).number).toBeUndefined();
    expect([one, two].map((id) => s.sheet(id).name)).toEqual(['Přízemí (kopie)', 'Přízemí (kopie 2)']);
    expect(sheetNumber(s.m(), s.sheet(one))).not.toBe(sheetNumber(s.m(), s.sheet(two)));
  });

  it(`${T}: rozdělený výkaz má v kopii vlastní návaznost`, () => {
    const s = setup();
    const layout = (page: number) => ({ area: { x: 20, y: 70, w: 180, h: 60 }, page, set: 'puvodni' });
    const [id] = s.run('schedule.create', { source: 'walls', name: 'Stěny' });
    const part = (page: number) => ({
      ...{ id: `dil-${page}`, anchor: { x: 0, y: 0 }, at: { x: 100, y: 100 } },
      source: { kind: 'schedule' as const, id: id!, layout: layout(page) },
    });
    const m = s.m();
    const sheets = { ...m.sheets, [s.a]: { ...s.sheet(s.a), drawings: [part(0), part(1)] } };
    s.h.editor.load({ ...m, sheets });
    const [copy = ''] = s.run('sheet.duplicate', { sheetId: s.a });
    const sets = (sheetId: string) => s.sheet(sheetId).drawings.map((d) => d.source.layout?.set);
    expect(sets(s.a)).toEqual(['puvodni', 'puvodni']);
    expect(new Set(sets(copy)).size).toBe(1);
    expect(sets(copy)[0]).not.toBe('puvodni');
    for (const x of [s.a, copy]) {
      const parts = placedParts(s.m(), s.sheet(x).drawings[0]!.source.layout);
      expect(parts.map((q) => [q.sheet.id, q.page])).toEqual([
        [x, 0],
        [x, 1],
      ]);
    }
  });
});

describe(`${T}: sheet.transferDrawing`, () => {
  it(`${T}: poloha 120; 80, ořez i titulek zůstanou, z prvního výkresu kresba zmizí, Zpět ji vrátí`, () => {
    const s = setup();
    const [b = ''] = s.run('sheet.create', { folderId: s.folderId, name: 'Pohledy' });
    const [before, d] = [s.m(), s.sheet(s.a).drawings[1]];
    const r = s.exec('sheet.transferDrawing', { sheetId: s.a, drawingId: s.second, toSheetId: b });
    expect(r.notes ?? []).toEqual([]);
    expect(s.sheet(b).drawings).toEqual([d]);
    expect(d).toMatchObject({ at: { x: 120, y: 80 }, title: 'Jižní strana', crop: { max: { x: 5000 } } });
    expect(s.sheet(s.a).drawings.map((x) => x.id)).not.toContain(s.second);
    expect(without(s.m())).toBe(without(before));
    s.h.editor.undo();
    expect(s.m()).toEqual(before);
  });

  it(`${T}: na menším listu se kresba přesune a program upozorní`, () => {
    const s = setup();
    const [b = ''] = s.run('sheet.create', { format: { key: 'A4', landscape: true } });
    s.run('sheet.moveDrawing', { sheetId: s.a, drawingId: s.second, at: { x: 350, y: 150 } });
    const r = s.exec('sheet.transferDrawing', { sheetId: s.a, drawingId: s.second, toSheetId: b });
    expect(s.sheet(b).drawings[0]?.at).toEqual({ x: 350, y: 150 });
    expect(r.notes?.join()).toContain('Mimo rámeček výkresu zasahuje');
  });

  it('navrh-obsah / OB6: bez cíle založí výkres téhož formátu ve složce, kresba zůstane na svém místě', () => {
    const s = setup();
    s.run('sheet.update', {
      sheetId: s.a,
      format: { key: 'A2', landscape: true },
      titleBlockId: 'cz-studie',
    });
    const [before, d] = [s.m(), s.sheet(s.a).drawings[1]];
    const move = { sheetId: s.a, drawingId: s.second, folderId: s.folderId };
    const [id = ''] = s.run('sheet.transferDrawing', move);
    expect(s.sheet(id)).toMatchObject({
      folderId: s.folderId,
      format: { key: 'A2' },
      titleBlockId: 'cz-studie',
      drawings: [d],
    });
    expect(sheetNumber(s.m(), s.sheet(id))).toBe('D.1.1.02');
    s.h.editor.undo();
    expect(s.m()).toEqual(before);
    const both = { ...move, toSheetId: s.a };
    expect(s.h.editor.execute('sheet.transferDrawing', both).ok).toBe(false);
  });

  it(`${T}: na týž výkres a k téže kresbě přesunout nejde`, () => {
    const s = setup();
    const [copy = ''] = s.run('sheet.duplicate', { sheetId: s.a });
    const go = (toSheetId: string) =>
      s.h.editor.execute('sheet.transferDrawing', { sheetId: s.a, drawingId: s.second, toSheetId }).ok;
    expect([go(s.a), go(copy), go('neni')]).toEqual([false, false, false]);
  });
});
