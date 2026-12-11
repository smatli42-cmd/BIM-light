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
