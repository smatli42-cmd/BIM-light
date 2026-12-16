// Jádro profilu ED5 (docs/STAV-editor-2d.md, akceptační list ED5, Rozhodl Code 45–50): parametrické tvary
// převzaté z A3a, odvození obrysu z kresby bloku s kontrolou a zaoblení v křivce s novým poloměrem.
import { describe, expect, it } from 'vitest';
import { withFilletRadius } from '../drafting/ops/fillet-radius.ts';
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import { contourBox } from './contour.ts';
import { contourFromDrafts } from './from-drafts.ts';
import { paramContour } from './param.ts';
import { profileFaceArea } from './profile.ts';

const P = 'navrh-editor-2d-2 / ED5';

const item = (shape: DraftShape, role?: DraftItem['role']): DraftItem => ({
  id: Math.random().toString(36),
  owner: { kind: 'block', blockId: 'b' },
  shape,
  pen: null,
  lineType: null,
  color: null,
  annotationLayerId: 'l',
  locked: false,
  ...(role && { role }),
});
const rect = (x0: number, y0: number, x1: number, y1: number): DraftShape => ({
  kind: 'polyline',
  path: {
    points: [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ],
    bulges: [0, 0, 0, 0],
    closed: true,
  },
});
const circle = (x: number, y: number, radius: number): DraftShape => ({
  kind: 'circle',
  center: { x, y },
  radius,
});
const issues = (shapes: DraftItem[]) => {
  const r = contourFromDrafts(shapes);
  return r.ok ? [] : r.issues.map((i) => i.message);
};

describe(`${P} – parametrické tvary (převzato z A3a)`, () => {
  it(`${P} A3a 4: ovál, jekl s otvorem a kruh mají správný obalový rozměr a plochu`, () => {
    expect(contourBox(paramContour('oval', { b: 15, h: 30 }))).toEqual({ x0: 0, y0: 0, x1: 15, y1: 30 });
    const area = profileFaceArea({
      id: 'x',
      name: 'x',
      shape: { kind: 'param', form: 'rhs', dims: { b: 40, h: 40, t: 2 } },
    });
    expect(area).toBeCloseTo(40 * 40 - 36 * 36, 3);
  });
});

describe(`${P} – obrys z kresby (Rozhodl Code 46)`, () => {
  it(`${P} 3: obdélník s kružnicí uvnitř = obrys s otvorem; pomocná čára, text a kóta se nepočítají`, () => {
    const r = contourFromDrafts([
      item(rect(0, 0, 100, 50)),
      item(circle(50, 25, 10)),
      item({ kind: 'line', a: { x: -50, y: 0 }, b: { x: 0, y: -50 } }, 'aux'),
    ]);
    expect(r.ok && r.contour.holes?.length).toBe(1);
    expect(r.ok && contourBox(r.contour)).toEqual({ x0: 0, y0: 0, x1: 100, y1: 50 });
  });

  it(`${P} 3: kresba bez obrysu, křížení, tvar mimo obrys a otvor v otvoru → české hlášky s místem`, () => {
    expect(issues([])).toEqual(['V profilu není uzavřený obrys – nakresli ho čarami, křivkou nebo kružnicí']);
    const bow: DraftShape = {
      kind: 'polyline',
      path: {
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
          { x: 10, y: 0 },
          { x: 0, y: 10 },
        ],
        bulges: [0, 0, 0, 0],
        closed: true,
      },
    };
    expect(issues([item(bow)])).toEqual(['Obrys se kříží sám se sebou u [5; 5]']);
    expect(issues([item(rect(0, 0, 10, 10)), item(rect(5, 5, 15, 15))])[0]).toMatch(
      /^Dva obrysy se protínají u/,
    );
    expect(issues([item(rect(0, 0, 10, 10)), item(rect(20, 0, 25, 5))])[0]).toBe(
      'Tvar u [20; 0] leží mimo obrys – profil má jeden vnější obrys, otvory kresli uvnitř',
    );
    expect(issues([item(rect(0, 0, 100, 100)), item(rect(10, 10, 60, 60)), item(circle(30, 30, 5))])).toEqual(
      ['Otvor u [35; 30] leží v jiném otvoru'],
    );
    const open = [item({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 50, y: 0 } })];
    expect(issues(open)).toEqual([
      'Obrys není uzavřený – volný konec u [0; 0]',
      'Obrys není uzavřený – volný konec u [50; 0]',
    ]);
  });
});

describe(`${P} – zaoblení v křivce (Rozhodl Code 50)`, () => {
  it(`${P} 1: R 3 → R 5 v rohu 90° posune konce oblouku po sousedních úsecích, oblouk zůstane tečný`, () => {
    const path = {
      points: [
        { x: 0, y: 0 },
        { x: 70, y: 0 },
        { x: 70, y: 20 },
        { x: 3, y: 20 },
        { x: 0, y: 17 },
      ],
      bulges: [0, 0, 0, Math.tan(Math.PI / 8), 0],
      closed: true,
    };
    const r = withFilletRadius(path, 3, 5);
    expect(typeof r !== 'string' && r.points.slice(3)).toEqual([
      { x: 5, y: 20 },
      { x: 0, y: 15 },
    ]);
    expect(withFilletRadius(path, 3, 50)).toBe('Zaoblení R 50 se mezi sousední úseky nevejde');
    expect(withFilletRadius(path, 0, 5)).toMatch(/^Poloměr jde změnit/);
  });
});
