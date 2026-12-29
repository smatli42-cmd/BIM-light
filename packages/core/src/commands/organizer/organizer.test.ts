// Hromadné úpravy vybraných řádků Obsahu (navrh-obsah 2.7, OB4): jeden příkaz = jeden krok Zpět, stejný výsledek jako
// po jednom, co druh neumí, se vynechá. Na ukázce obsah-dlouhy (vymyšlený dům).
import { beforeEach, describe, expect, it } from 'vitest';
import { sequentialIds, type Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import type { Model } from '../../model/types.ts';
import { buildSample } from '../../samples/build.ts';
import { OBSAH_DLOUHY_SCENE } from '../../samples/scenes-obsah-dlouhy.ts';
import { crowded } from '../../sheet/layout.ts';
import { sheetName } from '../../sheet/fields.ts';
import { organizerViews } from '../../sheet/views.ts';
import { viewFolderNamed } from '../../view-folder/edit.ts';
import { viewFolderOf, viewsInList } from '../../view-folder/folders.ts';
import { createCoreRegistry } from '../all.ts';
import { Editor } from '../editor.ts';

const T = 'navrh-obsah 2.7 / OB4';
const base = buildSample(OBSAH_DLOUHY_SCENE, sequentialIds());

let e: Editor;
beforeEach(() => {
  let n = 0;
  e = new Editor(base, { registry: createCoreRegistry(), newId: () => `new-${++n}` });
});
const run = (name: string, p: unknown): readonly Id[] => {
  const r = e.execute(name, p);
  if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  expect(checkIntegrity(e.model)).toEqual(checkIntegrity(base));
  return r.created;
};
/** Jedno Zpět vrátí všechno. */
const undoes = () => {
  e.undo();
  expect(e.model).toBe(base);
};
const byName = <X extends { name: string }>(rec: Readonly<Record<Id, X>>, name: string): X => {
  const x = Object.values(rec).find((r) => r.name === name);
  if (!x) throw new Error(`Chybí ${name}`);
  return x;
};
const view = (m: Model, start: string) => {
  const v = organizerViews(m).find((x) => x.name.startsWith(start));
  if (!v) throw new Error(`Chybí pohled ${start}`);
  return { kind: v.kind as 'view', id: v.id };
};
const piece = (mark: string) =>
  Object.values(base.sections)
    .filter((s) => s.piece && s.name.startsWith(`${mark} `))
    .map((s) => ({ kind: 'section' as const, id: s.id }));

describe(`${T}: zařadit vybrané do Pohledů`, () => {
  it(`${T}: podlaží, řezy kusu a 3D se zařadí najednou, co tam je, se nezdvojí`, () => {
    const lavice = piece('N03');
    const storey = byName(base.storeys, '2.NP');
    const have = view(base, 'N01');
    const before = viewsInList(base).length;
    run('organizer.addViews', { sources: [{ kind: 'storey', id: storey.id }, ...lavice, have] });
    expect(viewsInList(e.model)).toHaveLength(before + 1 + lavice.length);
    undoes();
  });

  it(`${T}: do zvolené složky jdou v pořadí výběru, i podlaží`, () => {
    const folder = viewFolderNamed(base, 'Pro stavební úřad');
    const [a, b] = piece('N03');
    const [saved] = run('organizer.addViews', {
      sources: [b, { kind: 'storey', id: byName(base.storeys, '1.NP').id }, a],
      viewFolderId: folder?.id,
    });
    expect(e.model.viewFolders[folder?.id ?? '']?.items.map((r) => r.id)).toEqual([b?.id, saved, a?.id]);
    undoes();
    expect(e.execute('organizer.addViews', { sources: [a], viewFolderId: 'neni' }).ok).toBe(false);
  });
});

describe(`${T}: umístit vybrané na výkres`, () => {
  it(`${T}: nový výkres má všechny kresby, nic se nepřekrývá a pohledy jsou v Pohledech`, () => {
    const sources = [
      ...piece('N03'),
      { kind: 'storey', id: byName(base.storeys, '1.NP').id },
      view(base, 'Půdorys 2.NP'),
      { kind: 'schedule', id: Object.keys(base.schedules)[0] },
    ];
    const [sheetId = ''] = run('organizer.placeViews', { sources });
    const sheet = e.model.sheets[sheetId];
    expect(sheet?.drawings).toHaveLength(sources.length);
    expect(sheet && crowded(e.model, sheet, new Set(sheet.drawings.map((d) => d.id)))).toBe(false);
    expect(piece('N03').every((r) => viewFolderOf(e.model, r))).toBe(true);
    undoes();
  });

  it(`${T}: jen pohledy jednoho kusu dají stejný list jako Všechny pohledy na výkres`, () => {
    const sources = piece('N03');
    const [sheetId = ''] = run('organizer.placeViews', { sources });
    const mine = e.model.sheets[sheetId];
    expect(mine && sheetName(e.model, mine)).toBe('N03 Jídelní lavice');
    e.undo();
    const drawingId = base.sections[sources[0]?.id ?? '']?.piece?.drawingId;
    const [other = ''] = run('pieceDrawing.place', { drawingId, viewIds: sources.map((s) => s.id) });
    expect(mine?.format).toEqual(e.model.sheets[other]?.format);
    expect(mine?.drawings.map((d) => d.at)).toEqual(e.model.sheets[other]?.drawings.map((d) => d.at));
  });

  it(`${T}: jediný pohled kusu založí stejný list jako sheet.place; co se nevejde, řekne`, () => {
    const [one] = piece('N03');
    const last = () => Object.values(e.model.sheets).at(-1);
    run('organizer.placeViews', { sources: [one] });
    const made = last();
    e.undo();
    run('sheet.place', { source: one });
    const same = last();
    expect([made?.name, made?.format]).toEqual([same?.name, same?.format]);
    e.undo();
    const views = organizerViews(base).filter((v) => v.kind === 'view');
    run('organizer.updateViews', { views: views.map((v) => ({ kind: v.kind, id: v.id })), scale: 5 });
    const r = e.execute('organizer.placeViews', { sources: views.map((v) => ({ kind: v.kind, id: v.id })) });
    expect(r.ok && r.notes?.join()).toContain('není dost místa');
  });

  it('zkušební stavby 5-15: jediná kresba větší než A3 dostane formát, na který se vejde', () => {
    const view = organizerViews(base).find((v) => v.kind === 'view');
    const source = { kind: 'view', id: view?.id ?? '' };
    run('organizer.updateViews', { views: [source], scale: 25 });
    const r = e.execute('organizer.placeViews', { sources: [source] });
    expect(r.ok && r.notes).toBeUndefined();
    expect(Object.values(e.model.sheets).at(-1)?.format.key).toMatch(/^A[0-2]$/);
  });

  it(`${T}: na existující výkres se doplní jen to, co na něm není; když tam je všechno, odmítne`, () => {
    const plan = view(base, 'Půdorys 2.NP');
    const cut = view(base, 'Řez');
    const [sheetId = ''] = run('sheet.create', { name: 'Zkušební' });
    run('sheet.place', { sheetId, source: plan });
    run('organizer.placeViews', { sheetId, sources: [plan, cut] });
    expect(e.model.sheets[sheetId]?.drawings.map((d) => d.source.id)).toEqual([plan.id, cut.id]);
    expect(e.execute('organizer.placeViews', { sheetId, sources: [plan, cut] }).ok).toBe(false);
  });
});

describe(`${T}: měřítko, sada a zámek`, () => {
  it(`${T}: měřítko i sada platí pro půdorys, řez i výkres obkladu, perspektiva měřítko nemá`, () => {
    const room = Object.values(base.roomElevations).find((x) => x.inViews);
    const [cam = ''] = run('view3d.create', { name: 'Perspektiva' });
    run('view3d.setCamera', { viewId: cam, direction: 'south-east', projection: 'perspective' });
    const mark = e.model;
    const plan = view(base, 'Půdorys 2.NP');
    const cut = view(base, 'Řez');
    const obklad = { kind: 'roomElevation', id: room?.id ?? '' };
    const views = [plan, cut, obklad, { kind: 'view3d', id: cam }];
    run('organizer.updateViews', { views, scale: 25 });
    const m = e.model;
    expect([m.views[plan.id], m.sections[cut.id], m.roomElevations[obklad.id]].map((x) => x?.scale)).toEqual([
      25, 25, 25,
    ]);
    expect(m.views3d[cam]).toBe(mark.views3d[cam]);
    const styleId = byName(base.display.styles, 'Elektro').id;
    run('organizer.updateViews', { views, styleId });
    expect(
      [e.model.views[plan.id], e.model.sections[cut.id], e.model.views3d[cam]].map((x) => x?.styleId),
    ).toEqual([styleId, styleId, styleId]);
    e.undo();
    e.undo();
    expect(e.model).toBe(mark);
  });

  it(`${T}: zamknout jde jen půdorysy; samotné řezy příkaz odmítne`, () => {
    const [plan, cut] = [view(base, 'Půdorys 2.NP'), view(base, 'Řez')];
    run('organizer.updateViews', { views: [plan, cut], reset: true, locked: true });
    expect(e.model.views[plan.id]?.locked).toBe(true);
    undoes();
    expect(e.execute('organizer.updateViews', { views: [cut], locked: true }).ok).toBe(false);
    expect(e.execute('organizer.updateViews', { views: [cut] }).ok).toBe(false);
  });
});

describe(`${T}: odebrat a smazat`, () => {
  it(`${T}: odebraný řez v projektu zůstane, uložený půdorys zmizí`, () => {
    const [plan, cut] = [view(base, 'Půdorys 2.NP'), view(base, 'Řez')];
    run('organizer.removeViews', { views: [plan, cut] });
    expect(e.model.views[plan.id]).toBeUndefined();
    expect(e.model.sections[cut.id]?.inViews).toBe(false);
    undoes();
  });

  it(`${T}: smaže pohled i jeho legendu vybrané najednou`, () => {
    const v = view(base, 'Půdorys 1.NP');
    const [legend = ''] = run('schedule.create', {
      name: 'Legenda',
      source: 'site-legend',
      filter: { viewId: v.id },
    });
    const sources = [v, { kind: 'schedule', id: legend }];
    run('organizer.deleteViews', { sources });
    expect([e.model.views[v.id], e.model.schedules[legend]]).toEqual([undefined, undefined]);
  });

  it(`${T}: smaže řez, výkres obkladu i výkaz najednou; neznámé id nesmaže nic`, () => {
    const sources = [
      view(base, 'Řez'),
      { kind: 'roomElevation', id: Object.keys(base.roomElevations)[0] },
      { kind: 'schedule', id: Object.keys(base.schedules)[0] },
    ];
    expect(
      e.execute('organizer.deleteViews', { sources: [...sources, { kind: 'section', id: 'x' }] }).ok,
    ).toBe(false);
    expect(e.model).toBe(base);
    run('organizer.deleteViews', { sources });
    expect(e.model.sections[sources[0]?.id ?? '']).toBeUndefined();
    expect(Object.keys(e.model.schedules)).toHaveLength(Object.keys(base.schedules).length - 1);
    undoes();
  });
});
