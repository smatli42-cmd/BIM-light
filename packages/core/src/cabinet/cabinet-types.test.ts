// Knihovna skříní (připomínka uživatele 2026-12-11 – 2; základ 21): uložit skříň jako typ, vložit ji
// z knihovny do projektu, typ se přenáší „Převzít nastavení“ a šablonou jako ostatní typy.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { applyStandards } from '../standards/apply.ts';
import { fixture } from '../testing/fixture.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (skříně 2026-12-11) 2';

function saved() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors: 2 },
  });
  f.run('cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  const [typeId] = f.run('cabinetType.save', { cabinetId: id, name: 'Šatní 100' });
  return { f, id: id as string, typeId: typeId as string };
}

describe('knihovna skříní', () => {
  it(`${P}: uložená skříň se vloží z knihovny jako nová skříň se stejnými dílci jinde`, () => {
    const { f, id, typeId } = saved();
    expect(f.model.cabinetTypes[typeId]?.name).toBe('Šatní 100');
    const [placed] = f.run('cabinetType.place', { typeId, storeyId: f.storeyId, point: vec(3000, 0) });
    const a = f.model.cabinets[id] as Cabinet;
    const b = f.model.cabinets[placed as string] as Cabinet;
    expect(b.position).toEqual({ x: 3000, y: 0 });
    expect(b.boards.map((x) => [x.role, x.length])).toEqual(a.boards.map((x) => [x.role, x.length]));
    expect(b.spaces).toEqual(a.spaces);
    expect(checkIntegrity(f.model).filter((x) => x.severity === 'error')).toEqual([]);
  });

  it(`${P}: stejný název přepíše typ; smazání typu nechá vložené skříně`, () => {
    const { f, id, typeId } = saved();
    f.run('cabinet.setCorpus', { cabinetId: id, width: 1200 });
    f.run('cabinetType.save', { cabinetId: id, name: 'Šatní 100' });
    expect(Object.keys(f.model.cabinetTypes)).toEqual([typeId]);
    expect(f.model.cabinetTypes[typeId]?.body.corpus?.width).toBe(1200);
    f.run('cabinetType.place', { typeId, storeyId: f.storeyId, point: vec(3000, 0) });
    f.run('cabinetType.delete', { typeId });
    expect(Object.keys(f.model.cabinetTypes)).toEqual([]);
    expect(Object.keys(f.model.cabinets)).toHaveLength(2);
  });

  it(`${P}: Převzít nastavení přenese typ skříně (část cabinetTypes) do jiného projektu`, () => {
    const { f } = saved();
    const g = fixture();
    const src = { kind: 'project' as const, id: 'P', name: 'Zdroj', model: f.model };
    const r = applyStandards(g.model, src, { parts: { cabinetTypes: true } }, sequentialIds(900000));
    const names = Object.values(r.model.cabinetTypes).map((t) => t.name);
    expect(names).toEqual(['Šatní 100']);
  });
});
