// Obrys z výkresu PDF v dílu šablony (navrh-p2b-sablony 2, 6.3, PS5; Rozhodl Code PS5 1, 3, 4).
import { describe, expect, it } from 'vitest';
import type { CustomTemplateDef } from './custom-types.ts';
import { COFFEE_TABLE } from './example.ts';
import { sheetContours } from './sheet-contour.ts';

const P = 'navrh-p2b-sablony / PS5';

/** Deska 1000 × 500 se zaobleným čelem: obrys, jak ho vrátí most ($sheet, y nahoru, čelo dole). */
const SHEET = {
  points: [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 500 },
    { x: 0, y: 500 },
  ],
  bulges: [0.2, 0, 0, 0],
};

const desk = (axis: 'z' | 'y', contour: unknown): CustomTemplateDef => ({
  ...COFFEE_TABLE,
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'extrusion', axis, fit: 'exact', contour } as never,
      ...{ x: '0', y: '0', z: '700', dx: '1000', dy: '500', dz: '30' },
    },
  ],
});

const shapeOf = (d: CustomTemplateDef) => d.parts[0]?.shape as { contour: unknown };

describe(`${P}: obrys z výkresu`, () => {
  it(`${P} / 4: osa z – čelo (dole na listu) přijde dopředu, oblouk změní znaménko`, () => {
    const r = sheetContours(desk('z', SHEET));
    expect(shapeOf(r.def).contour).toEqual({
      points: [
        [0, 500],
        [1000, 500],
        [1000, 0],
        [0, 0],
      ],
      bulges: [-0.2, 0, 0, 0],
    });
    expect(r.notes).toEqual([]);
  });

  it(`${P} / 4: osa y (pohled) – body beze změny, jen jako [u, v]`, () => {
    const r = sheetContours(desk('y', SHEET));
    expect(shapeOf(r.def).contour).toMatchObject({
      points: [
        [0, 0],
        [1000, 0],
        [1000, 500],
        [0, 500],
      ],
    });
    expect(shapeOf(r.def).contour).toMatchObject({ bulges: [0.2, 0, 0, 0] });
  });

  it(`${P} / 5: otvor obrysu se nevynechá, jen upozornění s cestou`, () => {
    const holes = [{ points: [{ x: 400, y: 200 }], bulges: [0] }];
    const r = sheetContours(desk('z', { ...SHEET, holes }));
    expect(r.notes).toEqual([
      'parts[0].shape.contour: obrys z výkresu má 1 otvor(y) – vytažený díl je plný, otvor se nevynechává',
    ]);
    expect(shapeOf(r.def).contour).not.toHaveProperty('holes');
  });

  it(`${P}: šablona bez obrysu z výkresu zůstane stejný objekt`, () => {
    expect(sheetContours(COFFEE_TABLE).def).toBe(COFFEE_TABLE);
  });
});
