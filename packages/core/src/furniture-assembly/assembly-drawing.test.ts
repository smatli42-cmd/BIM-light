// Sestavy nábytku A5a: výpis (nadpis sestavy) a výkres atypu sestavy (navrh-atyp-nabytek-2 kap. 5 body 4 a 6).
import { describe, expect, it } from 'vitest';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';

const N = 'navrh-atyp-nabytek-2 A5';
const LOW = { width: 600, height: 870, depth: 560, plinth: 100 };

function line() {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...LOW })[0]!;
  const lone = cab(3000);
  const members = [cab(600), cab(0)];
  const [aid] = f.run('assembly.create', { memberIds: members, name: 'Kuchyňská linka' });
  f.run('assembly.addSharedPart', { assemblyId: aid });
  return { f, aid: aid!, members, lone };
}

describe(`${N}: výpis nábytku`, () => {
  it(`${N} 5: sestava je nadpis, pod ní členové v pořadí označení a společný díl; samostatný kus zvlášť`, () => {
    const { f } = line();
    const [sid] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const rows = computeSchedule(f.model, f.model.schedules[sid!]!)
      .rows.filter((r) => r.kind === 'item')
      .map((r) => [r.cells.mark, r.cells.name]);
    expect(rows).toEqual([
      ['A01', expect.any(String)],
      ['A04', 'Kuchyňská linka'],
      ['A04.1', expect.any(String)],
      ['A04.2', expect.any(String)],
      [expect.any(String), 'Horní krycí deska'],
    ]);
  });
});

describe(`${N}: výkres atypu sestavy`, () => {
  it(`${N} 6: půdorys, pohled A přes celou sestavu, řez každým členem a legenda; opakování nic nezdvojí`, () => {
    const { f, aid, members } = line();
    f.run('assembly.createDrawingViews', { assemblyId: aid });
    const d = f.model.furnitureAssemblies[aid]!.drawing!;
    const front = f.model.sections[d.frontId!]!;
    expect(front.mark).toBe('A');
    expect(front.name).toBe('A04 – pohled A');
    const xs = front.points.map((p) => p.x);
    expect(Math.min(...xs)).toBeCloseTo(-600, 6);
    expect(Math.max(...xs)).toBeCloseTo(1800, 6);
    expect(Object.keys(d.sectionIds!).sort()).toEqual([...members].sort());
    expect(f.model.views[d.planViewId!]!.folder).toBe('Atypy');
    expect(f.model.schedules[d.legendId!]!.filter.cabinetIds).toHaveLength(2);
    const count = Object.keys(f.model.sections).length;
    f.run('assembly.createDrawingViews', { assemblyId: aid });
    expect(Object.keys(f.model.sections)).toHaveLength(count);
  });

  it(`${N} 6: po vyjmutí a přidání člena opakovaný výkres srovná legendu, řezy a ořez půdorysu`, () => {
    const { f, aid, members, lone } = line();
    f.run('assembly.createDrawingViews', { assemblyId: aid });
    const crop0 = f.model.views[f.model.furnitureAssemblies[aid]!.drawing!.planViewId!]!.crop;
    f.run('assembly.removeMember', { assemblyId: aid, memberIds: [members[0]] });
    f.run('assembly.addMember', { assemblyId: aid, memberIds: [lone] });
    f.run('assembly.createDrawingViews', { assemblyId: aid });
    const d = f.model.furnitureAssemblies[aid]!.drawing!;
    const want = [members[1]!, lone].sort();
    expect([...f.model.schedules[d.legendId!]!.filter.cabinetIds!].sort()).toEqual(want);
    expect(Object.keys(d.sectionIds!).sort()).toEqual(want);
    expect(f.model.views[d.planViewId!]!.crop).not.toEqual(crop0);
  });
});
