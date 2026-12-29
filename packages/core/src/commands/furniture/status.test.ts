// Stav nábytku a předmětů: nález zkušebních staveb 2-6 (starou vanu nešlo označit k vybourání).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture } from '../../testing/fixture.ts';

const N = 'zkušební stavby 2-6';

function kitchen() {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0) };
  f.run('assembly.createRow', { kind: 'kitchen', ...at, width: 1800 });
  const [assembly] = Object.values(f.model.furnitureAssemblies);
  const [deck] = Object.values(f.model.worktops);
  if (!assembly || !deck) throw new Error('linka se nezaložila');
  const [sink] = f.run('item.place', {
    template: 'sink',
    storeyId: f.storeyId,
    point: vec(900, 300),
    mount: { kind: 'face', host: { worktop: deck.id }, side: 'top', u: 900, v: 300 },
  }) as [string];
  const set = (elementIds: string[], status: string) => f.run('furniture.setStatus', { elementIds, status });
  return { f, assembly, deck, sink, set };
}

describe(`${N}: furniture.setStatus`, () => {
  it(`${N}: předmět jde označit k vybourání a Zpět ho vrátí`, () => {
    const f = fixture();
    const [id] = f.run('item.place', { template: 'bathtub', storeyId: f.storeyId, point: vec(0, 0) });
    f.run('furniture.setStatus', { elementIds: [id], status: 'demolished' });
    expect(f.model.items[id as string]?.status).toBe('demolished');
  });

  it(`${N}: s celou linkou jde deska, dřez i stav sestavy`, () => {
    const { f, assembly, deck, sink, set } = kitchen();
    set([assembly.id], 'existing');
    const all = [...Object.values(f.model.cabinets), f.model.worktops[deck.id], f.model.items[sink]];
    expect(new Set(all.map((x) => x?.status))).toEqual(new Set(['existing']));
    expect(f.model.furnitureAssemblies[assembly.id]?.status).toBe('existing');
  });

  it(`${N}: jen jedna skříňka linky – deska, dřez ani sestava stav nemění`, () => {
    const { f, assembly, deck, sink, set } = kitchen();
    set([assembly.memberIds[0] as string], 'demolished');
    expect(f.model.worktops[deck.id]?.status).toBe('new');
    expect(f.model.items[sink]?.status).toBe('new');
    expect(f.model.furnitureAssemblies[assembly.id]?.status).toBe('new');
  });

  it(`${N}: nový dřez ve stávající lince zůstane nový, když se linka vybourá`, () => {
    const { f, assembly, sink, set } = kitchen();
    set([assembly.id], 'existing');
    set([sink], 'new');
    set([assembly.id], 'demolished');
    expect(f.model.items[sink]?.status).toBe('new');
  });

  it(`${N}: neznámý kus odmítne celý příkaz`, () => {
    const { f, assembly } = kitchen();
    const r = () => f.run('furniture.setStatus', { elementIds: [assembly.id, 'neni'], status: 'demolished' });
    expect(r).toThrow(/neexistuje/);
    expect(f.model.furnitureAssemblies[assembly.id]?.status).toBe('new');
  });
});
