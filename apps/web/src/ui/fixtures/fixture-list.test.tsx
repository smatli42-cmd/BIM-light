// Štítky, výpis a výrobek (docs/navrh-zarizovaci-predmety.md, etapa Z6; akceptační list v STAV-zarizovaci-predmety).
import { buildSample, findSample, FIXTURE_LIST, sequentialIds, type Room } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../../flags.ts', async (original) => {
  const real = await original<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => (n === 'zarizovaci-predmety' ? on.value : real.flag(n)) };
});
installPanelDom();
const { RoomFixtures } = await import('./RoomFixtures.tsx');
const { ItemPanel } = await import('../cabinet-menu/item/ItemPanel.tsx');
const { ScheduleSettings } = await import('../schedule/ScheduleSettings.tsx');
const { ScheduleInfo } = await import('../infopanel/ScheduleInfo.tsx');
const { newSchedule } = await import('../content-list/new-schedule.ts');

const T = 'navrh-zarizovaci-predmety Z6';
const has = (p: { show: () => string[] }, id: string) => p.show().includes(id);
const present = <V,>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('V modelu ukázky chybí prvek');
  return v;
};
const session = () => new Session(buildSample(present(findSample('koupelna-osa')), sequentialIds()));
const roomPanel = (s: Session) => {
  const r: Room = present(Object.values(s.model.rooms).find((x) => x.name === 'Koupelna 2'));
  return panel(() => <RoomFixtures s={s} r={r} />);
};
const itemPanel = (s: Session, template: string) => {
  const it = present(
    Object.values(s.model.items).find((i) => {
      const source = present(s.model.itemTypes[i.typeId]).source;
      return 'template' in source && source.template === template;
    }),
  );
  return { it, p: panel(() => <ItemPanel s={s} it={present(s.model.items[it.id])} />) };
};
const lists = (s: Session) => Object.values(s.model.schedules).filter((d) => d.source === 'sanitary');
const settings = (s: Session) => panel(() => <ScheduleSettings s={s} def={present(lists(s)[0])} />);

afterEach(() => {
  on.value = true;
});

describe(`${T}: štítky a výpis v panelu místnosti`, () => {
  it(`${T}: Štítky jedním klikem přidá a dalším smaže, řádek ukazuje označení`, () => {
    const s = session();
    const p = roomPanel(s);
    expect(p.text('fixture-tags')).toMatch(/^Štítky.*WC\d.*–$/);
    p.click('fixture-tags');
    expect(p.text('fixture-tags')).toMatch(/✓$/);
    p.click('fixture-tags');
    expect(p.text('fixture-tags')).toMatch(/–$/);
  });

  it(`${T}: Výpis založí jeden výkaz projektu se značkou a podruhé ho jen otevře`, () => {
    const s = session();
    const p = roomPanel(s);
    expect(p.text('fixture-list')).toBe('Výpis zařizovacích předmětů');
    p.click('fixture-list');
    p.click('fixture-list');
    const all = lists(s);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ name: FIXTURE_LIST.name, source: 'sanitary', picture: { on: true } });
  });
});

describe(`${T}: Výrobek a výpis`, () => {
  it(`${T}: výrobce, kód a popis zapíše k typu, prázdný popis ukáže složený`, () => {
    const s = session();
    const { it, p } = itemPanel(s, 'washbasin');
    expect(p.text('fixture-product')).toMatch(/Výrobek a výpis\s*výrobce, kód, poznámka/);
    p.click('fixture-product');
    expect(p.text('cm-page')).toContain('Umyvadlo závěsné, baterie stojánková');
    p.type('product-maker', 'Laufen');
    p.type('product-code', 'H820');
    p.type('product-description', 'Umyvadlo bílé');
    expect(s.model.itemTypes[it.typeId]?.product).toEqual({
      ...{ maker: 'Laufen', code: 'H820', description: 'Umyvadlo bílé' },
    });
    p.click('cm-back');
    expect(p.text('fixture-product')).toContain('Laufen H820');
  });

  it(`${T}: společný typ řekne kolika kusů se týká a kus jde oddělit`, () => {
    const s = session();
    const first = itemPanel(s, 'wcWall').it;
    make(s, 'selection.copy', { itemIds: [first.id], vector: { x: 0, y: -900 } });
    const n = Object.values(s.model.items).filter((x) => x.typeId === first.typeId).length;
    expect(n).toBeGreaterThan(1);
    const { p } = itemPanel(s, 'wcWall');
    p.click('fixture-product');
    expect(p.text('cm-page')).toContain(`Platí pro všech ${n} kusů`);
    p.click('product-own-type');
    expect(s.model.items[first.id]?.typeId).not.toBe(first.typeId);
    expect(has(p, 'product-own-type')).toBe(false);
  });
});

describe(`${T}: nastavení výkazu`, () => {
  it(`${T}: nový výkaz předmětů je výpis; nabízí podobu a měřítko, ne kóty a pohled`, () => {
    const s = session();
    newSchedule(s, 'sanitary');
    const p = settings(s);
    expect(['schedule-look', 'schedule-picture-scale', 'schedule-field-maker'].map((k) => has(p, k))).toEqual(
      [...[true, true, true]],
    );
    expect(
      ['schedule-picture-dims-', 'schedule-picture-side', 'schedule-min-opening'].map((k) => has(p, k)),
    ).toEqual([...[false, false, false]]);
    p.click('schedule-form-cards');
    expect(lists(s)[0]?.form).toBe('cards');
  });

  it(`${T}: bez přepínače zůstává výkaz i panely jako dřív`, () => {
    on.value = false;
    const s = session();
    newSchedule(s, 'sanitary');
    const def = present(lists(s)[0]);
    expect([def.name, def.fields.includes('dims'), !!def.picture?.on]).toEqual(['Nový výkaz', false, false]);
    const p = settings(s);
    expect(
      ['schedule-look', 'schedule-field-maker', 'schedule-field-size', 'schedule-min-opening'].map((k) =>
        has(p, k),
      ),
    ).toEqual([false, false, true, true]);
    expect(p.text('schedule-group')).not.toMatch(/Popis|Připojení|Výrobce/);
    expect(panel(() => <ScheduleInfo s={s} d={def} />).all()).not.toContain('Vzhled');
    expect(has(itemPanel(s, 'washbasin').p, 'fixture-product')).toBe(false);
  });
});
