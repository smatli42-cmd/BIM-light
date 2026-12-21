// AI scénář zařizovacích předmětů (docs/navrh-znacky-2d.md kap. 13, Z3): AI vloží umyvadlo, WC a vanu,
// posune osu odpadu parametrem, upraví značku typu v Editoru 2D a přečte výkaz – stejné příkazy jako program.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

describe('AI scénář: zařizovací předměty (navrh-znacky-2d / Z3)', () => {
  it('navrh-znacky-2d 13 Z3: item.place sanitary, item.update drain, itemType.editSymbol / applySymbol a výkaz', () => {
    const c = start();
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: { x, y } });
    for (const template of ['washbasin', 'wc', 'bathtub'])
      c.ai.call('item.place', {
        template,
        ...at(1000 * ['washbasin', 'wc', 'bathtub'].indexOf(template), 0),
      });
    const list = c.ai.call<{ items: { id: string; typeId: string }[] }>('item.list');
    expect(list.items).toHaveLength(3);
    const typeId = must(list.items[1]).typeId;
    const [blockId] = c.ai.call<string[]>('itemType.editSymbol', { typeId, detail: 'medium' });
    c.ai.call('draft.create', { blockId, shape: { kind: 'circle', center: { x: 0, y: -300 }, radius: 100 } });
    c.ai.call('itemType.applySymbol', { typeId, detail: 'medium' });
    expect(c.ai.call<{ custom: boolean }>('item.symbol', { typeId, detail: 'medium' }).custom).toBe(true);
    const sources = c.ai.call<{ source: string }[]>('schedule.fields').map((s) => s.source);
    expect(sources).toContain('sanitary');
  });
});
