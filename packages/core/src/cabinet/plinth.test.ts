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
});

// Líc předsazeného soklu (Rozhodl Code, STAV-nabytek 83 – připomínka uživatele 2026-12-12): naložená nebo
// polonaložená dvířka nad soklem → líc soklu v líci dvířek; vložená nebo bez dvířek → v líci korpusu (boky
// pak stojí na soklu); smíšená čela nad soklem → podle nejvíc předsazeného. Vždy přes celou šířku skříně.
describe('předsazený sokl – líc podle čel nad soklem', () => {
  const Q = 'STAV-nabytek 83 (připomínka uživatele 2026-12-12)';
  const flush = (doors: number, overlay?: string) => {
    const k = cab(doors);
    if (overlay) k.f.run('cabinet.setSpace', { cabinetId: k.id, path: [], front: 'doors', overlay });
    k.f.run('cabinet.setCorpus', { cabinetId: k.id, plinthStyle: 'flush' });
    const side = () => k.c().boards.find((b) => b.gen === 'side-l')!;
    const door = () => k.c().boards.filter((b) => b.role === 'door');
    return { ...k, side, door };
  };

  for (const overlay of ['full', 'half'])
    it(`${Q}: pant ${overlay} – líc soklu = líc dvířek, přes celou šířku před boky (boky až na podlahu)`, () => {
      const { sokl, side, door } = flush(2, overlay);
      expect(sokl().y).toBe(Math.min(...door().map((d) => d.y)));
      expect([sokl().x, sokl().length]).toEqual([0, 1000]);
      expect(sokl().y + sokl().thickness).toBeLessThanOrEqual(side().y);
      expect(side().z).toBe(0);
    });

  it(`${Q}: vložená dvířka – líc soklu = líc korpusu (boků), přes celou šířku; boky stojí na soklu`, () => {
    const { sokl, side } = flush(2, 'inset');
    expect([sokl().y, sokl().x, sokl().length]).toEqual([side().y, 0, 1000]);
    expect([side().z, side().width]).toEqual([80, 1920]);
  });

  it(`${Q}: bez dvířek – líc soklu = líc korpusu (y 0), přes celou šířku; boky stojí na soklu`, () => {
    const { sokl, side } = flush(0);
    expect([sokl().y, sokl().x, sokl().length]).toEqual([0, 0, 1000]);
    expect(side().z).toBe(80);
  });

  it(`${Q}: smíšená čela nad soklem (vlevo vložená, vpravo naložená) – podle nejvíc předsazeného`, () => {
    const { f, id, c, sokl } = cab(0);
    f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [0], front: 'door', overlay: 'inset' });
    f.run('cabinet.setSpace', { cabinetId: id, path: [1], front: 'door', overlay: 'full' });
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    const doors = c().boards.filter((b) => b.role === 'door');
    expect(sokl().y).toBe(Math.min(...doors.map((d) => d.y)));
    expect(sokl().length).toBe(1000);
  });

  it(`${Q}: zpět na zapuštěný – boky znovu až na podlahu`, () => {
    const { f, id, side } = flush(2, 'inset');
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'recessed' });
    expect(side().z).toBe(0);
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

  it(`${P7}: tloušťka korpusu 18 → 25 – zamčená police i sokl drží vazbu k boku (x 25, délka 950), ruční odchylka a výška soklu zůstanou`, () => {
    const { f, id, c, sokl } = cab(0);
    f.run('cabinet.setSpace', { cabinetId: id, path: [], shelves: 1 });
    const shelf = () => c().boards.find((b) => b.role === 'shelfAdjustable')!;
    f.run('cabinet.setBoard', { cabinetId: id, boardId: shelf().id, z: 700 });
    f.run('cabinet.setBoard', { cabinetId: id, boardId: sokl().id, width: 70 });
    expect([shelf().locked, sokl().locked]).toEqual([true, true]);
    expect([shelf().x, sokl().x, sokl().length]).toEqual([18, 18, 964]);
    f.run('cabinet.setCorpus', { cabinetId: id, thickness: 25 });
    // Výška: ruční odchylka od předlohy zůstane – předloha (střed světlosti) se posunula o −3,5 mm
    // (dno +7, horní deska +7, police +7 tlustší → spodní líc police o 3,5 níž).
    const free = cab(0);
    free.f.run('cabinet.setSpace', { cabinetId: free.id, path: [], shelves: 1 });
    const gen = () => free.c().boards.find((b) => b.role === 'shelfAdjustable')!.z;
    const z0 = gen();
    free.f.run('cabinet.setCorpus', { cabinetId: free.id, thickness: 25 });
    expect([shelf().x, shelf().length, shelf().z]).toEqual([25, 950, 700 + gen() - z0]);
    expect([sokl().x, sokl().length, sokl().width]).toEqual([25, 950, 70]);
  });
});
