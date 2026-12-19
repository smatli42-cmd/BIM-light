// AI scénář – editor sestavy (A5d akceptační list 8): AI zjistí polohu kusů a dílů po ose sestavy dotazem
// assembly.list a konec soklu prodlouží stejným příkazem, jaký zapíše tažení úchopu myší.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'A5d akceptační list';

interface Span {
  id: string;
  mark: string;
  axis: { x0: number; x1: number };
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} 8: polohy po ose a prodloužení soklu o 120 mm`, () => {
    const c = start();
    room(c);
    const box = (x: number, width: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          storeyId: c.storeyId,
          point: { x, y: 1500 },
          width,
          depth: 560,
          height: 820,
          plinth: 100,
        })[0],
      );
    const ids = [box(1000, 600), box(1600, 800)];
    const [aid] = c.ai.call<string[]>('assembly.create', { memberIds: ids, name: 'Linka' });
    const [plinth] = c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
    type A = { members: Span[]; sharedParts: Span[] };
    const list = () => must(c.ai.call<A[]>('assembly.list', { assemblyId: aid })[0]);
    const [a, b] = list().members;
    expect(must(b).axis.x0 - must(a).axis.x0).toBe(600);
    expect(must(b).axis.x1 - must(a).axis.x0).toBe(1400);
    const before = must(list().sharedParts[0]).axis;
    c.ai.call('assembly.updateSharedPart', { id: plinth, startOffset: 120 });
    const after = must(list().sharedParts[0]).axis;
    expect(before.x0 - after.x0).toBe(120);
    expect(after.x1).toBe(before.x1);

    // Připomínka A5d (sokl): zapuštění a délka vratek stejným příkazem jako úchop čela a pole v panelu.
    c.ai.call('assembly.updateSharedPart', { id: plinth, overhang: 0, depth: 300 });
    type P = { params: { overhang?: number; depth?: number } };
    const sp = must(c.ai.call<{ sharedParts: P[] }[]>('assembly.list', { assemblyId: aid })[0]).sharedParts;
    expect(must(sp[0]).params).toMatchObject({ overhang: 0, depth: 300 });
  });

  it(`${P} + připomínka 3: vlastní kóta od kusu ke konci soklu, přepsané číslo sokl posune`, () => {
    const c = start();
    room(c);
    const box = (x: number) =>
      must(
        c.ai.call<string[]>('cabinet.create', {
          storeyId: c.storeyId,
          point: { x, y: 1500 },
          width: 600,
          depth: 560,
          height: 820,
          plinth: 100,
        })[0],
      );
    const [aid] = c.ai.call<string[]>('assembly.create', {
      memberIds: [box(1000), box(1600)],
      name: 'Linka',
    });
    const [plinth] = c.ai.call<string[]>('assembly.addSharedPart', { assemblyId: aid, kind: 'plinth' });
    c.ai.call('assembly.updateSharedPart', { id: plinth, startOffset: 120 });
    type D = { id: string; value: number };
    type A = { members: Span[]; sharedParts: Span[]; dims: D[] };
    const list = () => must(c.ai.call<A[]>('assembly.list', { assemblyId: aid })[0]);
    const x0 = must(list().members[0]).axis.x0;
    const p0 = must(list().sharedParts[0]).axis.x0;
    const [k] = c.ai.call<string[]>('assembly.addDim', {
      assemblyId: aid,
      view: 'plan',
      points: [
        { x: x0, y: 0 },
        { x: p0, y: 0 },
      ],
      offset: -300,
    });
    expect(must(list().dims[0]).value).toBe(120);
    c.ai.call('assembly.setDimValue', { assemblyId: aid, dimId: k, value: 50, move: plinth });
    expect(must(list().sharedParts[0]).axis.x0).toBe(x0 - 50);
    expect(must(list().dims[0]).value).toBe(50);
    c.ai.call('assembly.deleteDims', { assemblyId: aid, dimIds: [k] });
    expect(list().dims).toEqual([]);
  });
});
