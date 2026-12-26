// Čalounění patří ke kusu nebo sestavě, na které drží (docs/STAV-nabytek-menu.md, E2; pokyn uživatele 26. 12. 2026
// „Čalounění chci přidávat v editoru nábytku, je to stejné jako u pracovní desky“).
import { describe, expect, it } from 'vitest';
import { errors, lib, project, save, type Project } from '../atyp-library/revize-testing.ts';
import { checkIntegrity } from '../integrity/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { board, boxIn, cabinet, panel } from '../testing/panel.ts';
import { faceEdges } from './face-edges.ts';
import { isFurniturePart, itemsOfAssembly } from './furniture-part.ts';
import { faceOf } from './mount-types.ts';

const N = 'STAV-nabytek-menu / Čalounění v editoru';

/** Dvě skříně s mezerou 900: panel na boku, sedák mezi nimi a panel na stěně za levou, v jedné sestavě. */
function nook(f: Project) {
  const make = (x: number) =>
    f.run('cabinet.create', {
      ...{ storeyId: f.storeyId, point: { x, y: 0 }, width: 800, height: 900, depth: 500, plinth: 0 },
      doors: 0,
    })[0] as Id;
  const [a, b] = [make(0), make(1700)];
  const side = f.model.cabinets[a]!.boards.find((x) => x.name === 'bok pravý')!.id;
  const put = (mount: object, params: object = {}) =>
    f.run('item.place', { template: 'cushionPanel', mount, params })[0] as Id;
  const items = [
    put({ kind: 'face', host: { board: [a, side] } }, { width: 300 }),
    put({ kind: 'between', cabinets: [a, b] }, { height: 450 }),
    put({ kind: 'face', host: { behind: a } }, { width: 700, height: 300 }),
  ];
  const [aid] = f.run('assembly.create', { memberIds: [a, b], name: 'Koutek' });
  return { a, b, items, aid: aid as Id };
}

const spots = (f: { model: Project['model'] }, ids: readonly Id[], cab: Id) =>
  ids.map((id) => boxIn(f as never, id, cab));

describe(`${N}: panel patří kusu nebo sestavě`, () => {
  it(`${N} 3: posun sestavy vezme panel na boku, sedák i panel za kusem s sebou`, () => {
    const f = project(0);
    const n = nook(f);
    const was = spots(f, n.items, n.a);
    f.run('selection.move', { cabinetIds: [n.a, n.b], vector: { x: 5000, y: -300, z: 0 } });
    expect(spots(f, n.items, n.a)).toEqual(was);
    f.run('selection.transform', {
      cabinetIds: [n.a, n.b],
      rotate: { center: { x: 0, y: 0 }, angleDeg: 90 },
    });
    expect(spots(f, n.items, n.a)).toEqual(was);
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N} 3: kopie kusů bez vybraných panelů zkopíruje i panely a drží na kopiích`, () => {
    const f = project(0);
    const n = nook(f);
    f.run('selection.copy', { cabinetIds: [n.a, n.b], vectors: [{ x: 0, y: 4000, z: 0 }] });
    const copies = Object.values(f.model.items).filter((it) => !n.items.includes(it.id));
    expect(copies).toHaveLength(3);
    const twin = Object.values(f.model.furnitureAssemblies).find((x) => x.id !== n.aid)!;
    expect(
      itemsOfAssembly(f.model, twin)
        .map((it) => it.id)
        .sort(),
    ).toEqual(copies.map((it) => it.id).sort());
    expect(
      spots(
        f,
        copies.map((it) => it.id),
        twin.memberIds[0]!,
      ),
    ).toEqual(spots(f, n.items, n.a));
  });

  it(`${N} 3: zrcadlená kopie má panely zrcadlově`, () => {
    const f = project(0);
    const n = nook(f);
    f.run('item.update', { itemId: n.items[2], mount: { kind: 'face', edges: { left: 20, bottom: 1000 } } });
    f.run('selection.transform', {
      ...{ cabinetIds: [n.a, n.b], copy: true },
      mirror: { a: { x: 9000, y: 0 }, b: { x: 9000, y: 1000 } },
    });
    const behind = Object.values(f.model.items).filter((it) => {
      const h = faceOf(it)?.host;
      return !!h && 'behind' in h;
    });
    expect(behind).toHaveLength(2);
    const edges = behind.map((it) => faceEdges(f.model, it, faceOf(it)!)!);
    expect(edges[0]!.left).toBeCloseTo(20);
    expect(edges[1]!.right).toBeCloseTo(20);
    expect(edges[1]!.bottom).toBeCloseTo(1000);
  });

  it(`${N} 3: smazaný kus vezme své panely s sebou, sedák až s oběma kusy`, () => {
    const f = project(0);
    const n = nook(f);
    f.run('selection.delete', { cabinetIds: [n.a] });
    expect(Object.keys(f.model.items)).toEqual([n.items[1]]);
    f.run('selection.delete', { cabinetIds: [n.b] });
    expect(f.model.items).toEqual({});
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${N} 3: výpis kusu počítá i panel za ním, assembly.list vrátí díly sestavy`, () => {
    const f = project(0);
    const n = nook(f);
    const rows = f.query<{ panels: { count: number }[] }>('item.upholstery', { cabinetId: n.a });
    expect(rows.panels.reduce((s, x) => s + x.count, 0)).toBe(3);
    const [a] = f.query<{ itemIds: Id[] }[]>('assembly.list', { assemblyId: n.aid });
    expect([...a!.itemIds].sort()).toEqual([...n.items].sort());
  });

  it(`${N} 3: knihovna uloží sestavu i s panely a vloží ji celou do jiného projektu`, async () => {
    const a = project(0);
    const n = nook(a);
    const entry = await save(a, lib(), n.aid, 'Koutek');
    const b = project(1);
    b.run('atypLibrary.place', { entry, storeyId: b.storeyId, point: { x: 9000, y: 9000 }, rotation: 90 });
    const twin = Object.values(b.model.furnitureAssemblies)[0]!;
    expect(itemsOfAssembly(b.model, twin)).toHaveLength(3);
    const first = twin.memberIds[0]!;
    expect(
      spots(
        b,
        itemsOfAssembly(b.model, twin).map((it) => it.id),
        first,
      ),
    ).toEqual(spots(a, n.items, n.a));
    expect(errors(b.model)).toEqual([]);
  });
});

describe(`${N}: jeden kus z knihovny`, () => {
  it(`${N} 3: skříň s panelem na boku a za ní se vloží i otočená s panely na svém místě`, async () => {
    const a = project(0);
    const n = nook(a);
    const own = [n.items[0]!, n.items[2]!];
    const entry = await save(a, lib(), n.a, 'Skříň s panely');
    const b = project(1);
    const [id] = b.run('atypLibrary.place', {
      ...{ entry, storeyId: b.storeyId, point: { x: 3000, y: 2000 }, rotation: 90 },
    });
    const copies = Object.values(b.model.items);
    expect(
      spots(
        b,
        copies.map((it) => it.id),
        id!,
      ),
    ).toEqual(spots(a, own, n.a));
  });
});

describe(`${N}: panel na stěně za kusem`, () => {
  const behindOf = (f: ReturnType<typeof fixture>, gap: number) => {
    const cab = cabinet(f, 0);
    f.line({ x: -1000, y: 500 + gap + 100 }, { x: 5000, y: 500 + gap + 100 });
    const id = panel(f, { kind: 'face', host: { behind: cab } }, { width: 700, height: 400 });
    return { cab, id };
  };

  it(`${N} 5: leží na líci stěny za kusem, 500 nad podlahou, na střed kusu`, () => {
    const f = fixture();
    const { cab, id } = behindOf(f, 40);
    const wall = Object.values(f.model.elements).find((e) => e.category === 'wall')!;
    const box = boxIn(f, id, cab);
    const free = fixture();
    const alone = panel(
      free,
      { kind: 'face', host: { behind: cabinet(free, 0) } },
      { width: 700, height: 400 },
    );
    const back = boxIn(free, alone, Object.keys(free.model.cabinets)[0]!);
    expect([box.x, box.z]).toEqual([
      [50, 750],
      [500, 900],
    ]);
    // Bez stěny drží panel v rovině zad, se stěnou až na jejím líci.
    expect(back.y[1]).toBeCloseTo(500, 0);
    expect(box.y[1]!).toBeGreaterThan(back.y[1]! + 5);
    f.run('selection.move', { cabinetIds: [cab], vector: { x: 300, y: -100, z: 0 } });
    expect(boxIn(f, id, cab).x).toEqual([50, 750]);
    expect(boxIn(f, id, cab).y[1]! - box.y[1]!).toBeCloseTo(100, 0);
    f.run('selection.move', { wallIds: [wall.id], vector: { x: 0, y: 60, z: 0 } });
    expect(boxIn(f, id, cab).y[1]! - box.y[1]!).toBeCloseTo(160, 0);
  });

  it(`${N} 5: panel na stěně bez nábytku (AI) zůstává samostatný a ke kusu nepatří`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const w = f.line({ x: -1000, y: 700 }, { x: 5000, y: 700 });
    const id = panel(f, { kind: 'face', host: { wall: w, face: 'ref' } }, { width: 700, height: 400 });
    expect(isFurniturePart(f.model, f.model.items[id]!)).toBe(false);
    f.run('selection.delete', { cabinetIds: [cab] });
    expect(f.model.items[id]!.mount).toMatchObject({ kind: 'face' });
  });

  it(`${N} 6: kování na desce patří kusu, věc na nábytku ne`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const top = { board: [cab, board(f, cab, 'strop').id] };
    const put = (template: string) =>
      f.run('item.place', { template, mount: { kind: 'face', host: top, u: 400, v: 250 } })[0]!;
    const [cable, oven] = [put('grommet'), put('microwave')];
    expect([cable, oven].map((id) => isFurniturePart(f.model, f.model.items[id]!))).toEqual([true, false]);
  });

  it(`${N} 3: propojené skupiny – kopie skupiny vezme panel, změna obsahu ho v druhé nezdvojí`, () => {
    const f = fixture();
    const cab = cabinet(f, 0);
    const [group] = f.run('group.create', { memberIds: [f.line({ x: 0, y: 900 }, { x: 800, y: 900 }), cab] });
    const host = { board: [cab, board(f, cab, 'bok levý').id] };
    panel(f, { kind: 'face', host }, { width: 300, height: 300 });
    f.run('group.copy', { groupId: group, vector: { x: 4000, y: 0 } });
    const hosts = () => Object.values(f.model.items).map((it) => JSON.stringify(faceOf(it)?.host));
    expect(new Set(hosts()).size).toBe(2);
    f.run('cabinet.setCorpus', { cabinetId: cab, depth: 480 });
    expect(hosts()).toHaveLength(2);
    expect(new Set(hosts()).size).toBe(2);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
