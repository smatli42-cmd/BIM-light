// Otisk kopie z knihovny u skříní na nožkách (docs/maketa-moje-atypy.md bod 9, A5b-2; docs/navrh-nozky.md):
// změna nožek = „Upraveno v projektu“, dopočet společné lišty podle okolí (roh, stěna) ne.
import { describe, expect, it } from 'vitest';
import { errors, project, type Project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
import { entryObject } from './file.ts';
import { isEdited } from './link-state.ts';
import { AtypLibraryStore } from './store.ts';
import type { AtypEntry, AtypKind } from './types.ts';

const N = 'maketa-moje-atypy 9 / A5b-2 / nožky';
const asJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

async function save(p: Project, id: Id, name: string) {
  const store = new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-22T10:00:00Z')));
  const r = asJson(p.query<{ kind: AtypKind; package: AtypEntry['package'] }>('atypLibrary.pack', { id }));
  const e = await store.save(r.package, { name, kind: r.kind });
  p.run('atypLibrary.save', { id, itemId: e.id, name: e.name, version: e.version });
  return asJson(entryObject(e));
}

const cab = (p: Project, x: number, y = 0, extra: Record<string, unknown> = {}) =>
  p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: { x, y },
    ...{ width: 600, height: 870, depth: 560, plinth: 100, doors: 1, plinthStyle: 'legs', ...extra },
  })[0] as Id;

/** Řada skříněk na nožkách se společnou soklovou lištou. */
function line(p: Project, ids: readonly Id[]) {
  const [id] = p.run('assembly.create', { memberIds: ids });
  p.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth', name: 'Soklová lišta' });
  return id as Id;
}
const rail = (p: Project, a: Id) => Object.values(p.model.cabinets).find((c) => c.shared?.assemblyId === a)!;

describe(N, () => {
  it(`${N}: vložená skříň na nožkách je neupravená, změna nožek, lišty i druhu soklu = upravená kopie`, async () => {
    const a = project(0);
    const e = await save(a, cab(a, 0, 0, { legs: { side: 60 } }), 'Spodní');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 500, y: 0 } });
    expect(b.model.cabinets[id!]?.corpus).toMatchObject({ plinthStyle: 'legs', legs: { side: 60 } });
    expect(isEdited(b.model, id!)).toBe(false);
    for (const p of [{ legs: { count: 6 } }, { legs: { setback: 60 } }, { plinthStyle: 'recessed' }]) {
      b.run('cabinet.setCorpus', { cabinetId: id, ...p });
      expect([p, isEdited(b.model, id!)]).toEqual([p, true]);
      b.editor.undo();
    }
    expect(isEdited(b.model, id!)).toBe(false);
    expect(errors(b.model)).toEqual([]);
  });

  it(`${N}: pokos lišty v rohu s jinou linkou ani zeď na konci kopii sestavy neoznačí jako upravenou`, async () => {
    const a = project(0);
    const e = await save(a, line(a, [cab(a, 0), cab(a, 600)]), 'Linka');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    const before = rail(b, id!).boards;
    expect(isEdited(b.model, id!)).toBe(false);
    // Kolmá linka čelem doleva u pravého konce: lišta se zkrátí a dostane pokos.
    const x = 1200 - 560;
    line(b, [cab(b, x, 0, { angle: 270 }), cab(b, x, -600, { angle: 270 })]);
    expect(rail(b, id!).boards.some((q) => q.miter)).toBe(true);
    expect(isEdited(b.model, id!)).toBe(false);
    b.run('wall.chain', {
      storeyId: b.storeyId,
      typeId: b.byName('wallTypes', 'Zdivo 300'),
      points: [
        { x: 0, y: -1000 },
        { x: 0, y: 2000 },
      ],
    });
    // Lišta se dopočte při další změně nábytku: u zdi zmizí vratka.
    cab(b, 9000);
    expect(rail(b, id!).boards.length).toBeLessThan(before.length);
    expect(isEdited(b.model, id!)).toBe(false);
  });

  it(`${N}: zapuštění společné lišty, materiál lišty a nožky kusu kopii sestavy označí jako upravenou`, async () => {
    const a = project(0);
    const e = await save(a, line(a, [cab(a, 0), cab(a, 600)]), 'Linka');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', { entry: e, storeyId: b.storeyId, point: { x: 0, y: 0 } });
    const part = rail(b, id!);
    const steps: [string, Record<string, unknown>][] = [
      ['assembly.updateSharedPart', { id: part.id, overhang: 60 }],
      ['cabinet.setRole', { cabinetId: part.id, role: 'plinth', decor: 'nerez' }],
      [
        'cabinet.setCorpus',
        { cabinetId: b.model.furnitureAssemblies[id!]!.memberIds[0], legs: { count: 6 } },
      ],
    ];
    for (const [name, p] of steps) {
      b.run(name, p);
      expect([name, isEdited(b.model, id!)]).toEqual([name, true]);
      b.editor.undo();
    }
    expect(isEdited(b.model, id!)).toBe(false);
  });
});
