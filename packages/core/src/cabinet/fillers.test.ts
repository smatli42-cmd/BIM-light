// Dolištování (připomínka uživatele 2026-12-11 / 6): lišty vlevo, vpravo a nahoře v líci čel jako vlastnost
// korpusu; dílce v legendě; „Dotáhnout“ změří mezeru ke stěně a ke stropu.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { cabinetParts } from './parts.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (skříně 2026-12-11 / 6)';

function cab(height = 2000) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 800, height, depth: 600, plinth: 80, doors: 1 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  const filler = (gen: string) => c().boards.find((b) => b.gen === gen);
  return { f, id: id as string, c, filler };
}

describe('dolištování', () => {
  it(`${P}: vlevo 40, nahoře 100 – lišty v líci dvířek, boční na celou výšku, horní přes šířku i boční lištu`, () => {
    const { f, id, filler } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 40, top: 100 } });
    const l = filler('filler-l')!;
    const t = filler('filler-t')!;
    expect([l.x, l.length, l.z, l.width, l.y, l.role]).toEqual([-40, 40, 0, 2000, 0, 'filler']);
    expect([t.x, t.length, t.z, t.width]).toEqual([-40, 840, 2000, 100]);
    expect(filler('filler-r')).toBeUndefined();
    // Doplnění jedné strany nechá ostatní; 0 lištu zruší.
    f.run('cabinet.setCorpus', { cabinetId: id, fillers: { right: 25 } });
    expect(filler('filler-l')?.length).toBe(40);
    f.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 0 } });
    expect(filler('filler-l')).toBeUndefined();
  });

  it(`${P}: lišty jsou v legendě dílců jako dolištování`, () => {
    const { f, id, c } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, fillers: { left: 40, right: 40 } });
    const rows = cabinetParts(f.model, c()).filter((p) => p.role === 'filler');
    expect(rows.reduce((a, p) => a + p.count, 0)).toBe(2);
  });

  it(`${P}: Dotáhnout – bok ke stěně (mezera k líci), vršek ke stropu podlaží; daleko = beze změny`, () => {
    const storeyH = (f: ReturnType<typeof fixture>) => Object.values(f.model.storeys)[0]!.height;
    const probe = fixture();
    const { f, id, c, filler } = cab(storeyH(probe) - 60);
    const wall = f.line(vec(1150, -500), vec(1150, 1500));
    const face = Math.min(...wallFootprint(f.model, f.wall(wall)).map((p) => p.x));
    f.run('cabinet.fitFillers', { cabinetId: id });
    expect(face - 800).toBeGreaterThan(0);
    expect(filler('filler-r')?.length).toBe(Math.round(face - 800));
    expect(filler('filler-t')?.width).toBe(60);
    expect(filler('filler-l')).toBeUndefined();
    expect(c().corpus?.fillers?.left).toBeUndefined();
  });
});
