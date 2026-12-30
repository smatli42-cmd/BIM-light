// AI scénář rozešlé rohy (docs/akceptace-po-kontrolach-2026-12-30.md, A13): „zkontroluj rohy a oprav je“.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { aiClient } from '../testing/ai-client.ts';
import type { Wall } from '../wall/types.ts';
import { must, type Info } from './scenario-helpers.ts';

interface Issue {
  kind: string;
  wallIds: string[];
}

describe('AI scénář: rozešlé rohy', () => {
  it('návrhy 12-30 / A13: „zkontroluj rohy a oprav je“', () => {
    const first = aiClient(createEmptyProject(sequentialIds(), 'Vymyšlený dům'));
    const info = first.call<Info>('project.info');
    const typeId = must(info.wallTypes.find((t) => t.name === 'Zdivo 300')).id;
    const points = [
      { x: 0, y: 0 },
      { x: 0, y: 4000 },
      { x: 6000, y: 4000 },
    ];
    const [, top = ''] = first.call<string[]>('wall.chain', {
      storeyId: must(info.storeys[0]).id,
      ...{ typeId, points, closed: false },
    });
    // Projekt, ve kterém se roh rozešel už dřív: horní stěna začíná 500 mm od levé.
    const m = first.model();
    const wall = m.elements[top] as Wall;
    const path = { ...wall.path, start: { x: 500, y: 4000 } };
    const ai = aiClient({ ...m, elements: { ...m.elements, [top]: { ...wall, path } as Wall } });

    const gaps = () => ai.call<Issue[]>('model.check').filter((i) => i.kind === 'detached');
    const issue = must(gaps()[0]);
    expect(issue.wallIds).toContain(top);
    const other = must(issue.wallIds.find((id) => id !== top));
    ai.call('wall.move', { wallIds: [other], vector: { x: 10, y: 0 } });
    ai.call('wall.move', { wallIds: [other], vector: { x: -10, y: 0 } });
    expect(gaps()).toEqual([]);
  });
});
