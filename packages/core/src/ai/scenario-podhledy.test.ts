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

  it('navrh-podhledy P3: úrovně, čela, posun ostrůvku a kontrola podílu jen příkazy', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2550 });
    interface Detail {
      levelList: { id: string; name: string; clearHeight: number; area: number }[];
      edges: { lower: { name: string }; length: number }[];
    }
    const get = () => ai.call<Detail>('ceiling.get', { ceilingId });
    const names = () => get().levelList.map((l) => l.name);
    expect(names()).toEqual(['Základní']);

    ai.call('ceiling.addLevel', { ceilingId, kind: 'band', width: 500 });
    const at = { center: { x: 3000, y: 2500 }, width: 1800, depth: 900 };
    const [levelId] = ai.call<string[]>('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', name: 'Nad stolem', clearHeight: 2350 },
      ...at,
    });
    expect(names()).toEqual(['Základní', 'Pás po obvodu', 'Nad stolem']);
    // Čela vznikla sama: ostrůvek má po celém obvodu 5,4 m.
    const around = () => get().edges.filter((e) => e.lower.name === 'Nad stolem');
    expect(around().reduce((a, e) => a + e.length, 0)).toBeCloseTo(5400, 0);

    ai.call('ceiling.moveLevel', { ceilingId, levelId, vector: { x: 500, y: 0 } });
    ai.call('ceiling.updateLevel', { ceilingId, levelId, width: 2000, clearHeight: 2400 });
    expect(must(get().levelList[2])).toMatchObject({ clearHeight: 2400, area: 1.8 });
    expect(ai.call<{ kind: string }[]>('ceiling.check')).toEqual([]);

    // Celá základní plocha pod 2 500 mm: víc než polovina místnosti.
    ai.call('ceiling.updateLevel', { ceilingId, levelId: 'base', clearHeight: 2450 });
    expect(ai.call<{ kind: string }[]>('ceiling.check').map((i) => i.kind)).toContain('low');

    ai.call('ceiling.deleteLevel', { ceilingId, levelId });
    expect(around()).toEqual([]);
  });
});
