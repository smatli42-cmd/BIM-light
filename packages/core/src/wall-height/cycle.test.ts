// Výška stěny se nesmí ptát sama na sebe (ukázka domu s podkrovím, fronta-nalezu-2 DP-1).
import { describe, expect, it } from 'vitest';
import { drawView } from '../view/draw-view.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from './resolve.ts';

/** Dvě podlaží se stropem nad 1.NP, zeď podkroví přesně nad zdí 1.NP, sedlová střecha. */
function house() {
  const f = fixture();
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = f.type('Obvodová zateplená 465');
  const rect = { a: vec(0, 0), b: vec(8000, 6000) };
  f.run('wall.rectangle', { storeyId: f.storeyId, typeId, ...rect });
  f.run('wall.rectangle', { storeyId: up, typeId, ...rect });
  const slabType = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  f.run('slab.create', {
    ...{ storeyId: up, typeId: slabType, topOffset: -150 },
    rect: { a: vec(-315, -315), b: vec(8315, 6315) },
  });
  const slope = { kind: 'slope', slope: 40, overhang: 500 };
  const gable = { kind: 'gable', slope: 40, overhang: 300 };
  const [roofId = ''] = f.run('roof.create', {
    ...{
      storeyId: up,
      typeId: Object.keys(f.model.roofTypes)[0],
      refOffset: 1200,
      edges: [slope, gable, slope, gable],
    },
    outline: [vec(-315, -315), vec(8315, -315), vec(8315, 6315), vec(-315, 6315)],
  });
  const at = (storeyId: string, y: number) =>
    allWalls(f.model).find((w) => w.storeyId === storeyId && w.path.start.y === y && w.path.end.y === y)
      ?.id ?? '';
  return { f, up, roofId, at };
}

type House = ReturnType<typeof house>;
const place = (
  { f }: House,
  wallId: string,
  template: string,
  center: { x: number; y: number },
  size = {},
) => {
  const [typeId = ''] = f.run('windowType.create', { template, name: `${template} ${wallId}` });
  f.run('windowType.update', { typeId, ...size });
  f.run('window.place', { wallId, typeId, center });
};
const roofWindow = ({ f, roofId }: House) =>
  f.run('roofWindow.place', { roofId, edge: 0, s: 3000, template: 'stresni-kyvne-78x118', sill: 1500 });

describe('fronta-nalezu-2 / DP-1: výška stěny s otvorem nad rovinou řezu 1 000 mm nekončí rekurzí', () => {
  it.each([1150, 1300, 1500])('okno podkroví s parapetem %i, pak střešní okno', (sill) => {
    const h = house();
    place(h, h.at(h.up, 0), 'okno-1k', vec(2000, 0), { width: 900, height: 600, sill });
    roofWindow(h);
    for (const w of allWalls(h.f.model)) expect(wallHeight(h.f.model, w).height).toBeGreaterThan(0);
  });

  it('zdi obou podlaží s okny i dveřmi, připojené ke střeše a ke stropu', () => {
    const h = house();
    for (const y of [0, 6000]) {
      place(h, h.at(h.up, y), 'okno-1k', vec(2000, y), { width: 900, height: 600, sill: 1200 });
      place(h, h.at(h.f.storeyId, y), 'okno-1k', vec(2000, y), { width: 900, height: 600, sill: 1200 });
      place(h, h.at(h.f.storeyId, y), 'dvere-1k', vec(5000, y));
    }
    const walls = (storeyId: string) =>
      allWalls(h.f.model)
        .filter((w) => w.storeyId === storeyId)
        .map((w) => w.id);
    h.f.run('wall.attachTop', { wallIds: walls(h.f.storeyId) });
    h.f.run('wall.attachRoof', { wallIds: walls(h.up), roofId: h.roofId });
    roofWindow(h);
    for (const w of allWalls(h.f.model)) expect(wallHeight(h.f.model, w).height).toBeGreaterThan(0);
    expect(drawView(h.f.model, h.f.viewId).skipped).toEqual([]);
  });
});
