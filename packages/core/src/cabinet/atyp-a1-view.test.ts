// Tah hrany a nástroj Na plochu v pohledu editoru (navrh-atyp-nabytek-2 kap. 5 A1b–c, příklady 7, 8, 10–12):
// úchopy hran, přichycení k líci, Alt bez přichycení, akce nástroje z bodu pohledu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { edgeDragStep, edgeGrips } from './edge-drag.ts';
import { faceToolAction } from './face-tool-view.ts';
import type { Board, Cabinet } from './types.ts';
import { viewMap } from './user-dims.ts';

const P = 'navrh-atyp-nabytek-2 / A1';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600 },
  });
  const cid = id as string;
  f.run('cabinet.splitSpace', { cabinetId: cid, path: [], dir: 'cols' });
  f.run('cabinet.addBoard', {
    cabinetId: cid,
    role: 'shelfFixed',
    orientation: 'flat',
    ...{ x: 18, y: 0, z: 800, length: 300, width: 500 },
  });
  const c = () => f.model.cabinets[cid] as Cabinet;
  const shelf = () => c().boards.at(-1) as Board;
  const bar = () => c().boards.find((b) => b.gen?.startsWith('bar:')) as Board;
  const left = () =>
    c()
      .boards.filter((b) => b.orientation === 'side')
      .sort((a, b) => a.x - b.x)[0] as Board;
  const front = (x: number, z: number) => viewMap(f.model, c(), 'front').to(vec(x, z));
  return { f, c, shelf, bar, left, front };
}

describe(`${P}b – tah hrany v pohledu`, () => {
  it(`${P}b: úchopy jen hran v rovině desky (police na čele: levá a pravá)`, () => {
    const { f, c, shelf } = cab();
    expect(edgeGrips(f.model, c(), 'front', shelf().id).map((g) => g.edge)).toEqual(['x0', 'x1']);
    expect(edgeGrips(f.model, c(), 'section', shelf().id).map((g) => g.edge)).toEqual(['y0', 'y1']);
  });

  it(`${P}b příklad 7–8: pravá hrana police k příčce se přichytí na líc; Alt po 1 mm`, () => {
    const { f, c, shelf, bar, front } = cab();
    const w0 = front(318, 809);
    const near = front(bar().x - 3.4, 809);
    const st = edgeDragStep(f.model, c(), 'front', shelf().id, 'x1', w0, near, false, 8);
    expect(st.command?.params['value']).toBe(bar().x);
    expect(st.label).toBe(`líc · délka ${bar().x - 18}`);
    const alt = edgeDragStep(f.model, c(), 'front', shelf().id, 'x1', w0, near, true, 8);
    expect(alt.command?.params['value']).toBe(Math.round(bar().x - 3.4));
    expect(alt.label).toBe(`délka ${Math.round(bar().x - 3.4) - 18}`);
  });
});

describe(`${P}c – Na plochu z pohledu`, () => {
  it(`${P}c příklad 10: Rozdělit na bočnici (čelo) ve výšce 1 200 = čára po z`, () => {
    const { f, c, left, front } = cab();
    const a = faceToolAction(f.model, c(), 'front', front(9, 1200), 'split', false, 2);
    expect(typeof a === 'object' && a?.command).toEqual({
      name: 'cabinet.splitBoard',
      params: { cabinetId: c().id, boardId: left().id, axis: 'z', at: 1200 },
    });
  });

  it(`${P}c příklad 11: Přidat desku na bočnici = cabinet.addBoardAt v bodě kliku`, () => {
    const { f, c, left, front } = cab();
    const a = faceToolAction(f.model, c(), 'front', front(9, 1500), 'add', false, 2);
    if (!a || typeof a === 'string') throw new Error(String(a));
    expect(a.command.name).toBe('cabinet.addBoardAt');
    expect(a.command.params['boardId']).toBe(left().id);
    expect(a.preview).toHaveLength(4);
  });

  it(`${P}c příklad 12: Otvor na zádech (čelo) = výřez 100 × 60 na místě kliku; na boku v čele ne`, () => {
    const { f, c, front } = cab();
    const back = c().boards.find((b) => b.role === 'back') as Board;
    // Záda jsou na čele za dvířky a policí – bod mimo polici, kde jsou záda první viditelná deska.
    const a = faceToolAction(f.model, c(), 'front', front(700, 300), 'hole', false, 0);
    if (!a || typeof a === 'string') throw new Error(String(a));
    expect(a.command.name).toBe('cutout.add');
    expect(a.command.params).toMatchObject({ boardId: back.id, width: 100, depth: 60 });
    expect(typeof faceToolAction(f.model, c(), 'front', front(9, 300), 'hole', false, 0)).toBe('string');
  });
});
