// Sokl zapuštěný a předsazený (připomínka uživatele – sokl 6): předsazený má líc v líci čel a vede přes celou
// šířku skříně; v legendě je jeho délka celá šířka. Zapuštěný (výchozí) mezi boky za čely.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetParts } from './parts.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (sokl 6)';

function cab(doors: number) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const sokl = () => c().boards.find((b) => b.role === 'plinth')!;
  return { f, id: id as string, c, sokl };
}

describe('sokl zapuštěný / předsazený', () => {
  it(`${P}: výchozí zapuštěný – mezi boky (x 18, délka 964), za čely (y = tloušťka dvířek)`, () => {
    const { sokl } = cab(2);
    expect([sokl().x, sokl().length, sokl().y]).toEqual([18, 964, 18]);
  });

  it(`${P}: předsazený – líc v líci dvířek (y 0), přes celou šířku 1000; legenda má délku 1000; zpět zapuštěný`, () => {
    const { f, id, c, sokl } = cab(2);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    expect([sokl().x, sokl().length, sokl().y]).toEqual([0, 1000, 0]);
    expect(cabinetParts(f.model, c()).find((p) => p.role === 'plinth')?.length).toBe(1000);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'recessed' });
    expect(sokl().x).toBe(18);
  });

  it(`${P}: předsazený bez dvířek leží před korpusem (líc korpusu + tloušťka soklu)`, () => {
    const { f, id, sokl } = cab(0);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    expect(sokl().y).toBe(-18);
  });
});

describe('sokl při změně šířky', () => {
  const P7 = 'připomínka uživatele (skříně 2026-12-11 / 7)';
  it(`${P7}: zvětšení šířky 1000 → 1200 prodlouží sokl zapuštěný (1164) i předsazený (1200)`, () => {
    const { f, id, sokl } = cab(2);
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    expect(sokl().length).toBe(1164);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1400 });
    expect(sokl().length).toBe(1400);
  });

  it(`${P7}: i po úpravě soklu ve vlastnostech dílce (materiál) se sokl se skříní prodlouží`, () => {
    const { f, id, sokl } = cab(2);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: sokl().id, name: 'sokl dub' });
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    expect(sokl().length).toBe(1164);
  });
});

describe('zamčený dílec a rozměry korpusu', () => {
  const P7 = 'připomínka uživatele (skříně 2026-12-11 / 7)';
  it(`${P7}: ručně upravený (zamčený) sokl se při zvětšení šířky prodlouží a ruční výška zůstane`, () => {
    const { f, id, sokl } = cab(2);
    f.run('cabinet.setBoard', { cabinetId: id, boardId: sokl().id, width: 70 });
    expect(sokl().locked).toBe(true);
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    expect([sokl().length, sokl().width]).toEqual([1164, 70]);
  });

  it(`${P7}: zamčená police posunutá ručně zůstane po přidání polic na místě (zámek dál platí pro přihrádky)`, () => {
    const { f, id, c } = cab(0);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 1 });
    const shelf = () => c().boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: shelf().id, z: 700 });
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 3 });
    expect(c().boards.find((b) => b.id === shelf().id)?.z).toBe(700);
  });
});
