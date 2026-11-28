// AI scénář (hlášení uživatele 2026-11-28): typy střech v editoru typů a výběr střechy v řezu – jen JSON
// voláními nástrojů, stejný výsledek jako záložka Střechy v editoru typů a klik v okně řezu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface TypeRow {
  id: string;
  name: string;
  mark: string;
  compositionId: string;
  layers: { thickness: number; function: string }[];
  usage: number;
}
interface RoofRow {
  id: string;
  thickness: number;
  refOffset: number;
}

function setup() {
  const c = start();
  const walls = room(c);
  c.ai.call('wall.setHeight', {
    wallIds: walls,
    height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
  });
  const types = () => c.ai.call<TypeRow[]>('roofType.list');
  const r1 = must(types().find((t) => t.mark === 'R1'));
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId: r1.id,
    rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 4300 } },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const roof = () => must(c.ai.call<RoofRow[]>('roof.list').find((r) => r.id === roofId));
  return { ...c, types, r1, roofId: must(roofId), roof };
}

describe('AI scénář: typy střech v editoru typů a výběr střechy v řezu', () => {
  it('typy střech: Duplikovat s vlastní skladbou, značka, zesílení krokví, přiřazení střeše', () => {
    const c = setup();
    const [copy] = c.ai.call<string[]>('roofType.duplicate', {
      typeId: c.r1.id,
      name: 'Šikmá střecha, krokve 240',
      ownComposition: true,
    });
    c.ai.call('roofType.update', { typeId: copy, mark: 'R4' });
    c.ai.call('roofType.updateLayer', { typeId: copy, layerIndex: 2, thickness: 240 });
    const row = must(c.types().find((t) => t.id === copy));
    expect([row.mark, row.layers[2]?.thickness, row.usage]).toEqual(['R4', 240, 0]);
    const before = c.roof().thickness;
    c.ai.call('roof.update', { roofIds: [c.roofId], typeId: copy });
    expect(c.roof().thickness).toBe(before + 40);
    // Původní typ už střecha nepoužívá – jde smazat, nový typ ne.
    expect(() => c.ai.call('roofType.delete', { typeId: copy })).toThrow();
    c.ai.call('roofType.delete', { typeId: c.r1.id });
    expect(c.types().some((t) => t.id === c.r1.id)).toBe(false);
  });

  it('výběr v řezu: section.pick vrátí střechu, úchop ref. čáry ji posune o 500 mm', () => {
    const c = setup();
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -2000 },
      end: { x: 3000, y: 5000 },
    });
    // u = y + 2000; v y = 1000 leží krokve kolem z = 2200.
    const ids = c.ai.call<string[]>('section.pick', { sectionId, u: 3000, z: 2200 });
    expect(ids[0]).toBe(c.roofId);
    const box = c.ai.call<string[]>('section.pickBox', {
      sectionId,
      a: { x: -2000, y: -500 },
      b: { x: 9000, y: 9000 },
    });
    expect(box).toContain(c.roofId);
    const g = c.ai.call<{ grips: { elementId: string; edge: string; label: string; value: number }[] }>(
      'section.grips',
      { sectionId, elementIds: [c.roofId] },
    );
    expect(g.grips.map((x) => [x.edge, x.label, x.value])).toEqual([['bottom', 'Ref. čára', 1000]]);
    c.ai.call('element.setEdgeLevel', { elementId: c.roofId, edge: 'bottom', z: 1500 });
    expect(c.roof().refOffset).toBe(1500);
  });
});
