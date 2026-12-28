// Pravidlo uživatele 2026-12-22 (docs/rozhodnuti-bim-light.md, základ 19): každý předmět, který jde zapustit do
// nábytku, má volbu Osazení. Hlídač projde vestavěné šablony i vzorové vlastní šablony; u nových vlastních šablon
// upozorní itemTemplate.evaluate.
import { describe, expect, it } from 'vitest';
import type { CustomTemplateDef } from '../../item-template/custom-types.ts';
import { evaluateTemplate } from '../../item-template/evaluate-template.ts';
import { CROSS_RULES } from '../../rules/cross-rules.ts';
import * as defs from '../../samples/item-template-defs.ts';
import * as lofts from '../../samples/item-template-loft.ts';
import * as rounds from '../../samples/item-template-round.ts';
import * as shapes from '../../samples/item-template-shapes.ts';
import { fixture } from '../../testing/fixture.ts';
import { fullParams, TEMPLATES, type ItemTemplate } from '../templates/index.ts';
import { aboveFixed, defaultAbove } from './resolve.ts';

const N = 'základ 19 pravidlo osazení';

/** Šablona dělá výřez v ploše, na které leží, a osazení nedeklaruje. */
const missing = (t: ItemTemplate) => !!t.build(fullParams(t)).cuts?.length && !t.seating?.kinds.length;

const isDef = (x: unknown): x is CustomTemplateDef =>
  !!x && typeof x === 'object' && 'markPrefix' in x && 'parts' in x;

describe(N, () => {
  it(`${N}: každá vestavěná šablona s výřezem v ploše má osazení`, () => {
    expect(
      Object.values(TEMPLATES)
        .filter(missing)
        .map((t) => t.id),
    ).toEqual([]);
    // Hlídač opravdu chytá: šablona dřezu bez osazení neprojde.
    const { seating: _, ...bare } = TEMPLATES.sink;
    expect(missing(bare)).toBe(true);
  });

  it(`${N}: tabulka povolených osazení (soupis navrh-jednotny-predmet 11.2)`, () => {
    const table = Object.values(TEMPLATES).flatMap((t) => {
      const p = fullParams(t);
      return t.seating
        ? [[t.id, t.seating.kinds.join(' '), aboveFixed(t, p) ? null : defaultAbove(t, p)]]
        : [];
    });
    expect(table).toEqual([
      ['sink', 'recessed under', 10],
      ['hob', 'recessed', 6],
      ['grommet', 'recessed', null],
      ['powerBlock', 'recessed', null],
      ['washbasinTop', 'top recessed under', 20],
      // Stojánková baterie (navrh-zarizovaci-predmety 6, Z2) stojí na desce, otvor má pod sebou.
      ['tapDeck', 'top', null],
      // Oválné umyvadlo (Z5) leží okrajem 20 mm na desce.
      ['washbasinInset', 'recessed under', 20],
      // Dřez s odkapem (Z5) má lem 10 mm na desce; pod desku jde jednoduchý dřez.
      ['kitchenSink', 'recessed', 10],
    ]);
  });

  it(`${N}: průřezová tabulka – osazení má jen předmět`, () => {
    const kinds = Object.entries(CROSS_RULES).filter(([, r]) => r.seating);
    expect(kinds.map(([k]) => k)).toEqual(['item']);
  });

  it(`${N}: vzorové vlastní šablony osazení mají, výpočet na chybějící upozorní`, () => {
    const all = [defs, lofts, rounds, shapes].flatMap((m) => Object.values(m)).filter(isDef);
    expect(all.length).toBeGreaterThan(4);
    for (const d of all) expect(evaluateTemplate(d).notes?.join() ?? '', d.name).not.toMatch(/nemá osazení/);
    const { seating: _, ...bare } = rounds.ROUND_BASIN;
    expect(evaluateTemplate(bare).notes?.join()).toMatch(/nemá osazení.*seating/);
    const f = fixture();
    const r = f.editor.query('itemTemplate.evaluate', { definition: bare });
    expect(r.ok && (r.data as { notes: string[] }).notes.join()).toMatch(/nemá osazení/);
    // Elektro přístroje zatím ne (čekají na zadání uživatele), předmět bez uložení na desce také ne.
    expect(evaluateTemplate({ ...bare, function: 'electrical' }).notes).toBeUndefined();
    expect(evaluateTemplate({ ...bare, mounts: ['free'] }).notes).toBeUndefined();
  });
});
