// Kombinace přepisů příkazem a druhy prvků v pravidlech (nálezy z praxe 2027-01-01).
import { describe, expect, it } from 'vitest';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/index.ts';
import { ELEMENT_KINDS, rulesFor } from '../../rules/cross-rules.ts';
import { ownGraphicFacts } from '../../rules/graphic-facts.ts';
import { itemsOfKind, type ModelItem } from '../../rules/items.ts';
import { RULE_KINDS } from '../../rules/rule-categories.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { matches } from '../../style/conditions.ts';
import { exportDisplayPackage, parseDisplayPackage } from '../../style/package.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { sequentialIds } from '../../ids/index.ts';

const T = 'nálezy z praxe 2027-01-01';
const rule = (f: Fixture, name: string, value: string): Id =>
  f.run('rule.create', {
    name,
    conditions: [{ property: 'category', op: 'eq', value }],
    effect: { fillColor: '#d9d9d9' },
  })[0]!;

describe(`${T} / kombinace přepisů příkazem (základ 30)`, () => {
  it(`${T}: založit z pravidel i z jiné kombinace, použít v pohledu, upravit, smazat`, () => {
    const f = fixture();
    const [a, b] = [rule(f, 'A', 'slab'), rule(f, 'B', 'wall')];
    const [one = ''] = f.run('overrideCombination.create', { name: 'Jedna', ruleIds: [a] });
    const [two = ''] = f.run('overrideCombination.create', {
      name: 'Dvě',
      ruleIds: [b],
      fromCombinationId: one,
    });
    const combos = () => f.model.display.overrideCombinations;
    expect(combos()[two]?.ruleIds).toEqual([b, a]);
    f.run('view.setOverrideCombination', { viewId: f.viewId, combinationId: two });
    f.run('overrideCombination.update', { combinationId: two, name: 'Bez desek', ruleIds: [b] });
    expect(combos()[two]).toEqual({ id: two, name: 'Bez desek', ruleIds: [b] });
    f.run('overrideCombination.delete', { combinationId: two });
    expect(combos()[two]).toBeUndefined();
    expect(f.model.views[f.viewId]?.local).toEqual({});
    expect(f.model.display.rules[b]).toBeDefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it(`${T}: stejný název, cizí pravidlo, filtr rekonstrukce a kombinace stylu se odmítnou`, () => {
    const f = fixture();
    const d = f.model.display;
    const all = Object.values(d.overrideCombinations);
    const ofStyle = d.styles[f.style('Studie')]!.overrideCombinationId;
    const phase = all.find((c) => c.phase)!.id;
    const no = (name: string, p: unknown) => expect(f.editor.execute(name, p).ok, name).toBe(false);
    no('overrideCombination.create', { name: d.overrideCombinations[ofStyle]!.name });
    no('overrideCombination.create', { name: 'X', ruleIds: ['nic'] });
    no('overrideCombination.update', { combinationId: phase, name: 'X' });
    no('overrideCombination.delete', { combinationId: ofStyle });
  });
});

describe(`${T} / druh prvku v pravidle`, () => {
  const model = (() => {
    const f = fixture();
    const room = { storeyId: f.storeyId, start: { x: 0, y: 0 }, end: { x: 600, y: 0 } };
    f.run('beamBox.create', { ...room, width: 200, depth: 150 });
    return { box: f.model, house: buildSample(findSample('dum')!, sequentialIds(7)) };
  })();
  const hit = (value: string, it: ModelItem) => {
    const m = it.kind === 'beamBox' ? model.box : model.house;
    const facts = ownGraphicFacts(m, it);
    return facts && matches({ property: 'category', op: 'eq', value }, facts);
  };
  const first = (kind: (typeof ELEMENT_KINDS)[number]) =>
    itemsOfKind(kind === 'beamBox' ? model.box : model.house, kind)[0] as ModelItem | undefined;

  it(`${T}: kaslík jde vybrat sám (beamBox) a dál patří i do podhledů (ceiling)`, () => {
    const box = first('beamBox')!;
    expect(hit('beamBox', box)).toBe(true);
    expect(hit('ceiling', box)).toBe(true);
    expect(hit('beamBox', first('ceiling')!)).toBe(false);
  });

  it(`${T}: každý druh s vlastní kresbou jde v pravidle vybrat svou kategorií nebo druhem`, () => {
    for (const kind of ELEMENT_KINDS) {
      const it = first(kind);
      const { category } = rulesFor(kind);
      if (!it || !category || kind === 'drain') continue;
      if (kind !== 'opening') expect(hit(category, it), `${kind} › ${category}`).toBe(true);
      if (RULE_KINDS.includes(kind)) expect(hit(kind, it), kind).toBe(true);
    }
  });

  it(`${T}: pravidlo s druhem přežije export a import nastavení zobrazení`, () => {
    const f = fixture();
    const id = rule(f, 'Kaslíky', 'beamBox');
    const back = parseDisplayPackage(exportDisplayPackage(f.model.display));
    expect(back.ok && back.settings.rules[id]?.disabled).toBeFalsy();
    expect(back.ok).toBe(true);
  });
});
