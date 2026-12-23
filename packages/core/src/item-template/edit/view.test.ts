import { describe, expect, it } from 'vitest';
import { SHELF_TABLE } from '../../samples/shelf-table-def.ts';
import { evaluateDraft } from './draft-eval.ts';
import { flexMatrix } from './flex-matrix.ts';
import { templateDims, type TemplateDim } from './view-dims.ts';
import { partFaces, templateShapes } from './view-shapes.ts';
import { PART_LIBRARY } from '../example-parts.ts';
import { wholeSolids } from '../part-layers.ts';

const P = 'navrh-p2b-sablony PS6 / maketa 3.6';
const T = SHELF_TABLE;
const E = evaluateDraft(T);
const text = (x: TemplateDim) => `${x.dir}${x.row} ${x.key ? `${x.key} ` : ''}${x.value}`;

describe(`${P}: kóty pohledů`, () => {
  it(`${P}: zepředu 30, noha, šířka, výška, deska a z_police`, () => {
    expect(templateDims(T, E, 'front').map(text)).toEqual([
      ...['h0 30', 'h0 noha 50', 'h1 šířka 1200', 'v0 výška 420', 'v0 deska 40', 'v0 z_police 150'],
    ]);
  });
  it(`${P}: vybraná Noha a Deska mají stejné kóty, vybraná Police svá čísla 80 a 1040`, () => {
    const base = templateDims(T, E, 'front').map(text);
    expect(templateDims(T, E, 'front', { part: 'n' }).map(text)).toEqual(base);
    expect(templateDims(T, E, 'front', { part: 'd' }).map(text)).toEqual(base);
    const p = templateDims(T, E, 'front', { part: 'p' }).map(text);
    expect(p.slice(0, 2)).toEqual(['h0 80', 'h0 1040']);
    expect(p).toContain('v0 z_police 150');
    expect(p.filter((x) => x.startsWith('h'))).toEqual(['h0 80', 'h0 1040', 'h1 šířka 1200']);
  });
  it(`${P}: z boku a v půdorysu jen celkové míry (noha už je zepředu)`, () => {
    expect(templateDims(T, E, 'side').map(text)).toEqual(['h0 hloubka 600', 'v0 výška 420']);
    expect(templateDims(T, E, 'plan').map(text)).toEqual(['h0 šířka 1200', 'v0 hloubka 600']);
  });
  it(`${P}: nález má červenou kótu 90, má být aspoň 100`, () => {
    const f = flexMatrix(T).findings[0];
    const e = evaluateDraft(T, f?.params);
    const x = templateDims(T, e, 'front', { gap: f?.gap ?? null }).at(-1);
    expect(x).toMatchObject({
      kind: 'finding',
      dir: 'v',
      value: 90,
      required: 100,
      from: 170,
      to: 260,
      at: 360,
    });
  });
  it(`${P}: prázdná šablona má kóty svých měr`, () => {
    const d = { ...T, parts: [], checks: [], derived: [] };
    expect(templateDims(d, evaluateDraft(d), 'front').map(text)).toEqual(['h0 šířka 1200', 'v0 výška 420']);
  });
  it(`${P}: nástroj Kóta míry nabídne i svislá čísla vybraného dílu`, () => {
    const all = templateDims(T, E, 'front', { part: 'p', all: true });
    expect(all.some((x) => x.path === 'parts.p.dz' && x.kind === 'number')).toBe(true);
  });
});

describe(`${P}: obrysy dílů v pohledu`, () => {
  it(`${P}: v půdorysu jsou nohy a police pod deskou zakryté a kreslí se nakonec`, () => {
    const s = templateShapes(E.solids, 'plan');
    expect(s.map((x) => [x.part, x.hidden])).toEqual([
      ['d', false],
      ...['p', 'n', 'n', 'n', 'n'].map((id) => [id, true]),
    ]);
  });
  it(`${P}: zepředu se kreslí od zadních nohou k předním`, () => {
    const s = templateShapes(E.solids, 'front');
    expect(s[0]?.part).toBe('n');
    expect(s.filter((x) => x.part === 'p')).toHaveLength(1);
    expect(s.every((x) => x.polygons.length === 1)).toBe(true);
  });
  it(`${P}: tělesa pro 3D mají stěny všech dílů`, () => {
    for (const x of E.solids) expect(partFaces(x).length).toBeGreaterThanOrEqual(6);
  });
});

describe('STAV-calouneni 4: měkký povrch v editoru šablon', () => {
  const t = { ...PART_LIBRARY['upholstery-diamonds']!.def, id: 'x' };
  const e = evaluateDraft(t);
  it('STAV-calouneni 4: zepředu jsou knoflíky před potahem, z boku a shora za ním', () => {
    const roles = (v: 'front' | 'side' | 'plan') =>
      templateShapes(e.solids, v).map((x) => e.solids[x.solid]!.role);
    expect(roles('front')).toEqual(['fabric', 'button']);
    expect(roles('side')).toEqual(['button', 'fabric']);
    expect(roles('plan')).toEqual(['button', 'fabric']);
  });
  it('STAV-calouneni 4: vrstvy jsou jeden kus v celém rozměru', () => {
    const all = wholeSolids(e.solids, t.parts[0]!.id);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ dx: expect.closeTo(1200, 1), dy: expect.closeTo(60, 1) });
    expect(all[0]).toMatchObject({ x: expect.closeTo(0, 1), z: expect.closeTo(0, 1) });
  });
});
