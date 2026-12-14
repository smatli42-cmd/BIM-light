// Popisky nábytku jedním příkazem (I1c, připomínka uživatele 2026-12-14; Revit Tag All Not Tagged).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { allFurnitureFacts, LABEL_OFFSET_PAPER, labeledFurniture, storeyScale } from './index.ts';

const cab = (f: Fixture, x: number, y = 300) =>
  f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(x, y),
    ...{ width: 800, height: 2000, depth: 600, doors: 2 },
  })[0] as Id;
const labels = (f: Fixture) =>
  Object.values(f.model.drafts).flatMap((d) => (d.shape.kind === 'label' ? [d.shape] : []));

/** Místnost 4 × 3 m (101), dvě skříně v ní, jedna mimo. */
function scene() {
  const f = fixture();
  room(f);
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: { x: 2000, y: 1500 } });
  f.run('room.update', { roomId, number: '101', name: 'Šatna' });
  const a = cab(f, 600);
  const b = cab(f, 1600);
  const c = cab(f, 9000);
  return { f, roomId: roomId as Id, a, b, c };
}

describe('připomínka uživatele 2026-12-14 (I1c): popisky nábytku', () => {
  it('pravidla: Přidat popisku – navázaná, s označením, hrot v kusu, text mimo obrys podle měřítka', () => {
    const { f, a } = scene();
    const [d] = f.run('furnitureLabel.add', { elementIds: [a] });
    const s = f.model.drafts[d as Id]?.shape;
    expect(s).toMatchObject({ kind: 'label', text: 'A01', link: { elementId: a, fields: ['mark'] } });
    if (s?.kind !== 'label') throw new Error('popiska');
    const fa = allFurnitureFacts(f.model).find((x) => x.id === a);
    expect(s.tip).toEqual(fa?.center);
    const maxX = Math.max(...(fa?.outline.map((p) => p.x) ?? []));
    const off = LABEL_OFFSET_PAPER * storeyScale(f.model, f.storeyId);
    expect(s.elbow.x).toBeCloseTo(maxX + off);
    expect(f.model.drafts[d as Id]?.owner).toEqual({ kind: 'storey', storeyId: f.storeyId });
  });

  it('pravidla: kus, který popisku má, další nedostane (Přidat popisku i Popsat vše)', () => {
    const { f, a, b } = scene();
    f.run('furnitureLabel.add', { elementIds: [a] });
    expect(f.run('furnitureLabel.add', { elementIds: [a] })).toEqual([]);
    // Kontrola rozdílu: stejné id dvakrát v jednom volání = jedna popiska.
    const g = scene();
    expect(g.f.run('furnitureLabel.add', { elementIds: [g.b, g.b] })).toHaveLength(1);
    expect(f.run('furnitureLabel.add', { elementIds: [a, b] })).toHaveLength(1);
    expect(f.run('furnitureLabel.addAll', { storeyId: f.storeyId })).toHaveLength(1);
    expect(f.run('furnitureLabel.addAll', { storeyId: f.storeyId })).toEqual([]);
    expect(labels(f)).toHaveLength(3);
    expect(labeledFurniture(f.model).size).toBe(3);
  });

  it('Popsat nábytek v místnosti: jen kusy místnosti, chybné id = chyba', () => {
    const { f, roomId, c } = scene();
    expect(f.run('furnitureLabel.addAll', { storeyId: f.storeyId, roomId })).toHaveLength(2);
    expect(labeledFurniture(f.model).has(c)).toBe(false);
    expect(() => f.run('furnitureLabel.add', { elementIds: ['x'] })).toThrow(/neexistuje/);
    expect(() => f.run('furnitureLabel.addAll', { storeyId: 'x' })).toThrow(/neexistuje/);
  });
});
