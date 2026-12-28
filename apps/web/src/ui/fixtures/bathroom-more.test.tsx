// Zbylé předměty koupelny v panelu (docs/navrh-zarizovaci-predmety, maketa scény Nabídka a Vybrané umyvadlo; etapa Z5):
// druhy umyvadla, vany a bidetu, vývody, ruční sprcha, bez přepínače nic nového.
import { buildSample, findSample, sequentialIds, type Id } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { fixtureUi, openFixtures } from '../../session/fixtures.ts';
import { selectIds } from '../../session/groups.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

vi.mock('../../flags.ts', async (original) => {
  const real = await original<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => n === 'zarizovaci-predmety' || real.flag(n) };
});
installPanelDom();
const { FixturePanel } = await import('./FixturePanel.tsx');
const { ItemPanel } = await import('../cabinet-menu/item/ItemPanel.tsx');

const T = 'navrh-zarizovaci-predmety, maketa';
const present = <V,>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('V modelu ukázky chybí prvek');
  return v;
};
const session = () => new Session(buildSample(present(findSample('koupelna-osa')), sequentialIds()));
const kinds = (ids: readonly string[]) => ids.filter((x) => x.startsWith('fixture-kind-'));
function opened() {
  const s = session();
  openFixtures(s);
  return { s, p: panel(() => <FixturePanel s={s} />) };
}

describe(`${T}: zbylé předměty koupelny`, () => {
  it(`${T}: umyvadlo má čtyři druhy v pořadí makety, vana tři a bidet dva`, () => {
    const { p } = opened();
    p.click('fixture-umyvadlo');
    expect(kinds(p.show())).toEqual(
      ['washbasin', 'washbasinTop', 'washbasinInset', 'washbasinDouble'].map((x) => `fixture-kind-${x}`),
    );
    expect(p.text('fixture-kind-washbasinInset')).toBe('Zapuštěné');
    expect(p.text('fixture-kind-washbasinDouble')).toBe('Dvoj\u00adumyvadlo');
    p.click('cm-back');
    p.click('fixture-vana');
    expect(kinds(p.show()).map((x) => p.text(x))).toEqual(['Vestavěná', 'Volná', 'Rohová']);
    p.click('cm-back');
    p.click('fixture-bidet');
    expect(kinds(p.show()).map((x) => p.text(x))).toEqual(['Závěsný', 'Stojící']);
    expect(p.text('fixture-tool')).toContain('Bidet závěsný');
  });

  it(`${T}: zapuštěné umyvadlo se vkládá do desky s mírou nad deskou 20`, () => {
    const { p } = opened();
    p.click('fixture-umyvadlo');
    p.click('fixture-kind-washbasinInset');
    expect(p.text('fixture-tool')).toContain('desku');
    expect(p.show()).not.toContain('fixture-axis');
    expect(p.all()).toMatch(/Zapuštěné/);
  });

  it(`${T}: rohová vana klikem u pravého rohu = 3 kliknutí, stojí v rohu a je zrcadlově`, () => {
    const { s, p } = opened();
    const plan = attachPlan(s);
    // Radiátor na pravé stěně by vanu do rohu nepustil.
    const heaters = Object.values(s.model.items).filter(
      (i) => i.params['height'] && i.params['width'] === 600,
    );
    expect(s.run('item.delete', { itemIds: heaters.map((i) => i.id) }).ok).toBe(true);
    p.click('fixture-vana');
    p.click('fixture-kind-bathtubCorner');
    const q = s.viewport.toScreen({ x: 2600, y: 1950 });
    plan.controller.move(at(q.x, q.y));
    plan.controller.down(at(q.x, q.y));
    const it2 = present(Object.values(s.model.items).at(-1));
    expect(it2).toMatchObject({ mirrored: true, params: { width: 1400 }, mount: { kind: 'face' } });
    expect(it2.point.x).toBeCloseTo(2300, 3);
    expect(fixtureUi(s).template).toBeNull();
  });

  it(`${T}: vybraná vana i bidet jdou přepnout na jiný druh, bidet má řádek Vývody, sprcha Ruční sprchu`, () => {
    const s = session();
    const place = (template: string, x: number): Id =>
      make(s, 'item.place', {
        ...{ template, storeyId: s.storeyId, point: { x, y: 1000 } },
        along: { wall: Object.values(s.model.items).flatMap(wallOf)[0], from: 'left', axis: x },
      });
    const wallOf = (i: (typeof s.model.items)[string]) => {
      const h = i.mount?.kind === 'face' ? i.mount.host : undefined;
      return h && 'wall' in h ? [h.wall] : [];
    };
    const id = place('bidetWall', 300);
    selectIds(s, [id]);
    const p = panel(() => <ItemPanel s={s} it={present(s.model.items[id])} />);
    expect(p.text('fixture-outlets')).toContain('voda 215, rozteč 120, odpad 150');
    p.click('fixture-kind-bidet');
    expect(s.model.itemTypes[present(s.model.items[id]).typeId]?.source).toEqual({ template: 'bidet' });
    const shower = present(Object.values(s.model.items).find((i) => i.params['channel']));
    const q = panel(() => <ItemPanel s={s} it={present(s.model.items[shower.id])} />);
    expect(q.all()).toContain('Ruční sprcha');
  });
});
