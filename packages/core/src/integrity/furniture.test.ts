// Celistvost a úklid nábytku – nálezy z fronty (docs/fronta-nalezu-2.md, 27. 12. 2026).
import { describe, expect, it } from 'vitest';
import { parseProject, serializeProject } from '../persistence/project-file.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { checkIntegrity } from './check.ts';

const N = 'fronta-nalezu-2';
const box = { width: 600, height: 800, depth: 500, shelves: 1 };

function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...box }) as [string];
  const c = () => f.model.cabinets[id] as Cabinet;
  const path = [
    { x: 0, y: 0, z: 0 },
    { x: 600, y: 0, z: 0 },
  ];
  f.run('cabinet.addBentBoard', { cabinetId: id, path, z: 0, height: 400, thickness: 18, name: 'čelo' });
  f.run('cabinet.addSlats', { cabinetId: id, host: { kind: 'path', path }, height: 400 });
  return { f, id, c };
}
const withCabinet = (m: Model, c: Cabinet): Model => ({ ...m, cabinets: { ...m.cabinets, [c.id]: c } });
const fields = (m: Model) => checkIntegrity(m).map((i) => `${i.severity} ${i.field}`);

describe(N, () => {
  it(`${N} A3d-3: tělo typu skříně hlásí chybějící materiál ohýbané desky a profil lamel`, () => {
    const { f, id } = scene();
    const [typeId] = f.run('cabinetType.save', { cabinetId: id, name: 'Pult' }) as [string];
    expect(fields(f.model)).toEqual([]);
    const t = f.model.cabinetTypes[typeId]!;
    const body = {
      ...t.body,
      bentBoards: t.body.bentBoards!.map((b) => ({ ...b, materialId: 'chybí' })),
      slatClads: t.body.slatClads!.map((s) => ({ ...s, profileId: 'chybí' })),
    };
    const m = { ...f.model, cabinetTypes: { ...f.model.cabinetTypes, [typeId]: { ...t, body } } };
    expect(fields(m)).toEqual(['error body.bentBoards[0].materialId', 'error body.slatClads[0].profileId']);
  });

  it(`${N} A3d-4: ztracený dílec dráhy a hostitel lamel jsou v kontrole modelu jako varování`, () => {
    const { f, c } = scene();
    const follow = { boardId: 'd99', from: 0, to: 0, offset: 0 };
    const m = withCabinet(f.model, {
      ...c(),
      bentBoards: c().bentBoards!.map((b) => ({ ...b, follow })),
      slatClads: c().slatClads!.map((s) => ({ ...s, host: { kind: 'bent' as const, id: 'o99' } })),
    });
    expect(fields(m)).toEqual(['warning bentBoards[0].follow.boardId', 'warning slatClads[0].host.id']);
  });

  it(`${N} PR-J1-1: kus na dílci, který ve skříni není, hlásí varování`, () => {
    const { f, id, c } = scene();
    const top = [...c().boards].filter((b) => b.orientation === 'flat').sort((a, b) => b.z - a.z)[0]!;
    const mount = { kind: 'face', side: 'top', host: { board: [id, top.id] }, u: 300, v: 250 };
    const [itemId] = f.run('item.place', { template: 'cushionPanel', mount }) as [string];
    expect(fields(f.model)).toEqual([]);
    const it = f.model.items[itemId]!;
    const lost = { ...it, mount: { ...it.mount, host: { board: [id, 'd99'] } } } as typeof it;
    expect(fields({ ...f.model, items: { [itemId]: lost } })).toEqual(['warning mount.host.board[1]']);
  });

  it(`${N} A3b-3: kresba dráhy a obrysu po smazaném dílci se z projektu při načtení uklidí`, () => {
    const { f, id, c } = scene();
    const [part] = f.run('cabinet.addProfilePart', {
      ...{ cabinetId: id, template: 'sokl-tvarovany', sides: ['front'], z: 0 },
    }) as [string];
    f.run('cabinet.editProfilePath', { cabinetId: id, partId: part });
    const shelf = c().boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.editBoardOutline', { cabinetId: id, boardId: shelf.id });
    const load = () => {
      const r = parseProject(serializeProject(f.model));
      if (!r.ok) throw new Error(r.error);
      return r.model;
    };
    const work = () =>
      Object.values(load().blocks).filter((b) => ['boardOutline', 'profilePath'].includes(b.purpose ?? ''));
    expect(work()).toHaveLength(2);
    f.run('cabinet.deleteProfilePart', { cabinetId: id, partId: part });
    f.run('cabinet.deleteBoards', { cabinetId: id, boardIds: [shelf.id] });
    expect(work()).toEqual([]);
    const { blocks, drafts } = load();
    expect(Object.values(drafts).filter((d) => d.owner.kind === 'block' && !blocks[d.owner.blockId])).toEqual(
      [],
    );
  });
});
