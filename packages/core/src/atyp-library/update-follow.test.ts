// Aktualizovat z knihovny a navázané anotace (A5b 6, kontrola rozdílu 2026-12-19): kóty k dílcům, které
// zůstaly, zůstanou; ke zmizelým zaniknou jako u smazání (followAll); řezy výkresu sestavy patří starým
// kusům a zaniknou s nimi.
import { pieceViewIds } from '../piece-drawing/names.ts';
import { describe, expect, it } from 'vitest';
import { errors, project, type Project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { entryObject } from './file.ts';
import { AtypLibraryStore } from './store.ts';
import type { AtypEntry, AtypKind } from './types.ts';

const N = 'navrh-atyp-nabytek-2 3.13 / A5b 6';
const asJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const lib = () => new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-19T10:00:00Z')));

async function save(p: Project, store: AtypLibraryStore, id: Id, name: string, replaceId?: string) {
  const r = asJson(p.query<{ kind: AtypKind; package: AtypEntry['package'] }>('atypLibrary.pack', { id }));
  const e = await store.save(r.package, { name, kind: r.kind, ...(replaceId && { replaceId }) });
  p.run('atypLibrary.save', { id, itemId: e.id, name: e.name, version: e.version });
  return asJson(entryObject(e));
}

const box = (p: Project, x: number) =>
  p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: { x, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
  })[0] as Id;

/** Kóta k horní hraně stropu skříně v pohledu zepředu. */
function topDim(p: Project, cabinetId: Id): Id {
  const c = p.model.cabinets[cabinetId]!;
  const top = c.boards.filter((b) => b.role === 'carcass').reduce((a, b) => (b.z > a.z ? b : a));
  const [sid] = p.run('section.create', {
    start: { x: c.position.x - 2000, y: -3000 },
    end: { x: c.position.x + 2000, y: -3000 },
    direction: 'left',
    kind: 'elevation',
  });
  const ref = { kind: 'board', cabinetId, boardId: top.id, edge: 'top' };
  return p.run('levelDim.create', { sectionId: sid, ref, at: 500 })[0] as Id;
}

describe(N, () => {
  it(`${N}: kóta k dílci, který v nové verzi zůstal, zůstane; celistvost bez chyb`, async () => {
    const a = project(0);
    const k = box(a, 0);
    const store = lib();
    const e1 = await save(a, store, k, 'Skříň');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e1, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    const dim = topDim(b, id!);
    a.run('cabinet.setCorpus', { cabinetId: k, height: 900 });
    const e2 = await save(a, store, k, 'Skříň', String(e1['id']));
    b.run('atypLibrary.update', { id, entry: e2 });
    // Strop zůstal (id dílců jsou uvnitř skříně stálé) – kóta zůstane a ukazuje na nový strop.
    expect(b.model.levelDims[dim]).toBeDefined();
    expect(errors(b.model)).toEqual([]);
  });

  it(`${N}: výkres kusu sestavy i jeho části s kótou přejde na novou verzi; celistvost bez chyb`, async () => {
    const a = project(0);
    const ids = [box(a, 0), box(a, 600)];
    const [aid] = a.run('assembly.create', { memberIds: ids, name: 'Linka' });
    const store = lib();
    const e1 = await save(a, store, aid!, 'Linka');
    const b = project(1);
    const [bid] = b.run('atypLibrary.place', { entry: e1, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    b.run('pieceDrawing.create', { targetId: bid });
    const first = b.model.furnitureAssemblies[bid!]!.memberIds[0]!;
    b.run('pieceDrawing.create', { targetId: bid, parts: [{ id: first }] });
    const front = pieceViewIds(b.model, bid!).front;
    const side = (edge: string) => ({ kind: 'side', elementId: first, side: edge });
    const [dim] = b.run('sectionDim.create', {
      sectionId: front,
      a: side('left'),
      b: side('right'),
      offset: -300,
    });
    const e2 = await save(a, store, aid!, 'Linka', String(e1['id']));
    b.run('atypLibrary.update', { id: bid, entry: e2 });
    expect(b.model.cabinets[first]).toBeUndefined();
    expect(Object.values(b.model.pieceDrawings)).toHaveLength(2);
    expect(b.model.sectionDims[dim!]).toBeDefined();
    expect(errors(b.model)).toEqual([]);
  });

  it(`${N}: položku stolu nelze použít na skříň (druh musí sedět)`, async () => {
    const a = project(0);
    const k = box(a, 0);
    const [t] = a.run('cabinet.createTable', {
      storeyId: a.storeyId,
      point: { x: 3000, y: 0 },
      width: 1200,
      height: 750,
      shape: 'round',
      base: 'pedestal',
    });
    const store = lib();
    const table = await save(a, store, t!, 'Stůl');
    expect(() => a.run('atypLibrary.update', { id: k, entry: table })).toThrow(/jiného druhu/);
  });
});
