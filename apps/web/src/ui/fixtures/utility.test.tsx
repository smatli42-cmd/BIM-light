// Technika a teplo v panelu (docs/navrh-zarizovaci-predmety, maketa scény Nabídka; etapa Z5 B): pračka, dřez s odkapem,
// výlevka a otopný žebřík – druhy, vložení klikem, vývody; bez přepínače v nabídkách nejsou.
import { buildSample, findSample, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { onlyFixtureTool, openFixtures } from '../../session/fixtures.ts';
import { selectIds } from '../../session/groups.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { installPanelDom, panel } from '../../testing/panel.tsx';

vi.mock('../../flags.ts', async (original) => {
  const real = await original<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => n === 'zarizovaci-predmety' || real.flag(n) };
});
installPanelDom();
const { FixturePanel } = await import('./FixturePanel.tsx');
const { ItemPanel, panelItem } = await import('../cabinet-menu/item/ItemPanel.tsx');

const T = 'navrh-zarizovaci-predmety, maketa';
const present = <V,>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('V modelu ukázky chybí prvek');
  return v;
};
const opened = () => {
  const s = new Session(buildSample(present(findSample('technicka-mistnost')), sequentialIds()));
  openFixtures(s);
  return { s, p: panel(() => <FixturePanel s={s} />) };
};
const kinds = (p: ReturnType<typeof opened>['p']) =>
  p
    .show()
    .filter((x) => x.startsWith('fixture-kind-'))
    .map((x) => p.text(x));
const byTemplate = (s: Session, template: string) =>
  present(
    Object.values(s.model.items).find((i) => {
      const source = s.model.itemTypes[i.typeId]?.source;
      return source && 'template' in source && source.template === template;
    }),
  );

describe(`${T}: technika a teplo`, () => {
  it(`${T}: Žebřík má druhy Žebřík a Radiátor, Pračka i Sušičku, Dřez S odkapem a Jednoduchý`, () => {
    const { p } = opened();
    const want = {
      zebrik: ['Žebřík', 'Radiátor'],
      pracka: ['PRPračka', 'SUSušička'],
      drez: ['S odkapem', 'Jednoduchý'],
    };
    for (const [tile, names] of Object.entries(want)) {
      p.click(`fixture-${tile}`);
      expect(kinds(p)).toEqual(names);
      p.click('cm-back');
    }
    p.click('fixture-slopSink');
    expect(kinds(p)).toEqual([]);
    expect(p.text('fixture-tool')).toContain('Výlevka');
  });

  it(`${T}: žebřík = klik na dlaždici a klik u stěny, visí 500 nad podlahou`, () => {
    const { s, p } = opened();
    const plan = attachPlan(s);
    p.click('fixture-zebrik');
    const q = s.viewport.toScreen({ x: 3500, y: 1000 });
    plan.controller.move(at(q.x, q.y));
    plan.controller.down(at(q.x, q.y));
    const last = present(Object.values(s.model.items).at(-1));
    expect(last).toMatchObject({
      elevation: 500,
      params: { width: 450, height: 1500 },
      mount: { kind: 'face' },
    });
  });

  it(`${T}: vybraná pračka má Vývody a Na sobě se sušičkou, dřez Odkap, výlevka jen odpad`, () => {
    const { s } = opened();
    const show = (id: Id) => panel(() => <ItemPanel s={s} it={present(s.model.items[id])} />);
    const washer = byTemplate(s, 'washer').id;
    selectIds(s, [washer]);
    s.setTool('select');
    expect(panelItem(s)?.id).toBe(washer);
    const p = show(washer);
    expect(p.text('fixture-outlets')).toContain('voda 500, odpad 550');
    expect(p.all()).toContain('Na sobě se sušičkou');
    p.click('cm-item-poloha');
    expect(p.show()).toContain('cm-item-rotation');
    expect(p.show()).not.toContain('cm-item-mark');
    p.click('cm-back');
    p.click('fixture-kind-dryer');
    expect(s.model.itemTypes[present(s.model.items[washer]).typeId]?.source).toEqual({ template: 'dryer' });
    const sink = show(byTemplate(s, 'kitchenSink').id);
    expect(sink.all()).toContain('Odkap');
    expect(sink.text('fixture-outlets')).toContain('voda 580, rozteč');
    expect(show(byTemplate(s, 'slopSink').id).text('fixture-outlets')).toContain('odpad 180');
  });

  it(`${T}: nové druhy jsou jen v nástroji za přepínačem, starý dřez a radiátor i v Nábytku`, () => {
    const now = ['kitchenSink', 'slopSink', 'washer', 'dryer', 'towelRadiator', 'sink', 'radiator'];
    expect(now.filter(onlyFixtureTool)).toEqual(now.slice(0, 5));
  });
});
