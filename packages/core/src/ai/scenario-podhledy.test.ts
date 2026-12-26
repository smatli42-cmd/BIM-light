// AI scénář podhledů (návrh podhledů P1, P2): podhled do místnosti dvěma způsoby zadání výšky, vlastní obrys,
// skladba, kontroly a světlá výška místnosti – jen JSON voláními nástrojů, stejný výsledek jako v panelu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface CeilingRow {
  id: string;
  mark: string;
  bound: boolean;
  clearHeight: number;
  drop: number;
  level: number;
  area: number;
  issues: string[];
}
interface Heights {
  clearHeight: number;
  structureHeight: number;
  volume: number;
  zones: { ceilingId: string | null; height: number; area: number }[];
}

describe('AI scénář: podhledy', () => {
  it('navrh-podhledy P1, P2: podhled v místnosti, světlá výška a objem, vlastní obrys a úprava skladby', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const heights = () => ai.call<Heights>('room.clearHeight', { roomId });
    const before = heights();
    const [id] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2650 });
    const row = () => must(ai.call<CeilingRow[]>('ceiling.list', { roomId }).find((c) => c.id === id));
    expect(row()).toMatchObject({ mark: 'PO1', bound: true, clearHeight: 2650, issues: [] });
    expect(heights().clearHeight).toBe(2650);
    expect(heights().structureHeight).toBe(before.structureHeight);
    expect(heights().volume).toBeCloseTo(row().area * 2.65, 1);

    // Stejná výška zadaná odshora.
    ai.call('ceiling.update', { ceilingIds: [id], drop: before.structureHeight - 2650 });
    expect(row().clearHeight).toBe(2650);

    // Skladba z knihovny a úprava roštu.
    const po3 = must(
      ai.call<{ ref: string; mark: string }[]>('ceilingType.list').find((t) => t.mark === 'PO3'),
    );
    ai.call('ceiling.update', { ceilingIds: [id], typeId: po3.ref });
    expect(row().mark).toBe('PO3');

    // Vlastní obrys nad částí místnosti: dvě výšky.
    const points = [
      { x: 500, y: 500 },
      { x: 2500, y: 500 },
      { x: 2500, y: 2500 },
      { x: 500, y: 2500 },
    ];
    ai.call('ceiling.setOutline', { ceilingId: id, points });
    expect(row()).toMatchObject({ bound: false, area: 4 });
    expect(heights().zones.map((z) => z.ceilingId)).toEqual([id, null]);

    ai.call('ceiling.update', { ceilingIds: [id], clearHeight: 2100 });
    expect(ai.call<{ kind: string }[]>('ceiling.check').map((i) => i.kind)).toEqual(['low']);
    ai.call('ceiling.delete', { ceilingIds: [id] });
    expect(heights()).toEqual(before);
  });
});
