// Nálezy kontroly rozdílu A1 (navrh-atyp-nabytek-2 kap. 3.4): řídicí kóta drží fyzické hrany dílců i po
// zrcadlení skříně, rozdělení dílce a přetažení bodu; nulová délka a kóta ke zmizelému dílci se odmítnou.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { cabinetSetDimValue } from '../commands/cabinet/dim-value.ts';
import type { CommandContext } from '../commands/types.ts';
import { fixture } from '../testing/fixture.ts';
import { dimSegments } from './dim-anchors.ts';
import type { Board, Cabinet } from './types.ts';

const P = 'kontrola rozdílu A1 / navrh-atyp-nabytek-2 3.4';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600 },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const shelf = (x: number, z: number) => {
    f.run('cabinet.addBoard', {
      cabinetId: cid,
      role: 'shelfFixed',
      orientation: 'flat',
      ...{ x, y: 0, z, length: 300, width: 500 },
    });
    return (c().boards.at(-1) as Board).id;
  };
  /** Vodorovná řetězová kóta čela s body x na výšce z, ukotvená k dílcům. */
  const chain = (xs: number[], z: number) => {
    const [d] = f.run('cabinet.addDim', {
      cabinetId: cid,
      view: 'front',
      points: xs.map((x) => vec(x, z)),
      offset: 300,
      attach: true,
    });
    return d as string;
  };
  const segs = (d: string) =>
    dimSegments(
      c(),
      c().dims!.find((x) => x.id === d)!,
    )!;
  return { f, id: cid, c, shelf, chain, segs };
}

describe(P, () => {
  it(`${P}: zrcadlení skříně – kóta měří tytéž hrany a zámek zůstane u téže dvojice dílců`, () => {
    const { f, id, shelf, chain, segs } = cab();
    shelf(100, 800);
    shelf(500, 800);
    const d = chain([100, 400, 500], 809);
    f.run('cabinet.lockDim', { cabinetId: id, dimId: d, segment: 0, locked: true });
    expect(segs(d).map((s) => [s.value, s.locked])).toEqual([
      [300, true],
      [100, false],
    ]);
    f.run('selection.transform', { cabinetIds: [id], mirror: { a: vec(5000, -9), b: vec(5000, 9) } });
    expect(segs(d).map((s) => [s.value, s.locked])).toEqual([
      [100, false],
      [300, true],
    ]);
  });

  it(`${P}: rozdělení dílce – kóta k jeho vzdálenější hraně přejde na druhou polovinu`, () => {
    const { f, id, c, shelf, chain, segs } = cab();
    const s = shelf(100, 800);
    const d = chain([100, 400], 809);
    expect(segs(d)[0]!.value).toBe(300);
    const [two] = f.run('cabinet.splitBoard', { cabinetId: id, boardId: s, axis: 'x', at: 250 });
    expect(segs(d)[0]!.value).toBe(300);
    expect(c().dims![0]!.anchors?.[1]?.board).toBe(two);
  });

  it(`${P}: přetažení bodu přes sousední změní pořadí úseků – zámky se zruší`, () => {
    const { f, id, c, shelf, chain } = cab();
    shelf(100, 800);
    shelf(500, 800);
    const d = chain([100, 400, 500], 809);
    f.run('cabinet.lockDim', { cabinetId: id, dimId: d, segment: 0, locked: true });
    f.run('cabinet.setDim', {
      cabinetId: id,
      dimId: d,
      points: [vec(100, 809), vec(600, 809), vec(500, 809)],
    });
    expect(c().dims![0]!.locked).toBeUndefined();
  });

  it(`${P}: přepis délky na 0 i kóta ke zmizelému dílci skončí srozumitelnou chybou`, () => {
    const { f, id, c, shelf, chain } = cab();
    const s = shelf(100, 800);
    const d = chain([18, 100], 809);
    const value = (v: number) => f.run('cabinet.setDimValue', { cabinetId: id, dimId: d, value: v, move: s });
    expect(() => value(0)).toThrow(/aspoň 1 mm/);
    const gone: Cabinet = { ...c(), boards: c().boards.filter((b) => b.id !== s) };
    const m = { ...f.model, cabinets: { ...f.model.cabinets, [id]: gone } };
    const ctx = { newId: () => 'x', variant: {} } as unknown as CommandContext;
    expect(() => cabinetSetDimValue.run(m, { cabinetId: id, dimId: d, value: 200 }, ctx)).toThrow(
      /dílec, který už ve skříni není/,
    );
  });
});
