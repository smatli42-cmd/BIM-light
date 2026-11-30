// AI scénář – krov S4d (výstupy pro tesaře, 2026-11-30): jen JSON voláními krov, pozice prvků (beam.list),
// Kusovník krovu (schedule.table), výkresy krovu (roofFrame.drawings) a vypnutí značek ve stylu (style.setParts).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Table {
  rows: { kind: string; cells: Record<string, string | number> }[];
}

const P = 'rozhodnutí 11 / krov S4d';

describe(`AI scénář: ${P}`, () => {
  it(`${P} / kusovník, pozice, půdorys krovu a příčná vazba`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
    ).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 9000, y: 7000 } },
        shape: 'gable',
        slope: 40,
        refOffset: 600,
      })[0],
    );
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2' });
    const beams = c.ai.call<{ position: number }[]>('beam.list', {});
    const top = Math.max(...beams.map((b) => b.position));
    const t = c.ai.call<Table>('schedule.table', { scheduleId: 'schedule-beam-cut-list' });
    expect(t.rows.filter((r) => r.kind === 'item')).toHaveLength(top);
    const [viewId, sectionId] = c.ai.call<string[]>('roofFrame.drawings', { roofId });
    const parts = c.ai.call<{ key: string; visible: boolean }[]>('style.parts', { viewId });
    expect(parts.find((x) => x.key === 'beam.tag')?.visible).toBe(true);
    expect(c.ai.call<{ id: string; name: string }[]>('section.list', {}).map((s) => s.id)).toContain(
      sectionId,
    );
  });
});
