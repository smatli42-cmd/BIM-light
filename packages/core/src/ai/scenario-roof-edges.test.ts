// AI scénář (STAV-strechy P3): výměry střechy, klempířské prvky, čelní prkno a žlab jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Edges {
  planes: { area: number; main: number; overhang: number }[];
  lines: { kind: string; length: number; element: string }[];
  profiles: { profile: string; edge: string; length: number }[];
}

describe('AI scénář: výměry střechy a profily po hraně (STAV-strechy P3)', () => {
  it('STAV-strechy P3 / 7: AI nastaví prkno a žlab, dotaz roof.edges vrátí plochy, hrany a délky', () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const [roofId] = c.ai.call<string[]>('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 6000 } },
      shape: 'gable',
      slope: 40,
      overhang: 500,
    });
    const q = () => c.ai.call<Edges>('roof.edges', { roofId });
    expect(q().planes.map((p) => p.main)).toEqual([39.16, 39.16]);
    expect(q().profiles).toHaveLength(0);
    c.ai.call('roofType.setEdgeProfiles', {
      typeId,
      fascia: { edges: 'eave-gable' },
      gutter: { shape: 'box', size: 150 },
    });
    const r = q();
    expect(r.profiles.filter((p) => p.profile === 'gutter').map((p) => p.length)).toEqual([11, 11]);
    expect(r.profiles.filter((p) => p.profile === 'fascia')).toHaveLength(6);
    expect(r.lines.filter((l) => l.kind === 'eave').map((l) => l.element)).toEqual([
      'Žlab hranatý 150',
      'Žlab hranatý 150',
    ]);
    c.ai.call('roofType.setEdgeProfiles', { typeId, fascia: null, gutter: null });
    expect(q().profiles).toHaveLength(0);
  });
});
