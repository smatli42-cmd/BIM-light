// AI scénář – šatní tyče a nezávislá čela (navrh-atyp-nabytek-2 kap. 5 A2, příklad 7): jen JSON voláními
// šatna se dvěma pevnými tyčemi a výsuvnou (cabinet.setRails, dotaz cabinet.spaces › rails), kóta k ose tyče
// a její přepis, nezávislá čela (setFrontsIndependent, splitFront, setFront, setFrontSize) a dotaz
// cabinet.fronts s hláškami nesouladu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 A2';

interface Rail {
  id: string;
  kind: string;
  z: number;
  floor: number;
  length: number;
}
interface Fronts {
  independent: boolean;
  cells: { path: number[]; front: string; width: number; hinge: string | null }[];
  problems: string[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} příklad 7 / šatna: tyče 1 000 a 2 000 nad podlahou, výsuvná, kóta k ose`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 1200 },
        ...{ width: 1054, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 1 },
      })[0],
    );
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    c.ai.call('cabinet.setRails', {
      cabinetId: id,
      path: [0],
      rails: [
        { kind: 'fixed', floor: 1000 },
        { kind: 'fixed', floor: 2000 },
      ],
    });
    c.ai.call('cabinet.setRails', { cabinetId: id, path: [1], rails: [{ kind: 'pullout' }] });
    const rails = (i: number) =>
      must(c.ai.call<{ spaces: { rails: Rail[] }[] }>('cabinet.spaces', { cabinetId: id }).spaces[i]).rails;
    expect(rails(0).map((r) => r.floor)).toEqual([1000, 2000]);
    expect(rails(1)).toMatchObject([{ kind: 'pullout', length: 450 }]);
    // Řídicí kóta od spodku skříně k ose horní tyče, přepis 2 000 → 1 900 posune tyč.
    const [dimId] = c.ai.call<string[]>('cabinet.addDim', {
      cabinetId: id,
      view: 'front',
      points: [
        { x: 200, y: 0 },
        { x: 200, y: 2000 },
      ],
      offset: -200,
      anchors: [null, { board: 'rail:0:t2', edge: 'z0', axis: true }],
    });
    c.ai.call('cabinet.setDimValue', { cabinetId: id, dimId: must(dimId), value: 1900, move: 'rail:0:t2' });
    expect(rails(0).map((r) => r.floor)).toEqual([1000, 1900]);
    const kit = must(c.ai.call<{ fittings: { name: string }[] }[]>('cabinet.parts', { cabinetId: id })[0]);
    expect(kit.fittings.map((x) => x.name)).toContain('Výsuvná šatní tyč, délka 450 mm');
  });

  it(`${P} příklad 7 / nezávislá čela: 3 dvířka přes dvě přihrádky, hláška, zásuvky dole`, () => {
    const c = start();
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        storeyId: c.storeyId,
        point: { x: 0, y: 0 },
        ...{ width: 1054, height: 2000, depth: 600, plinth: 0, shelves: 2, doors: 1 },
      })[0],
    );
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    c.ai.call('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: 600 });
    const fronts = () => c.ai.call<Fronts>('cabinet.fronts', { cabinetId: id });
    expect(fronts().independent).toBe(false);
    c.ai.call('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    expect(fronts().cells).toHaveLength(2);
    c.ai.call('cabinet.mergeFront', { cabinetId: id, path: [0] });
    c.ai.call('cabinet.splitFront', { cabinetId: id, path: [], dir: 'cols', count: 3 });
    const f = fronts();
    expect(f.cells.map((x) => Math.round(x.width))).toEqual([349, 349, 349]);
    expect(f.problems.some((x) => x.includes('pant na příčce chybí'))).toBe(true);
    c.ai.call('cabinet.setFront', { cabinetId: id, path: [2], hinge: 'right' });
    c.ai.call('cabinet.setFrontSize', { cabinetId: id, path: [0], size: 600 });
    expect(Math.round(must(fronts().cells[0]).width)).toBe(600);
    expect(must(fronts().cells[2]).hinge).toBe('right');
  });
});
