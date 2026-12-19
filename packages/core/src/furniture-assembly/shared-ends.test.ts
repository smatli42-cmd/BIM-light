// Tažení konce společného dílu po ose sestavy (A5d akceptační list 6, Rozhodl Code A5d-3).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { assemblySpans, dragSharedEnd, sharedEndGrips } from './shared-ends.ts';

const N = 'A5d akceptační list';

/** Linka ze 3 spodních skříněk (600, 800, 600) daleko od stěn se soklem. */
function line() {
  const f = fixture();
  const cab = (x: number, width: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width,
      height: 820,
      depth: 560,
      plinth: 100,
    })[0]!;
  const ids = [cab(0, 600), cab(600, 800), cab(1400, 600)];
  const [aid] = f.run('assembly.create', { memberIds: ids });
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { f, ids, aid: aid!, plinth: plinth! };
}

describe(`${N} 6: tažení konce společného dílu`, () => {
  it(`${N} 8: kusy a díly mají polohu po ose sestavy (od – do)`, () => {
    const { f, aid } = line();
    const s = assemblySpans(f.model, f.model.furnitureAssemblies[aid]!);
    expect(s.members.map((m) => m.x1 - m.x0)).toEqual([600, 800, 600]);
    expect(s.members[1]!.x0 - s.members[0]!.x0).toBe(600);
    expect(s.shared).toHaveLength(1);
  });

  it(`${N} 6: úchopy na obou koncích; tah začátku o 120 ven = odsazení +120, díl o 120 delší`, () => {
    const { f, plinth } = line();
    const [g0, g1] = sharedEndGrips(f.model, plinth);
    const len = g1!.x - g0!.x;
    const d = dragSharedEnd(f.model, plinth, 'start', g0!.x - 123, { tol: 5 })!;
    expect(d.params).toEqual({ id: plinth, startOffset: 120 });
    expect(d.length).toBe(Math.round(len + 120));
    expect(d.error).toBeNull();
    f.run('assembly.updateSharedPart', d.params);
    const [h0, h1] = sharedEndGrips(f.model, plinth);
    expect(Math.round(h1!.x - h0!.x)).toBe(Math.round(len + 120));
  });

  it(`Rozhodl Code A5d-3: konec na hraně kusu se přichytí a naváže díl na ten kus (odsazení 0)`, () => {
    const { f, ids, plinth } = line();
    const s = assemblySpans(
      f.model,
      f.model.furnitureAssemblies[Object.keys(f.model.furnitureAssemblies)[0]!]!,
    );
    const d = dragSharedEnd(f.model, plinth, 'end', s.members[1]!.x1 + 4, { tol: 10 })!;
    expect(d.params).toEqual({ id: plinth, to: ids[1], endOffset: 0 });
    expect(d.snap?.label).toMatch(/^hrana A\d+\.2$/);
  });

  it(`Rozhodl Code A5d-3: zadané číslo = odsazení; díl kratší než 50 mm se odmítne`, () => {
    const { f, plinth } = line();
    const exact = dragSharedEnd(f.model, plinth, 'end', 0, {
      tol: 5,
      exact: { field: 'offset', value: 35 },
    })!;
    expect(exact.params).toEqual({ id: plinth, endOffset: 35 });
    const [g0] = sharedEndGrips(f.model, plinth);
    const short = dragSharedEnd(f.model, plinth, 'end', g0!.x + 20, { tol: 0 })!;
    expect(short.error).toMatch(/50 mm/);
  });

  it(`Rozhodl Code A5d-3: bez přichycení jde odsazení po 10 mm, s Alt přesně`, () => {
    const { f, plinth } = line();
    const [, g1] = sharedEndGrips(f.model, plinth);
    expect(dragSharedEnd(f.model, plinth, 'end', g1!.x + 57, { tol: 0 })!.offset).toBe(60);
    expect(dragSharedEnd(f.model, plinth, 'end', g1!.x + 57, { tol: 0, free: true })!.offset).toBe(57);
  });

  it(`Rozhodl Code A5d-3: konec na kraji řady vazbu smaže (null = celá řada, díl se s kusem prodlouží)`, () => {
    const { f, ids, aid, plinth } = line();
    f.run('assembly.updateSharedPart', { id: plinth, to: ids[1] });
    const s = assemblySpans(f.model, f.model.furnitureAssemblies[aid]!);
    const d = dragSharedEnd(f.model, plinth, 'end', s.members[2]!.x1 + 3, { tol: 10 })!;
    expect(d.params).toEqual({ id: plinth, to: null, endOffset: 0 });
  });

  it(`Rozhodl Code A5d-3: začátek přes konec rozsahu se na kus nenaváže (rozsah by se obrátil)`, () => {
    const { f, ids, aid, plinth } = line();
    f.run('assembly.updateSharedPart', { id: plinth, to: ids[0] });
    const s = assemblySpans(f.model, f.model.furnitureAssemblies[aid]!);
    const d = dragSharedEnd(f.model, plinth, 'start', s.members[2]!.x0 + 2, { tol: 10 })!;
    expect(d.params).not.toHaveProperty('from');
    expect(d.error).toMatch(/50 mm/);
  });

  it(`Rozhodl Code A5d-3: Tab = zadaná délka dílu i u začátku (odsazení se dopočte)`, () => {
    const { f, plinth } = line();
    const [g0, g1] = sharedEndGrips(f.model, plinth);
    const len = Math.round(g1!.x - g0!.x);
    const d = dragSharedEnd(f.model, plinth, 'start', 0, {
      tol: 5,
      exact: { field: 'length', value: len + 150 },
    })!;
    expect(d.length).toBe(len + 150);
    expect(d.params).toEqual({ id: plinth, startOffset: 150 });
  });
});
