// Zapuštění soklu tahem a délka vratek (připomínka uživatele k editoru sestavy A5d, Rozhodl Code A5d-7, A5d-8).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { dragPlinthSetback, plinthSetbackGrip } from './shared-setback.ts';

const N = 'připomínka A5d (sokl)';

/** Linka ze 2 spodních skříněk daleko od stěn se soklem (vratky na obou volných koncích). */
function line() {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width: 600,
      height: 820,
      depth: 560,
      plinth: 100,
    })[0]!;
  const ids = [cab(0), cab(600)];
  const [aid] = f.run('assembly.create', { memberIds: ids });
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { f, plinth: plinth! };
}

const boards = (f: ReturnType<typeof fixture>, id: string) => f.model.cabinets![id]!.boards;

describe(`${N}: zapuštění tahem za čelo soklu`, () => {
  it(`${N}: úchop na čele soklu; tah dozadu jde po 10 mm, číslo = zapuštění, jeden příkaz`, () => {
    const { f, plinth } = line();
    const g = plinthSetbackGrip(f.model, plinth)!;
    const d = dragPlinthSetback(f.model, plinth, g.y + 33, { tol: 5 })!;
    expect(d.overhang).toBe(80); // 50 + 33 → po 10 mm
    expect(d.params).toEqual({ id: plinth, overhang: 80 });
    expect(dragPlinthSetback(f.model, plinth, 0, { tol: 5, exact: 75 })!.overhang).toBe(75);
    f.run('assembly.updateSharedPart', d.params);
    expect(plinthSetbackGrip(f.model, plinth)!.y - g.y).toBeCloseTo(30);
  });

  it(`${N}: čelo se přichytí k líci korpusu (0) a k líci čel; za zády kusů se odmítne`, () => {
    const { f, plinth } = line();
    const g = plinthSetbackGrip(f.model, plinth)!;
    const face = dragPlinthSetback(f.model, plinth, g.y - 48, { tol: 5 })!;
    expect(face.overhang).toBe(0);
    expect(face.snap?.label).toBe('líc korpusu');
    expect(dragPlinthSetback(f.model, plinth, g.y + 2000, { tol: 5 })!.error).toMatch(/nezapíše/);
  });

  it(`${N}: délka vratek od čela dozadu (depth); 0 = až k zádům kusů`, () => {
    const { f, plinth } = line();
    const back = boards(f, plinth).filter((b) => b.gen === 'shared:plinth-l');
    expect(back).toHaveLength(1);
    const full = back[0]!.length;
    f.run('assembly.updateSharedPart', { id: plinth, depth: 300 });
    const left = boards(f, plinth).find((b) => b.gen === 'shared:plinth-l')!;
    expect(left.length).toBe(300 - 16); // od zadního líce čela (tloušťka 16) do 300 mm za čelem
    f.run('assembly.updateSharedPart', { id: plinth, depth: 0 });
    expect(boards(f, plinth).find((b) => b.gen === 'shared:plinth-l')!.length).toBe(full);
  });
});
