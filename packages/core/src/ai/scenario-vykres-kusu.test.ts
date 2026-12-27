// AI scénář – výkres jednoho kusu nábytku (připomínka uživatele 2026-12-26) jen JSON voláními: šikmá skříň, její výkres
// a výkres části, list s půdorysem otočeným o 90°, list bez rámečku, vypnuté zakryté dílce, kóta a popiska se dvěma čarami.
import { expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const P = 'připomínka 2026-12-26 / výkres kusu';

interface Row {
  id: string;
  name: string;
  count: number;
  parts: unknown;
  views: { sectionId: string; side: string }[];
  inViewIds: string[];
  sheetIds: string[];
}

it(`AI scénář: ${P}: výkres šikmé skříně na listu, kóta s posunutým číslem a popiska se dvěma čarami`, () => {
  const c = start();
  const call = (name: string, p: object) => c.ai.call<string[]>(name, p);
  const [id] = call('cabinet.create', {
    ...{ storeyId: c.storeyId, point: { x: 1000, y: 1000 }, angle: 30 },
    ...{ width: 900, height: 2000, depth: 500, doors: 2, shelves: 3, mark: 'S1', name: 'Skříň' },
  });
  const [drawingId] = call('pieceDrawing.create', { targetId: id });
  call('selection.move', { cabinetIds: [id], vector: { x: 700, y: 300 } });
  const [sheetId] = call('pieceDrawing.place', { drawingId });
  const boards = must(c.ai.call<{ id: string; boards: { id: string }[] }[]>('cabinet.list', {})[0]).boards;
  call('pieceDrawing.create', { targetId: id, parts: [{ id, boards: [must(boards[0]).id] }], name: 'Bok', sides: ['left'] }); // prettier-ignore
  const list = c.ai.call<Row[]>('pieceDrawing.list', { targetId: id });
  expect(list.map((d) => [d.count, !!d.parts, d.sheetIds.length])).toEqual([
    [1, false, 1],
    [1, true, 0],
  ]);
  const view = (side: string) => must(must(list[0]).views.find((v) => v.side === side)).sectionId;

  const drawings = () =>
    c.ai.call<{ drawings: { id: string; source: { id: string }; rotation?: number }[] }>('sheet.drawings', {
      sheetId,
    }).drawings;
  const plan = must(drawings().find((d) => d.source.id === view('top')));
  call('sheet.rotateDrawing', { sheetId, drawingId: plan.id, rotation: 90 });
  call('sheet.setFrame', { sheetIds: [sheetId], visible: false });
  expect(
    drawings()
      .map((d) => d.rotation ?? 0)
      .sort(),
  ).toEqual([0, 0, 0, 90]);

  call('view.setHiddenParts', { viewId: view('front'), elementIds: [id], shown: false });
  const side = (edge: string) => ({ kind: 'side', elementId: id, side: edge });
  const [dimId] = call('sectionDim.create', { sectionId: view('front'), a: side('left'), b: side('right'), offset: -200 }); // prettier-ignore
  call('sectionDim.update', { dimId, textShift: 250 });
  const [label] = call('draft.create', {
    sectionId: view('front'),
    shape: { kind: 'label', text: 'dub', elbow: { x: 1200, y: 1500 }, tip: { x: 400, y: 1200 } },
  });
  call('draft.addLeader', { draftId: label, point: { x: 600, y: 900 } });
  call('selection.delete', { cabinetIds: [id] });
  expect(c.ai.call<Row[]>('pieceDrawing.list', {})).toEqual([]);
});

it(`AI scénář: VK2712-1: výkres kuchyňské linky má společné řady kót, jednu z nich smaže a vrátí`, () => {
  const c = start();
  const call = (name: string, p: object) => c.ai.call<string[]>(name, p);
  const [targetId] = call('assembly.createRow', {
    ...{ kind: 'kitchen', storeyId: c.storeyId, point: { x: 500, y: 500 }, width: 2400 },
  });
  call('pieceDrawing.create', { targetId, sides: ['front'] });
  const sectionId = must(must(c.ai.call<Row[]>('pieceDrawing.list', { targetId })[0]).views[0]).sectionId;
  const dims = () =>
    c.ai.call<{ cabinetId: string; key: string; value: number; text: string | null }[]>('cabinet.autoDims', { sectionId }); // prettier-ignore
  const before = dims();
  expect(before.filter((d) => d.text === '2×18')).toHaveLength(3);
  const total = must(before.find((d) => d.value === 2400));
  call('cabinet.hideAutoDims', { cabinetId: total.cabinetId, keys: [total.key] });
  expect(dims()).toHaveLength(before.length - 1);
  call('cabinet.resetAutoDims', { cabinetId: total.cabinetId });
  expect(dims()).toEqual(before);
  expect(() => c.ai.call('cabinet.autoDims', { sectionId: 'neni' })).toThrow(/neexistuje/);
  expect(() => c.ai.call('cabinet.autoDims', {})).toThrow(/Zadej/);
});

it(`AI scénář: připomínka 2026-12-27: pohledy skříně z Projektu do Pohledů a vybrané z nich na list`, () => {
  const c = start();
  const call = (name: string, p: object) => c.ai.call<string[]>(name, p);
  const [targetId] = call('cabinet.create', {
    ...{ storeyId: c.storeyId, point: { x: 1000, y: 1000 }, width: 900, height: 2000, depth: 500 },
  });
  const [id] = call('pieceDrawing.create', { targetId });
  const row = () => must(c.ai.call<Row[]>('pieceDrawing.list', { targetId })[0]);
  expect(row().inViewIds).toEqual([]);
  call('organizer.addView', { source: { kind: 'pieceDrawing', id } });
  expect(row().inViewIds).toEqual(row().views.map((v) => v.sectionId));
  const top = must(row().views.find((v) => v.side === 'top')).sectionId;
  call('organizer.removeView', { source: { kind: 'section', id: top } });
  const { views } = c.ai.call<{ views: { id: string; piece?: { short: string } }[] }>('sheet.list', {});
  expect(views.map((v) => v.piece?.short)).toEqual(['čelo', 'zleva', 'svislý řez A']);
  const [sheetId] = call('pieceDrawing.place', { drawingId: id, viewIds: row().inViewIds });
  expect(row().sheetIds).toEqual([sheetId]);
  expect(row().inViewIds).not.toContain(top);
});

it(`AI scénář: připomínka 2026-12-27: řez skříně posune a otočí v editoru, výkres kusu ho převezme a otočí se zvlášť`, () => {
  const c = start();
  const call = (name: string, p: object) => c.ai.call<string[]>(name, p);
  const [cabinetId] = call('cabinet.create', {
    ...{ storeyId: c.storeyId, point: { x: 1000, y: 1000 }, width: 1800, height: 2200, depth: 600 },
  });
  const cab = () =>
    must(c.ai.call<{ editorCut: number; editorLook: string }[]>('cabinet.list', { cabinetId })[0]);
  expect(cab().editorLook).toBe('left');
  call('cabinet.setEditorCut', { cabinetId, at: 1200 });
  call('cabinet.setEditorCut', { cabinetId, look: 'right' });
  expect(cab()).toMatchObject({ editorCut: 1200, editorLook: 'right' });

  const [drawingId] = call('pieceDrawing.create', { targetId: cabinetId });
  type Cut = { sectionId: string; side: string; at: number | null; look: string | null };
  const cut = (side: string) => {
    const row = must(c.ai.call<{ views: Cut[] }[]>('pieceDrawing.list', { targetId: cabinetId })[0]);
    return must(row.views.find((v) => v.side === side));
  };
  expect(cut('section')).toMatchObject({ at: 1200, look: 'right' });
  expect(cut('front').look).toBeNull();
  call('pieceDrawing.setCut', { sectionId: cut('section').sectionId, look: 'left', at: 700 });
  expect(cut('section')).toMatchObject({ at: 700, look: 'left' });
  call('pieceDrawing.addView', { drawingId, side: 'sectionLong', look: 'front' });
  expect(cut('sectionLong')).toMatchObject({ at: null, look: 'front' });
  call('pieceDrawing.addView', { drawingId, side: 'sectionPlan' });
  expect(cut('sectionPlan').look).toBe('down');
  expect(() => call('pieceDrawing.setCut', { sectionId: cut('sectionPlan').sectionId, look: 'back' })).toThrow(/dolů/); // prettier-ignore
});
