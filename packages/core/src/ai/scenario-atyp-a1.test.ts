// AI scénář – řídicí kóty a Na plochu (navrh-atyp-nabytek-2 kap. 5 A1, příklad 6): jen JSON voláními skříň,
// police přidaná k boku (cabinet.addBoardAt), řídicí kóta (cabinet.addDim attach), přepis čísla
// (cabinet.setDimValue), zámek, rozdělení dílce a kontrola dotazem cabinet.dims.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-nabytek-2 A1';

interface DimsRow {
  dims: {
    id: string;
    segments: {
      value: number;
      locked: boolean;
      from: { board: string } | null;
      to: { board: string } | null;
    }[];
  }[];
}
interface Board {
  id: string;
  role: string;
  orientation: string;
  x: number;
  z: number;
  length: number;
  width: number;
  thickness: number;
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} příklad 6 / police k boku, řídicí kóta 450, zámek, rozdělení boku`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 900 },
        ...{ width: 1000, height: 2000, depth: 600 },
      })[0],
    );
    c.ai.call('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    const boards = () =>
      must(c.ai.call<{ id: string; boards: Board[] }[]>('cabinet.list', { cabinetId: id })[0]).boards;
    const bok = must(
      boards()
        .filter((b) => b.orientation === 'side')
        .sort((a, b) => a.x - b.x)[0],
    );

    // Na plochu › Přidat desku: police od boku k příčce.
    const shelf = must(
      c.ai.call<string[]>('cabinet.addBoardAt', {
        cabinetId: id,
        boardId: bok.id,
        point: { x: bok.x + bok.thickness, y: 200, z: 1000 },
      })[0],
    );
    const s = must(boards().find((b) => b.id === shelf));
    expect(s.role).toBe('shelfFixed');

    // Řídicí kóta od dna k polici (čelo, svislá), přepis čísla posune polici.
    const bottom = must(
      boards().find((b) => b.orientation === 'flat' && b.z === Math.min(...boards().map((x) => x.z))),
    );
    const z0 = bottom.z + bottom.thickness;
    const dimId = must(
      c.ai.call<string[]>('cabinet.addDim', {
        cabinetId: id,
        view: 'front',
        points: [
          { x: 200, y: z0 },
          { x: 200, y: s.z },
        ],
        offset: -300,
        attach: true,
      })[0],
    );
    c.ai.call('cabinet.setDimValue', { cabinetId: id, dimId, segment: 0, value: 450, move: shelf });
    let dims = c.ai.call<DimsRow>('cabinet.dims', { cabinetId: id });
    const seg = must(must(dims.dims[0]).segments[0]);
    expect([seg.value, seg.to?.board]).toEqual([450, shelf]);
    expect(must(boards().find((b) => b.id === shelf)).z).toBe(z0 + 450);

    c.ai.call('cabinet.lockDim', { cabinetId: id, dimId, locked: true });
    dims = c.ai.call<DimsRow>('cabinet.dims', { cabinetId: id });
    expect(must(must(dims.dims[0]).segments[0]).locked).toBe(true);

    // Na plochu › Rozdělit: bok ve výšce 1 200.
    const part = must(
      c.ai.call<string[]>('cabinet.splitBoard', { cabinetId: id, boardId: bok.id, axis: 'z', at: 1200 })[0],
    );
    expect(must(boards().find((b) => b.id === part)).z).toBe(1200);

    // Připomínka 2026-12-15 / přitažené dílce: širší levá přihrádka posune příčku, police se natáhne.
    const len = s.length;
    const inner = boards().find((b) => b.id === shelf)!.length;
    c.ai.call('cabinet.setSpaceSize', { cabinetId: id, path: [0], size: inner + 100 });
    expect(must(boards().find((b) => b.id === shelf)).length).toBe(len + 100);
  });

  it(`${P} připomínka 2026-12-15 / 2: kóta šířky otvoru v polici – přepis změní šířku otvoru`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 200, y: 900 },
        ...{ width: 1000, height: 2000, depth: 600 },
      })[0],
    );
    const list = () =>
      must(c.ai.call<{ id: string; boards: Board[] }[]>('cabinet.list', { cabinetId: id })[0]).boards;
    const bottom = must(list().find((b) => b.orientation === 'flat'));
    c.ai.call('cutout.add', { cabinetId: id, boardId: bottom.id, x: 400, y: 250, width: 100, depth: 60 });
    // Otvor v rovině dna: u = x od levého okraje dna; půdorys měří x a y.
    const x0 = bottom.x + 350;
    const dimId = must(
      c.ai.call<string[]>('cabinet.addDim', {
        cabinetId: id,
        view: 'plan',
        points: [
          { x: x0, y: 250 },
          { x: x0 + 100, y: 250 },
        ],
        offset: -400,
        anchors: [
          { board: bottom.id, edge: 'x0', cutout: 'v1' },
          { board: bottom.id, edge: 'x1', cutout: 'v1' },
        ],
      })[0],
    );
    c.ai.call('cabinet.setDimValue', { cabinetId: id, dimId, value: 160 });
    const dims = c.ai.call<DimsRow>('cabinet.dims', { cabinetId: id });
    expect(must(must(dims.dims[0]).segments[0]).value).toBe(160);
  });
});
