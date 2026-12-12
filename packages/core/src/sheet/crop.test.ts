// Výkres pro truhláře (požadavek uživatele 2026-12-12): každou kresbu na výkrese jde oříznout a skrýt její
// titulek. Ořez platí stejně pro půdorys, řez / pohled, výkres obkladu i pohledy atypu skříně; Zpět ho vrátí.
import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import { composeSheet } from './compose.ts';
import { drawingRect } from './layout.ts';
import { sourceBox } from './source.ts';
import type { SheetDrawing, SheetSource } from './types.ts';

const T = 'navrh-vykresove-listy / výkres pro truhláře';

function setup() {
  const h = houseEditor();
  const run = (name: string, p: unknown) => {
    const r = h.editor.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return (r.created ?? []) as string[];
  };
  return { h, run, m: (): Model => h.editor.model };
}

/** Všechny druhy kreseb: půdorys, řez, výkres obkladu a pohledy atypu skříně (půdorys s výřezem, A, B). */
function sources(x: ReturnType<typeof setup>): SheetSource[] {
  const m = x.m();
  const room = Object.values(m.rooms ?? {})[0];
  const [elevationId] = x.run('roomElevation.create', { roomId: room?.id });
  const cabinet = Object.values(m.cabinets ?? {})[0];
  x.run('cabinet.createDrawingViews', { cabinetId: cabinet?.id });
  const atyp = x.m().cabinets[cabinet?.id ?? '']?.drawing ?? {};
  const section = Object.values(x.m().sections).find((s) => s.id !== atyp.frontId && s.id !== atyp.sectionId);
  const [planId] = x.run('organizer.addView', { source: { kind: 'storey', id: Object.keys(m.storeys)[0] } });
  return [
    { kind: 'view', id: planId ?? '' },
    { kind: 'section', id: section?.id ?? '' },
    { kind: 'roomElevation', id: elevationId ?? '' },
    { kind: 'view', id: atyp.planViewId ?? '' },
    { kind: 'section', id: atyp.frontId ?? '' },
    { kind: 'section', id: atyp.sectionId ?? '' },
  ];
}

const drawing = (m: Model, sheetId: string): SheetDrawing =>
  m.sheets[sheetId]?.drawings[0] ?? (undefined as never);

describe(`${T}: ořez a titulek kresby`, () => {
  it(`${T}: ořez zmenší rámeček kresby u všech druhů kreseb, obsah se nehne, Zpět ho vrátí`, () => {
    const x = setup();
    for (const source of sources(x)) {
      const [sheetId = ''] = x.run('sheet.place', { source });
      const d = drawing(x.m(), sheetId);
      const box = sourceBox(x.m(), source);
      expect(box, source.kind).not.toBeNull();
      if (!box) continue;
      const before = drawingRect(x.m(), d);
      const mid = (box.min.x + box.max.x) / 2;
      x.run('sheet.cropDrawing', {
        sheetId,
        drawingId: d.id,
        crop: { min: box.min, max: { x: mid, y: box.max.y } },
      });
      const after = drawingRect(x.m(), drawing(x.m(), sheetId));
      expect(after.w, `${source.kind} ${source.id}`).toBeCloseTo(before.w / 2, 6);
      expect(after.x).toBeCloseTo(before.x, 6);
      expect(drawing(x.m(), sheetId).at).toEqual(d.at);
      x.h.editor.undo();
      expect(drawingRect(x.m(), drawing(x.m(), sheetId)).w).toBeCloseTo(before.w, 6);
    }
    // Kreslí ukázkový dům šestkrát (~5 s samotný); pod zátěží souběžných běhů víc než výchozích 20 s.
  }, 60000);

  it(`${T}: ořez bez šířky se odmítne, null ořez zruší`, () => {
    const x = setup();
    const [sheetId = ''] = x.run('sheet.place', {
      source: { kind: 'storey', id: Object.keys(x.m().storeys)[0] },
    });
    const d = drawing(x.m(), sheetId);
    const flat = { min: { x: 0, y: 0 }, max: { x: 0, y: 100 } };
    expect(x.h.editor.execute('sheet.cropDrawing', { sheetId, drawingId: d.id, crop: flat }).ok).toBe(false);
    x.run('sheet.cropDrawing', {
      sheetId,
      drawingId: d.id,
      crop: { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } },
    });
    x.run('sheet.cropDrawing', { sheetId, drawingId: d.id, crop: null });
    expect(drawing(x.m(), sheetId).crop).toBeUndefined();
    // Kresba, jejíž pohled zmizel („chybí pohled“), se oříznout nedá – ořez by patřil neexistujícímu pohledu.
    x.run('view.delete', { viewId: d.source.id });
    const box = { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } };
    expect(x.h.editor.execute('sheet.cropDrawing', { sheetId, drawingId: d.id, crop: box }).ok).toBe(false);
  });

  it(`${T}: titulek kresby jde skrýt a znovu zobrazit (výchozí zobrazit), Zpět`, () => {
    const x = setup();
    const [sheetId = ''] = x.run('sheet.place', {
      source: { kind: 'storey', id: Object.keys(x.m().storeys)[0] },
    });
    const d = drawing(x.m(), sheetId);
    const titles = () =>
      (composeSheet(x.m(), sheetId)?.paper.primitives ?? []).filter(
        (p: Primitive) => p.source.role === 'drawingTitle',
      ).length;
    expect(titles()).toBeGreaterThan(0);
    x.run('sheet.setDrawingTitle', { sheetId, drawingId: d.id, showTitle: false });
    expect(titles()).toBe(0);
    x.h.editor.undo();
    expect(titles()).toBeGreaterThan(0);
  });
});
