// Editor sestavy: dílce všech kusů v soustavě sestavy (A5d akceptační list 2, 3, 7).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { assemblyView, piecesAt } from './assembly-view.ts';

const N = 'A5d akceptační list';

function line() {
  const f = fixture();
  const cab = (x: number, width: number, elevation = 0) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x, y: 20000 },
      width,
      height: 820,
      depth: 560,
      plinth: 100,
      ...(elevation && { elevation }),
    })[0]!;
  const ids = [cab(0, 600), cab(600, 800)];
  const [aid] = f.run('assembly.create', { memberIds: ids });
  f.run('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
  return { f, a: f.model.furnitureAssemblies[aid!]! };
}

describe(`${N} 2: editor sestavy – kusy v soustavě sestavy`, () => {
  it(`${N} 2: kusy jdou po ose za sebou, společný díl je navíc s vlastními dílci`, () => {
    const { f, a } = line();
    const v = assemblyView(f.model, a);
    const own = v.pieces.filter((p) => !p.shared);
    expect(own.map((p) => Math.round(p.box.x1 - p.box.x0))).toEqual([600, 800]);
    expect(Math.round(own[1]!.box.x0 - own[0]!.box.x0)).toBe(600);
    expect(own.every((p) => p.along)).toBe(true);
    const shared = v.pieces.filter((p) => p.shared);
    expect(shared).toHaveLength(1);
    expect(shared[0]!.boards.length).toBeGreaterThan(0);
    expect(Math.round(v.box!.x1 - v.box!.x0)).toBe(1400);
  });

  it('maketa-menu-nabytku 2, etapa 7: sestava na nohách sahá v kresbě až na podlahu', () => {
    const { f, a } = line();
    f.run('assembly.setUnderside', { id: a.id, kind: 'foot', height: 150 });
    const v = assemblyView(f.model, f.model.furnitureAssemblies[a.id]!);
    expect(v.box?.z0).toBe(0);
    expect(v.pieces.map((p) => p.box.z0)).toEqual([0, 0]);
  });

  it(`${N} 3: řez v místě kusu protne jen ten kus a díly pod ním`, () => {
    const { f, a } = line();
    const v = assemblyView(f.model, a);
    const second = v.pieces.find((p) => !p.shared && p.box.x0 > v.box!.x0 + 1)!;
    const hit = piecesAt(v, (second.box.x0 + second.box.x1) / 2);
    expect(hit.filter((p) => !p.shared).map((p) => p.id)).toEqual([second.id]);
    expect(hit.some((p) => p.shared)).toBe(true);
  });

  it(`fronta nálezů A5c-1: zobrazení se počítá jednou na model, po změně modelu znovu`, () => {
    const { f, a } = line();
    const v = assemblyView(f.model, a);
    expect(assemblyView(f.model, a)).toBe(v);
    const plinth = v.pieces.find((p) => p.shared)!;
    f.run('assembly.updateSharedPart', { id: plinth.id, startOffset: 100 });
    const w = assemblyView(f.model, f.model.furnitureAssemblies[a.id]!);
    expect(w).not.toBe(v);
    expect(Math.round(w.box!.x1 - w.box!.x0)).toBe(Math.round(v.box!.x1 - v.box!.x0) + 100);
  });
});
