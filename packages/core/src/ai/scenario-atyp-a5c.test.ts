// AI scénář – společné díly sestavy (A5c akceptační list 2, 6, 7): lavice ze 3 truhlíků jen JSON voláními –
// sestava, společný sokl, čalouněný sedák, zkrácení rozsahu, smazání soklu a kontrola dotazem assembly.list.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'A5c akceptační list';

interface Part {
  id: string;
  mark: string;
  kind: string;
  memberIds: string[];
  size: string;
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} 2, 6, 7: lavice ze 3 truhlíků – sokl, sedák, rozsah od–do, smazání soklu`, () => {
    const c = start();
    room(c);
    const box = (x: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          storeyId: c.storeyId,
          point: { x, y: 1500 },
          width: 600,
          depth: 450,
          height: 400,
          plinth: 80,
        })[0],
      );
    const ids = [box(1000), box(1600), box(2200)];
    const [aid] = c.ai.call<string[]>('assembly.create', { memberIds: ids, name: 'Lavice' });
    const [plinth] = c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
    const [seat] = c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: aid, kind: 'seat', foam: 80 });
    const parts = () => must(c.ai.call<{ sharedParts: Part[] }[]>('assembly.list', {})[0]).sharedParts;
    expect(parts().map((p) => p.kind)).toEqual(['plinth', 'seat']);
    expect(parts()[1]!.size).toBe('1800 × 450 × 98');

    c.ai.call('assembly.updateSharedPart', { id: seat, to: ids[1] });
    expect(parts()[1]!.memberIds).toEqual(ids.slice(0, 2));

    c.ai.call('assembly.removeSharedPart', { ids: [plinth] });
    expect(parts().map((p) => p.mark)).toEqual(['A04.S1']);
  });
});
