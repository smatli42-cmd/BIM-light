// Panel zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 6, etapa Z1): nabídka podle makety, vkládání,
// vybraný kus (druh, míra na osu, stěna, uchycení) a meze kontroly; bez přepínače zůstává dosavadní podoba.
import { buildSample, FIXTURE_LIMITS, findSample, sequentialIds, type Id } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { elementTempViews } from '../../interaction/element-temp.ts';
import { storeyIssues } from '../../session/check-issues.ts';
import { fixtureLimits, setFixtureLimits } from '../../session/fixture-limits.ts';
import { ownParams } from '../../session/item-defaults.ts';
import { fixtureUi, openFixtures } from '../../session/fixtures.ts';
import { selectIds } from '../../session/groups.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { installPanelDom, make, panel } from '../../testing/panel.tsx';

const on = vi.hoisted(() => ({ value: true }));
vi.mock('../../flags.ts', async (original) => {
  const real = await original<typeof import('../../flags.ts')>();
  return { ...real, flag: (n: string) => (n === 'zarizovaci-predmety' ? on.value : real.flag(n)) };
});
installPanelDom();
const { FixturePanel } = await import('./FixturePanel.tsx');
const { CheckGroup } = await import('../infopanel/check-group.tsx');
const { toggleGroup } = await import('../infopanel/parts.tsx');
const { MODEL_SET } = await import('../palette/main-sets.ts');
const { paletteLevels } = await import('../palette/pal-model.ts');
const { ItemPanel } = await import('../cabinet-menu/item/ItemPanel.tsx');

const T = 'navrh-zarizovaci-predmety';
const present = <V,>(v: V | null | undefined): V => {
  if (v === null || v === undefined) throw new Error('V modelu ukázky chybí prvek');
  return v;
};
const session = (key = 'koupelna-osa') => new Session(buildSample(present(findSample(key)), sequentialIds()));
/** WC závěsné osou 450 od levého rohu horní stěny. */
function withWc() {
  const s = session();
  const id = make(s, 'item.place', { template: 'wcWall', storeyId: s.storeyId, point: { x: 450, y: 1990 } });
  expect(s.run('item.attachToWall', { itemId: id }).ok).toBe(true);
  selectIds(s, [id]);
  return { s, id };
}
const itemPanel = (s: Session, id: Id) => panel(() => <ItemPanel s={s} it={present(s.model.items[id])} />);

afterEach(() => {
  on.value = true;
  setFixtureLimits(FIXTURE_LIMITS);
});

describe(`${T} 6: nabídka a vkládání`, () => {
  it(`${T} 6 / nabídka: vlastní ikona je v paletě hned za Nábytkem, sbalení palety se nezmění`, () => {
    const labels = MODEL_SET.groups[0]?.tools.map((t) => t.label) ?? [];
    expect(labels[labels.indexOf('Zařizovací předměty') - 1]).toBe('Nábytek');
    expect(paletteLevels(MODEL_SET.groups, 48)).toEqual([1, 1, 1]);
    expect(paletteLevels(MODEL_SET.groups, 38)).toEqual([1, 1, 2]);
    expect(paletteLevels(MODEL_SET.groups, 67)).toEqual([0, 0, 1]);
  });

  it(`${T} 6 / nabídka: jen předměty, které program má, ve skupinách makety`, () => {
    const s = session();
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    expect(p.text('cm-title')).toBe('Zařizovací předmět');
    const tiles = p.show().filter((x) => /^fixture-(?!panel)/.test(x));
    expect(tiles).toEqual(
      [
        ...['umyvadlo', 'zachod', 'bidet', 'sprcha', 'vana', 'baterie'],
        ...['wallFront', 'zebrik', 'pracka', 'drez', 'slopSink'],
      ].map((x) => `fixture-${x}`),
    );
    expect(p.text('fixture-umyvadlo')).toBe('Umyvadlo4 druhy');
    expect(p.text('fixture-vana')).toBe('Vana3 druhy');
    expect(p.text('fixture-bidet')).toBe('Bidet');
    expect(['zebrik', 'pracka', 'drez', 'slopSink'].map((x) => p.text(`fixture-${x}`))).toEqual([
      'Žebříki radiátor',
      'PRPračkai sušička',
      'Dřezdo desky',
      'Výlevka',
    ]);
    expect(p.text('fixture-wallFront')).toBe('Předstěnavyplní mezeru');
    expect(p.all()).not.toContain('Vlastní');
    expect(p.text('fixture-sprcha')).toBe('Sprchažlab, vanička');
    expect(p.text('fixture-baterie')).toBe('Bateriena stěnu');
  });

  it(`${T} 6 / nabídka: vlastní zařizovací předmět projektu je ve skupině Vlastní`, () => {
    const s = session('koupelna');
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    expect(p.all()).toContain('Vlastní');
    expect(p.all()).toContain('Baterie k umyvadlu na desku');
  });

  it(`${T} 3: závěsné WC má v panelu Horní hranu 400 (hrana mísy), uloží se sedátko o 40 výš`, () => {
    const s = session();
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-zachod');
    expect(p.all()).toContain('Horní hrana');
    expect(p.all()).not.toContain('Výška sedátka');
    p.type('fixture-param-seat', '410');
    expect(ownParams(fixtureUi(s).item)?.['seat']).toBe(450);
    p.show();
    p.type('fixture-param-seat', '900');
    expect(ownParams(fixtureUi(s).item)?.['seat']).toBe(520);
    p.click('fixture-kind-wc');
    expect(p.all()).toContain('Výška sedátka');
  });

  it(`${T} 6 / vkládání: druh, míry a míra na osu v panelu, šipka se vrátí na druhy`, () => {
    const s = session();
    const plan = attachPlan(s);
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-zachod');
    expect(p.text('fixture-tool')).toBe('WC závěsnéNajeďte ke stěně, napište míru na osu, Enter.');
    p.click('fixture-kind-wc');
    expect(fixtureUi(s).template).toBe('wc');
    p.click('fixture-kind-wcWall');
    p.type('fixture-param-width', '400');
    const q = s.viewport.toScreen({ x: 700, y: 1700 });
    plan.controller.move(at(q.x, q.y));
    for (const key of ['4', '5', '0']) plan.controller.key({ key, shift: false, ctrl: false, alt: false });
    p.show();
    expect(p.text('fixture-axis')).toContain('Osa od rohu vlevo: 450');
    plan.controller.key({ key: 'Enter', shift: false, ctrl: false, alt: false });
    expect(Object.values(s.model.items).at(-1)?.params['width']).toBe(400);
    p.show();
    expect(p.text('cm-title')).toBe('Zařizovací předmět');
    p.click('fixture-umyvadlo');
    p.click('cm-back');
    expect(p.text('cm-title')).toBe('Zařizovací předmět');
  });

  it(`${T} 5 / sprcha: dlaždice a klik u rohu = 2 kliknutí, druhy Se žlabem, S vaničkou, Zástěna`, () => {
    const s = session();
    const plan = attachPlan(s);
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-sprcha');
    expect(p.show().filter((x) => x.startsWith('fixture-kind-'))).toEqual(
      ['shower', 'showerTray', 'showerScreen'].map((x) => `fixture-kind-${x}`),
    );
    const q = s.viewport.toScreen({ x: 200, y: 1900 });
    plan.controller.move(at(q.x, q.y));
    plan.controller.down(at(q.x, q.y));
    const it = present(Object.values(s.model.items).at(-1));
    expect(s.model.itemTypes[it.typeId]?.source).toEqual({ template: 'shower' });
    expect(it.point).toMatchObject({
      x: expect.closeTo(450, 3) as number,
      y: expect.closeTo(2000, 3) as number,
    });
    expect(it.mirrored).toBe(false);
  });

  it(`${T} 4 / sprcha: šířka dveří je v panelu jen s dveřmi, výška zástěny jen se zástěnou`, () => {
    const s = session();
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-sprcha');
    const has = (k: string) => p.show().includes(`fixture-param-${k}`);
    expect([has('door'), has('height'), has('head')]).toEqual([false, true, true]);
    p.click('fixture-param-pane-S dveřmi');
    expect(has('door')).toBe(true);
    p.click('fixture-param-pane-Bez');
    p.click('fixture-param-tap-Bez');
    expect([has('door'), has('height'), has('head'), has('axis')]).toEqual([false, false, false, false]);
  });

  it(`${T} 4 / baterie: na stěnu a podomítková ke stěně, stojánková do desky`, () => {
    const s = session();
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-baterie');
    expect(p.text('fixture-tool')).toContain('ke stěně');
    expect(p.show()).not.toContain('fixture-param-head');
    p.click('fixture-kind-tapConcealed');
    expect(p.show()).toContain('fixture-param-head');
    p.click('fixture-kind-tapDeck');
    expect(p.text('fixture-tool')).toContain('desku');
  });

  it(`${T} 6 / vkládání: mísa na desku a dřez mají dál osazení do desky`, () => {
    const s = session();
    openFixtures(s);
    const p = panel(() => <FixturePanel s={s} />);
    p.click('fixture-drez');
    expect(p.text('fixture-tool')).toContain('desku');
    expect(p.show().some((x) => x.startsWith('item-new-seating'))).toBe(true);
    expect(p.show()).not.toContain('fixture-axis');
  });
});

describe(`${T} 6: vybraný předmět`, () => {
  it(`${T} 6: míra na osu v panelu posune předmět po stěně, soused stojí`, () => {
    const { s, id } = withWc();
    const p = itemPanel(s, id);
    expect(p.all()).toContain('Osa od rohu vlevo');
    p.type('fixture-axis-left', '700');
    expect(s.model.items[id]?.point.x).toBeCloseTo(700, 6);
    p.type('fixture-axis-right', '900');
    expect(s.model.items[id]?.point.x).toBeCloseTo(2100, 6);
    expect(p.text('fixture-ok')).toMatch(/^✓ Volno vpředu .+, stačí 500\. Dveře nezasahují\.$/);
  });

  it(`${T} 6: druh Závěsné / Stojící, osa a stěna zůstanou`, () => {
    const { s, id } = withWc();
    const p = itemPanel(s, id);
    p.click('fixture-kind-wc');
    const it = s.model.items[id];
    expect(s.model.itemTypes[it?.typeId ?? '']?.source).toEqual({ template: 'wc' });
    expect(it?.point.x).toBeCloseTo(450, 6);
    expect(it?.mount?.kind).toBe('face');
  });

  it(`${T} 6: řádek Stěna otevře uložení a Uvolnit předmět uvolní na místě`, () => {
    const { s, id } = withWc();
    const p = itemPanel(s, id);
    expect(p.text('fixture-wall')).toContain('jde s ní');
    p.click('fixture-wall');
    p.click('item-mount-free');
    expect(s.model.items[id]?.mount?.kind).not.toBe('face');
    expect(s.model.items[id]?.point.x).toBeCloseTo(450, 6);
  });

  it(`${T} 6: starší volný kus má Uchytit ke stěně; dál než 300 mm řekne proč to nejde`, () => {
    const s = session();
    const old = present(Object.values(s.model.items).find((x) => x.mount?.kind !== 'face'));
    selectIds(s, [old.id]);
    const p = itemPanel(s, old.id);
    expect(p.show()).not.toContain('fixture-attach-why');
    s.run('item.update', { itemId: old.id, point: { x: 400, y: 500 } });
    p.show();
    expect(p.text('fixture-attach-why')).toContain('400 mm daleko');
    p.click('fixture-attach');
    expect(s.model.items[old.id]?.point.x).toBe(400);
    expect(s.toasts.at(-1)?.text).toContain('400 mm daleko');
    s.run('item.update', { itemId: old.id, point: { x: 100, y: 500 } });
    p.show();
    p.click('fixture-attach');
    expect(s.model.items[old.id]?.point).toEqual({ x: 0, y: 500 });
    expect(s.model.items[old.id]?.mount?.kind).toBe('face');
  });

  it(`${T} 6: dočasná kóta uchyceného předmětu měří na osu a přepíše ji`, () => {
    const { s, id } = withWc();
    const dims = elementTempViews(s, s.model) ?? [];
    expect(dims.map((d) => d.text.replace(/\s/g, ''))).toEqual(['450', '2550']);
    dims[0]?.edit?.(600);
    expect(s.model.items[id]?.point.x).toBeCloseTo(600, 6);
  });
});

describe(`${T} 6: kontrola, meze a přepínač`, () => {
  const near = () => {
    const s = session();
    const id = make(s, 'item.place', {
      template: 'wcWall',
      storeyId: s.storeyId,
      point: { x: 300, y: 2000 },
    });
    return { s, id };
  };
  it(`${T} 6: osa blíž než 450 je ve výpisu kontroly, změněná mez ji pustí`, () => {
    const { s, id } = near();
    const kinds = () => storeyIssues(s).map((i) => i.kind);
    expect(kinds()).toContain('fixtureAxis');
    toggleGroup(s, 'kontr');
    const p = panel(() => <CheckGroup s={s} />);
    expect(p.show()).not.toContain('fixture-limits-reset');
    p.pick('fixture-limit-axis', '300');
    expect(fixtureLimits().axis).toBe(300);
    expect(kinds()).not.toContain('fixtureAxis');
    p.click('fixture-limits-reset');
    expect(fixtureLimits()).toEqual(FIXTURE_LIMITS);
    selectIds(s, [id]);
    expect(itemPanel(s, id).text('fixture-issues')).toContain('stačí 450');
  });

  it(`${T} 6: bez přepínače se nové nálezy, údaje ani kóty neukazují`, () => {
    const { s, id } = near();
    on.value = false;
    toggleGroup(s, 'kontr');
    expect(panel(() => <CheckGroup s={s} />).show()).not.toContain('fixture-limits');
    expect(storeyIssues(s).filter((i) => i.kind.startsWith('fixture'))).toEqual([]);
    selectIds(s, [id]);
    s.run('item.attachToWall', { itemId: id });
    expect(elementTempViews(s, s.model)).toBeNull();
    expect(
      itemPanel(s, id)
        .show()
        .filter((x) => x.startsWith('fixture-')),
    ).toEqual([]);
  });
});
