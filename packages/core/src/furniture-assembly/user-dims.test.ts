// Vlastní kóty sestavy (nástroj Kóta, připomínka uživatele k A5d 3; Rozhodl Code A5d-12).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { assemblyView } from './assembly-view.ts';
import { assemblyDimRefs } from './user-dims.ts';

const N = 'připomínka A5d 3 (nástroj Kóta)';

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
  const [aid] = f.run('assembly.create', { memberIds: [cab(0), cab(600)] });
  const [plinth] = f.run('assembly.addSharedPart', { assemblyId: aid!, kind: 'plinth' });
  const [cover] = f.run('assembly.addSharedPart', { assemblyId: aid!, kind: 'topCover', row: 'lower' });
  const [side] = f.run('assembly.addSharedPart', { assemblyId: aid!, kind: 'sideCover' });
  const a = () => f.model.furnitureAssemblies[aid!]!;
  return { f, a, plinth: plinth!, cover: cover!, side: side! };
}

describe(`${N}: bod kóty se přichytí k dílu, na kterém leží`, () => {
  it(`${N}: kóta po délce soklu v čele vede ke konci soklu, ne ke krycí desce ani krycímu boku`, () => {
    const { f, a, plinth } = line();
    const box = assemblyView(f.model, a()).pieces.find((q) => q.id === plinth)!.box;
    const z = (box.z0 + box.z1) / 2;
    const refs = assemblyDimRefs(f.model, a(), 'front', [
      { x: box.x0, y: z },
      { x: box.x1, y: z },
    ]);
    expect(refs).toEqual([
      { piece: plinth, edge: 'x0' },
      { piece: plinth, edge: 'x1' },
    ]);
  });
});

describe(`připomínka A5d 4 (ovládání kótou): číslo kóty posune díl jako v Revitu`, () => {
  it(`připomínka A5d 4: kóta od hrany skříňky ke konci soklu – číslo posune konec soklu`, () => {
    const { f, a, plinth } = line();
    const cab = assemblyView(f.model, a()).pieces.find((q) => !q.shared)!.box;
    const box = assemblyView(f.model, a()).pieces.find((q) => q.id === plinth)!.box;
    const z = (box.z0 + box.z1) / 2;
    const [k] = f.run('assembly.addDim', {
      assemblyId: a().id,
      view: 'front',
      points: [
        { x: cab.x0, y: cab.z1 },
        { x: box.x1, y: z },
      ],
      offset: -200,
    });
    f.run('assembly.setDimValue', { assemblyId: a().id, dimId: k!, value: box.x1 - cab.x0 - 150 });
    expect(f.model.cabinets[plinth]?.shared?.endOffset).toBe(-150);
  });

  it(`připomínka A5d 4: kóta mezi konci dvou dílů – move = vybraný díl se hýbe, druhý stojí (základ 25)`, () => {
    const { f, a, plinth } = line();
    const box = assemblyView(f.model, a()).pieces.find((q) => q.id === plinth)!.box;
    const z = (box.z0 + box.z1) / 2;
    const [k] = f.run('assembly.addDim', {
      assemblyId: a().id,
      view: 'front',
      points: [
        { x: box.x0, y: z },
        { x: box.x1, y: z },
      ],
      offset: -200,
    });
    f.run('assembly.setDimValue', {
      assemblyId: a().id,
      dimId: k!,
      value: box.x1 - box.x0 - 100,
      move: plinth,
    });
    const p = f.model.cabinets[plinth]?.shared;
    expect([p?.startOffset ?? 0, p?.endOffset ?? 0]).toEqual([0, -100]);
  });
});
