// Popis jazyka šablon pro AI (navrh-p2b-sablony 6.2, PS5): úplný vůči jádru a s funkčním příkladem.
import { describe, expect, it } from 'vitest';
import { ITEM_FUNCTIONS, ITEM_MOUNT_KINDS, PART_SHAPE_KINDS } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { flexTemplate } from './flex.ts';
import { FUNCTION_NAMES, REPEAT_NAMES } from './formula/names.ts';
import { MAX_FORMULA_LENGTH, MAX_PARTS } from './formula/limits.ts';
import { templateLanguage } from './language.ts';

const P = 'navrh-p2b-sablony / PS5';

describe(`${P}: itemTemplate.language`, () => {
  const lang = templateLanguage();
  const text = JSON.stringify(lang);

  it(`${P} / 1: popis zná každou funkci, tvar dílu, uložení, slovo opakování a limity jádra`, () => {
    expect(lang.formulas.functions).toHaveLength(FUNCTION_NAMES.length);
    for (const f of FUNCTION_NAMES) expect(text.toLowerCase()).toContain(`${f}(`);
    for (const k of PART_SHAPE_KINDS) expect(text).toContain(`kind: \\"${k}\\"`);
    expect(lang.definition.mounts).toEqual(ITEM_MOUNT_KINDS);
    expect(lang.definition.functions).toEqual(ITEM_FUNCTIONS);
    for (const r of REPEAT_NAMES) expect(lang.formulas.repeat).toContain(r);
    expect(lang.limits).toMatchObject({ formulaLength: MAX_FORMULA_LENGTH, parts: MAX_PARTS });
  });

  it(`${P} / 1: osy, obrys z výkresu a postup language → evaluate → flex → dávka → snímek`, () => {
    expect(lang.axes).toMatch(/x po šířce od levé hrany, y od zadní hrany k čelu, z od podlahy/);
    expect(lang.sheet).toMatch(/\$sheet/);
    expect(lang.workflow.join(' ')).toMatch(
      /itemTemplate\.evaluate.*itemTemplate\.flex.*ai_batch begin.*itemTemplate\.create.*item\.place.*app_capture/s,
    );
  });

  it(`${P} / 1: příklad konferenčního stolku projde evaluate i flex bez chyb`, () => {
    const e = evaluateTemplate(lang.example, {});
    expect(e.issues).toEqual([]);
    expect(e.failed).toEqual([]);
    expect(e.envelope).toEqual({ w: 1200, d: 600, h: 420 });
    expect(flexTemplate(lang.example)).toMatchObject({ ok: true, failed: [] });
  });
});
