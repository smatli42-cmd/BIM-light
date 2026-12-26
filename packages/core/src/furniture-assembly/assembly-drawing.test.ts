// Sestavy nábytku A5a: výpis (nadpis sestavy) a výkres sestavy (navrh-atyp-nabytek-2 kap. 5 body 4 a 6).
import { describe, expect, it } from 'vitest';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { pieceViewIds } from '../piece-drawing/names.ts';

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
  it(`${N} 5: sestava je nadpis, pod ní členové v pořadí označení (stejné na jednom řádku) a společný díl; samostatný kus zvlášť`, () => {
    const { f } = line();
    const [sid] = f.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
    const rows = computeSchedule(f.model, f.model.schedules[sid!]!)
      .rows.filter((r) => r.kind === 'item')
      .map((r) => [r.cells.mark, r.cells.name]);
    expect(rows).toEqual([
      ['A01', expect.any(String)],
      ['A02', 'Kuchyňská linka'],
      ['A02.1', expect.any(String)],
      [expect.any(String), 'Krycí deska'],
    ]);
  });
});

describe(`${N}: výkres sestavy`, () => {
  it(`${N} 6: výkres kusu sestavy – čelo přes celou sestavu, po výměně člena ukáže ty současné`, () => {
    const { f, aid, members, lone } = line();
    f.run('pieceDrawing.create', { targetId: aid });
    const v = pieceViewIds(f.model, aid);
    const drawn = () => {
      const ids = new Set(drawSection(f.model, v.front!).primitives.map((p) => p.source.elementId));
      return [...members, lone].map((id) => ids.has(id));
    };
    expect(f.model.sections[v.front!]!.name).toContain('A02');
    expect(drawn()).toEqual([true, true, false]);
    f.run('assembly.removeMember', { assemblyId: aid, memberIds: [members[0]] });
    f.run('assembly.addMember', { assemblyId: aid, memberIds: [lone] });
    expect(drawn()).toEqual([false, true, true]);
    f.run('pieceDrawing.create', { targetId: aid });
    expect(Object.values(f.model.sections)).toHaveLength(Object.keys(v).length);
  });
});
