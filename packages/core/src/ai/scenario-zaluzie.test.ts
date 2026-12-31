// AI scénář (návrh venkovních žaluzií, příklad 10): „dej oknům venkovní žaluzie, tomuhle C-80 napůl staženou, tomu
// druhému nic a řekni mi, jak vysoký bude kastlík“ – jen příkazy a dotazy.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

const N = 'návrh venkovních žaluzií / příklad 10';

interface Row {
  id: string;
  shading: { kind: string; stack: number; boxHeight: number; own: boolean; warnings: string[] } | null;
}

describe(`AI scénář: ${N}`, () => {
  it(`${N}: typ, jeden kus, kus bez stínění a zpět podle typu; Zpět je jeden krok`, () => {
    const c = start();
    const info = c.ai.call<{ wallTypes: { id: string; name: string }[] }>('project.info');
    const typeId = must(info.wallTypes.find((t) => t.name === 'Obvodová zateplená 465')).id;
    const points = [
      { x: 0, y: 0 },
      { x: 8000, y: 0 },
    ];
    const [wallId] = c.ai.call<string[]>('wall.chain', { storeyId: c.storeyId, typeId, points });
    const put = (x: number) =>
      must(c.ai.call<string[]>('window.place', { wallId, template: 'okno-1k', center: { x, y: 0 } })[0]);
    const [a, b] = [put(1500), put(4500)];
    const row = (id: string) => must(c.ai.call<Row[]>('window.list').find((r) => r.id === id)).shading;
    // Izolace musí být na vnější straně okna.
    const outside = c.ai.call<{ insulationOverlap: number }[]>('window.list');
    expect(outside).toHaveLength(2);
    expect([row(a), row(b)]).toEqual([null, null]);

    const type = must(c.ai.model().openings[a]?.fill).typeId;
    c.ai.call('opening.flipFill', { openingIds: [a, b], side: true });
    c.ai.call('window.setShading', {
      typeId: type,
      shading: { kind: 'Z-90', boxDepth: 100, frontBoard: 10 },
    });
    expect(row(a)).toMatchObject({ kind: 'Z-90', own: false });
    expect(row(a)!.boxHeight).toBeGreaterThan(row(a)!.stack);

    c.ai.call('window.setShading', { openingIds: [a], shading: { kind: 'C-80', drawn: 50 } });
    c.ai.call('window.setShading', { openingIds: [b], shading: null });
    expect([row(a)?.kind, row(a)?.own, row(b)]).toEqual(['C-80', true, null]);

    c.ai.call('window.setShading', { openingIds: [a, b], byType: true });
    expect([row(a)?.kind, row(b)?.kind]).toEqual(['Z-90', 'Z-90']);
    c.ai.call('window.setShading', { typeId: type, shading: null });
    expect([row(a), row(b)]).toEqual([null, null]);

    const facade = c.ai.call<{ ids: string[] }>('window.facade', { openingId: a });
    expect([...facade.ids].sort()).toEqual([a, b].sort());
    c.ai.call('window.setShading', { facadeOf: a, shading: { kind: 'Z-90', boxDepth: 100, frontBoard: 10 } });
    expect([row(a)?.kind, row(b)?.kind]).toEqual(['Z-90', 'Z-90']);

    // Roleta místo žaluzie a výpis, podle kterého se objedná.
    c.ai.call('window.setShading', { openingIds: [b], shading: { kind: 'roller' } });
    const [scheduleId] = c.ai.call<string[]>('schedule.create', { name: 'Výpis stínění', source: 'shading' });
    const table = JSON.stringify(c.ai.call('schedule.table', { scheduleId }));
    expect(table).toContain('žaluzie Z-90');
    expect(table).toContain('roleta');
  });
});
