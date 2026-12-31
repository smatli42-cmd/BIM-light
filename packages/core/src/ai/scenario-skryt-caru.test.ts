// AI scénář „skryj čáru“ (docs/STAV-skryt-caru.md): AI si nejdřív ověří, co by zmizelo, skryje čáru v řezu i v půdorysu
// jedním příkazem se stejným výsledkem jako klik myší, přečte seznam a čáry vrátí.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Part {
  elementId: string;
  kind: string;
}
interface At {
  line: { length: number; parts: Part[] } | null;
}
interface Listed {
  lines: { id: string; state: string; length: number; parts: Part[] }[];
}

describe('AI scénář: skrýt čáru ve výkresu', () => {
  it('STAV-skryt-caru 3, 4, 7: ověřit, skrýt, přečíst seznam a vrátit', () => {
    const c = start();
    const { ai, viewId } = c;
    const walls = room(c);
    const [section = ''] = ai.call<string[]>('section.create', {
      start: { x: -1000, y: 2000 },
      end: { x: 7000, y: 2000 },
    });
    // Pravý okraj domu kreslí v řezu pravá zeď i konec horní zdi za rovinou.
    const at = { viewId: section, at: { x: 7300, y: 1500 } };
    const seen = must(ai.call<At>('view.lineAt', at).line ?? undefined);
    expect(seen.length).toBe(3000);
    expect(seen.parts.map((p) => p.elementId).sort()).toEqual([walls[1], walls[2]].sort());
    ai.call('view.hideLine', at);
    expect(ai.call<At>('view.lineAt', at).line).toBeNull();

    const part = { viewId, at: { x: 1000, y: 0 }, extent: 'points', to: { x: 2500, y: 0 } };
    expect(ai.call<At>('view.lineAt', part).line?.length).toBe(1500);
    ai.call('view.hideLine', part);

    const inSection = ai.call<Listed>('view.hiddenLines', { viewId: section }).lines;
    expect(inSection.map((l) => [l.state, l.length])).toEqual([['hidden', 3000]]);
    ai.call('view.unhideLines', { viewId: section, lineIds: [must(inSection[0]).id] });
    ai.call('view.unhideLines', { viewId });
    for (const id of [section, viewId])
      expect(ai.call<Listed>('view.hiddenLines', { viewId: id }).lines).toEqual([]);
  });
});
