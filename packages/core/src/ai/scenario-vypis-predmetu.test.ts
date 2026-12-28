// AI scénář výpisu zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 6, etapa Z6): „dej WC výrobek, označ
// předměty v koupelně a udělej výpis i legendu“. Klient zná jen nástroje a JSON.
import { describe, expect, it } from 'vitest';
import { mockupBath } from '../fixture/test-bath.ts';
import type { Id } from '../ids/index.ts';
import { must } from './scenario-helpers.ts';

const T = 'navrh-zarizovaci-predmety 6';

interface Row {
  values: Record<string, unknown>;
}

describe(`AI scénář: ${T} výpis`, () => {
  it(`${T}: výrobek u typu, štítky v půdorysu, výpis a z něj legenda`, () => {
    const c = mockupBath();
    const wc = c.ai
      .call<{ items: { id: Id; typeId: Id }[] }>('item.list', {})
      .items.find((x) => x.id === c.wc);
    const typeId = must(wc).typeId;
    c.ai.call('itemType.update', { typeId, maker: 'Laufen', code: 'H820', description: 'WC bez okraje' });
    expect(c.ai.call<Id[]>('fixture.tag', { roomId: c.roomId })).toHaveLength(3);

    const fields = ['mark', 'description', 'dims', 'connections', 'maker', 'code', 'count'];
    const [scheduleId] = c.ai.call<Id[]>('schedule.create', {
      ...{ name: 'Výpis zařizovacích předmětů', source: 'sanitary', fields },
      ...{ groupBy: fields.slice(0, -1), itemize: false, sortBy: 'mark', picture: { on: true } },
    });
    const table = c.ai.call<{ rows: Row[] }>('schedule.table', { scheduleId });
    expect(JSON.stringify(table)).toContain('WC bez okraje');
    expect(JSON.stringify(table)).toContain('Laufen');
    c.ai.call('schedule.update', { scheduleId, form: 'cards' });
    expect(c.ai.model().schedules[must(scheduleId)]).toMatchObject({ form: 'cards', source: 'sanitary' });

    c.ai.call('item.delete', { itemIds: [c.wc] });
    const labels = Object.values(c.ai.model().drafts).filter((d) => d.shape.kind === 'label');
    expect(labels).toHaveLength(2);
  });
});
