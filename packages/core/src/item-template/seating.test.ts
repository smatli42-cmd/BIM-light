// Osazení v jazyku vlastních šablon (základ 19, uživatel 2026-12-22): povolené volby, výška nad deskou vzorcem,
// kontrola zápisu, úpravy v editoru a přepočet kusů.
import { describe, expect, it } from 'vitest';
import { ROUND_BASIN } from '../samples/item-template-round.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { CustomTemplateDef } from './custom-types.ts';
import { renameKey, useText } from './edit/map-formulas.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { templateLanguage } from './language.ts';

const N = 'základ 19 osazení v jazyku šablon';
const DEF: CustomTemplateDef = {
  ...ROUND_BASIN,
  seating: { kinds: ['recessed', 'under'], above: 'výška / 7', maxAbove: 'výška - 40' },
};

/** Plný válec místo mísy. */
const SOLID: CustomTemplateDef['parts'][number] = {
  ...{ id: 'm', name: 'Mísa', role: 'body', shape: { kind: 'cylinder', axis: 'z' } },
  ...{ x: 0, y: 0, z: 0, dx: 'průměr', dy: 'průměr', dz: 'výška' },
};

function placed(f: Fixture, d: CustomTemplateDef = DEF) {
  const [cab] = f.run('cabinet.create', {
    ...{ storeyId: f.storeyId, point: { x: 0, y: 0 } },
    ...{ width: 900, height: 870, depth: 600, plinth: 100 },
  });
  const [wt] = f.run('worktop.create', { cabinetIds: [cab] });
  const [tpl] = f.run('itemTemplate.create', { definition: d });
  const point = { x: 450, y: 540 };
  const [id] = f.run('item.place', { template: tpl, storeyId: f.storeyId, point });
  const cut = () => f.model.worktops[wt!]!.cutouts?.find((c) => c.source === id);
  return { tpl: tpl!, id: id!, cut, item: () => f.model.items[id!]! };
}

describe(N, () => {
  it(`${N}: výchozí volba a výška ze vzorce, otvor kulatý podle mísy`, () => {
    const f = fixture();
    const { cut, item } = placed(f);
    // Výška 140: nad deskou 20, výš než deska (870 + 38).
    expect(item().elevation + 140).toBeCloseTo(908 + 20, 3);
    expect(cut()).toMatchObject({ shape: 'circle' });
    expect(cut()!.width).toBeGreaterThan(360);
    f.run('itemType.update', { typeId: item().typeId, seating: { kind: 'recessed', above: 0 } });
    expect(cut()!.width).toBeCloseTo(420, 0);
    const r = f.editor.execute('itemType.update', {
      typeId: item().typeId,
      seating: { kind: 'recessed', above: 101 },
    });
    expect(!r.ok && r.error.message).toMatch(/0 – 100/);
    expect(f.editor.execute('itemType.update', { typeId: item().typeId, seating: { kind: 'top' } }).ok).toBe(
      false,
    );
  });

  it(`${N}: evaluate vrací výšky, chyby mají cestu`, () => {
    expect(evaluateTemplate(DEF).seating).toEqual({ above: 20, maxAbove: 100 });
    const path = (seating: unknown) =>
      evaluateTemplate({ ...DEF, seating } as CustomTemplateDef).issues.map((i) => i.path);
    expect(path({ kinds: [] })).toEqual(['seating.kinds']);
    expect(path({ kinds: ['top', 'nahoře'] })).toEqual(['seating.kinds[1]']);
    expect(path({ kinds: ['recessed'], above: 'výškaa' })).toEqual(['seating.above']);
    expect(path({ kinds: ['recessed'], above: -5 })).toEqual(['seating.above']);
  });

  it(`${N}: pod desku bez prohlubně – evaluate upozorní, mísa ne`, () => {
    const f = fixture();
    const notes = (definition: CustomTemplateDef) => {
      const r = f.editor.query('itemTemplate.evaluate', { definition });
      return r.ok ? ((r.data as { notes?: string[] }).notes?.join() ?? '') : r.error.message;
    };
    expect(notes(DEF)).toBe('');
    expect(notes({ ...DEF, parts: DEF.parts.map((p) => (p.id === 'm' ? SOLID : p)) })).toMatch(
      /nemá u okraje prohlubeň/,
    );
  });

  it(`${N}: zkouška rozsahů počítá i vzorce osazení`, () => {
    expect(flexTemplate(DEF).ok).toBe(true);
    const bad = flexTemplate({ ...DEF, seating: { kinds: ['recessed'], above: '120 - výška' } });
    expect(bad.failed.some((c) => c.problems.join().includes('seating.above'))).toBe(true);
  });

  it(`${N}: přejmenování míry přepíše vzorec osazení, použitou míru nejde odebrat`, () => {
    expect(renameKey(DEF, 'výška', 'v').seating).toEqual({
      ...{ kinds: ['recessed', 'under'], above: 'v / 7', maxAbove: 'v - 40' },
    });
    expect(useText(DEF, 'výška')).toMatch(/osazení/);
  });

  it(`${N}: údaje a vzorec šablony jedním příkazem; zakázané osazení typu se vrátí na výchozí`, () => {
    const f = fixture();
    const { tpl, item } = placed(f);
    f.run('itemType.update', { typeId: item().typeId, seating: { kind: 'under' } });
    f.run('itemTemplate.setFormula', { id: tpl, path: 'seating.above', formula: 30 });
    expect(f.model.itemTemplates[tpl]!.seating!.above).toBe(30);
    const r = f.editor.execute('itemTemplate.setInfo', {
      id: tpl,
      seating: { kinds: ['recessed'], above: 30 },
    });
    expect(r.ok && r.notes?.join()).toMatch(/„Pod desku“ šablona už nedovoluje/);
    expect(f.model.itemTypes[item().typeId]!.seating).toBeUndefined();
    expect(item().elevation + 140).toBeCloseTo(908 + 30, 3);
    f.run('itemTemplate.setInfo', { id: tpl, seating: null });
    expect(f.model.itemTemplates[tpl]!.seating).toBeUndefined();
  });

  it(`${N}: popis jazyka osazení vysvětlí`, () => {
    expect(templateLanguage().definition.seating).toMatch(/recessed.*above/);
  });
});
