// Zkouška rozsahů (navrh-p2b-sablony PS3, flex): min / výchozí / max každé míry, vše na min a vše na max.
import { describe, expect, it } from 'vitest';
import { COFFEE_TABLE } from '../samples/item-template-defs.ts';
import { FLEX_TABLE, ROUND_TABLE } from '../samples/item-template-shapes.ts';
import { flexNotes, flexTemplate } from './flex.ts';

const P = 'navrh-p2b-sablony PS3';

describe(`${P}: zkouška rozsahů`, () => {
  it(`${P} / 6: stolek 4.3 i kulatý stůl projdou celým rozsahem`, () => {
    const r = flexTemplate(COFFEE_TABLE);
    expect(r).toMatchObject({ ok: true, failed: [] });
    // 5 mm měr × (min, výchozí, max) + police ne / ano + vše na min + vše na max
    expect(r.tried).toBe(5 * 3 + 2 + 2);
    expect(flexTemplate(ROUND_TABLE).ok).toBe(true);
  });

  it(`${P} / 6: přísnější kontrola police padá na nejnižší výšce, výchozí v pořádku`, () => {
    const r = flexTemplate(FLEX_TABLE);
    expect(r.ok).toBe(false);
    expect(r.failed.map((c) => c.label)).toEqual(['výška = 300 (min)']);
    expect(r.failed[0]?.problems[0]).toMatch(/checks\[0\]: Police musí být pod deskou/);
    expect(flexNotes(r)).toEqual([
      'Zkouška rozsahů: výška = 300 (min) – checks[0]: Police musí být pod deskou.',
    ]);
  });

  it(`${P} / 6: nekladný rozměr a díl pod podlahou u volně stojícího předmětu`, () => {
    const sinking = {
      ...COFFEE_TABLE,
      parts: COFFEE_TABLE.parts.map((p) =>
        p.id === 'p' ? { ...p, z: '250 - výška/2', dx: 'šířka - 800' } : p,
      ),
    };
    const r = flexTemplate(sinking);
    const text = r.failed.map((c) => `${c.label}: ${c.problems.join(' | ')}`).join('\n');
    expect(text).toMatch(/šířka = 600 \(min\): parts\[2\]\.dx: rozměr -200 – musí být kladný/);
    expect(text).toMatch(/výška = 600 \(max\): díl p je pod podlahou \(z = -50\)/);
    expect(text).not.toMatch(/šířka = 1200 \(výchozí\)/);
  });
});
