import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { CONTOUR } from './profile/shared.ts';
import { coercePoints } from './schema-points.ts';
import { validate, type JsonSchema } from './schema.ts';

const PARAMS: JsonSchema = {
  type: 'object',
  properties: { contour: { oneOf: [CONTOUR, { type: 'null' }] } },
  required: ['contour'],
  additionalProperties: false,
};

describe('parametry příkazů – body [x, y] (PM5-9)', () => {
  it('fronta-nalezu-2 PM5-9: obrys s body [x, y] z pdf_outlines se přijme jako {x, y}', () => {
    const p = coercePoints(PARAMS, {
      contour: {
        points: [
          [0, 0],
          [600, 0],
          [600, 400],
        ],
      },
    });
    expect(validate(PARAMS, p)).toEqual([]);
    expect(p).toEqual({
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: 600, y: 0 },
          { x: 600, y: 400 },
        ],
      },
    });
  });

  it('fronta-nalezu-2 PM5-9: jiné pole než dvojice čísel zůstane a chyba „žádná podoba“ řekne proč', () => {
    const bad = {
      contour: {
        points: [
          [0, 0, 5],
          [600, 0],
        ],
      },
    };
    expect(coercePoints(PARAMS, bad)).toEqual(bad);
    const errs = validate(PARAMS, bad).join('; ');
    expect(errs).toMatch(/params\.contour: neodpovídá žádné z povolených podob/);
    expect(errs).toMatch(/params\.contour\.points\[0\]: má být object, je array/);
    expect(errs).toMatch(/bod zapiš \{x, y\} nebo \[x, y\]/);
  });

  it('fronta-nalezu-2 PM5-9: bez schématu bodu se nic nemění', () => {
    const s: JsonSchema = { type: 'object', properties: { size: { type: 'array' } } };
    expect(coercePoints(s, { size: [1, 2] })).toEqual({ size: [1, 2] });
  });
});

describe('příkaz s body [x, y] (PM5-9)', () => {
  it('fronta-nalezu-2 PM5-9: wall.create přijme start a end jako [x, y]', () => {
    const f = fixture();
    const r = f.editor.execute('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: [0, 0], end: [3000, 0] },
    });
    expect(r.ok).toBe(true);
  });
});
