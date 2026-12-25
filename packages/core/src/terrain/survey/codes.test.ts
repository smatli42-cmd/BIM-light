// Zaměření, jak ho geodeti odevzdávají (docs/navrh-teren.md 3.2, STAV-teren T2): kódy u bodů, body na stavbě, křížky
// bodů, katastrální mapa. Výkres je vymyšlený (samples/zamereni-kody.ts).
import { describe, expect, it } from 'vitest';
import { codedDxf, codedPoints, codedTxt, type CodedOptions } from '../../samples/zamereni-kody.ts';
import { DWG_ADVICE } from '../../dxf/decode.ts';
import { readDxfFile } from '../../dxf/read.ts';
import type { SurveyPoint, SurveyReading } from '../survey-types.ts';
import { checkPoints } from './checks.ts';
import { codeMeaning, isBuildingCode, isCadastreLayer } from './codes.ts';
import { edgesOver } from './edges.ts';
import { isDxf, openSurvey, readSurvey, type SurveyResult } from './read.ts';

const AT = [-700_100, -1_060_100] as const;
const POINTS = codedPoints((x, y) => 250.2 + x * 0.04 - y * 0.03);
const ROOF = POINTS.filter((p) => /STRECHA|ATIKA|strecha/.test(p.code));
const dxf = (reading: Partial<SurveyReading> = {}, o: CodedOptions = {}) => readSurvey(openSurvey(codedDxf(POINTS, AT, o)), { reading }); // prettier-ignore
const txt = (reading: Partial<SurveyReading> = {}) => readSurvey(openSurvey(codedTxt(POINTS, AT)), { reading }); // prettier-ignore
const used = (r: SurveyResult) => r.points.filter((p) => !p.state && p.z !== null);
const waits = (r: SurveyResult) => r.points.filter((p) => p.state === 'waiting');
const nos = (list: readonly { no: string }[]) => list.map((p) => p.no).sort();
const top = (r: SurveyResult) => Math.max(...used(r).map((p) => p.z as number));

describe('navrh-teren 3.2: výkres od geodeta s kódy bodů', () => {
  it('navrh-teren 3.2: DXF s poznámkou na začátku a konci řádků CRLF je výkres, ne seznam bodů', () => {
    const file = codedDxf(POINTS, AT);
    expect(file.startsWith('999\r\n')).toBe(true);
    const plain = codedDxf(POINTS, AT, { plain: true });
    const notes = ['', '999\na\n', '999\n\n', '999\na\n999\n  b\n', '\ufeff999\na\n'];
    for (const n of notes) for (const eol of ['\n', '\r\n']) expect(isDxf((n + plain).replace(/\n/g, eol))).toBe(true); // prettier-ignore
    expect(isDxf('999 1 2 3\n0 1 2 3\nSECTION')).toBe(false);
    expect(used(dxf())).toEqual(used(dxf({}, { plain: true })));
    expect(readDxfFile(file).entities).toHaveLength(readDxfFile(plain).entities.length);
  });

  it('navrh-teren 3.2: kód přečte od každého bodu, i odsunutý, a hladinu pozná z obsahu', () => {
    const r = dxf();
    expect(r.ask).toBeUndefined();
    expect(r.reading.layers).toMatchObject({ 'Vrstva 7|point': 'points', 'Vrstva 8|int': 'numbers', 'Vrstva 9|dec': 'heights', 'Vrstva 10|text': 'codes' }); // prettier-ignore
    expect(r.points.map((p) => [p.no, p.code])).toEqual(POINTS.map((p) => [p.no, p.code]));
    expect(dxf({ layers: { 'Vrstva 10|text': 'none' } }).facts.codes).toEqual([]);
  });

  it('navrh-teren 3.2: body na stavbě předem vynechá, řekne kolik jich je, a jdou vrátit', () => {
    for (const read of [dxf, txt]) {
      const r = read();
      expect(nos(r.points.filter((p) => p.state === 'excluded'))).toEqual(nos(ROOF));
      expect(r.facts.building).toEqual([{ code: 'STRECHA', count: 4 }, { code: 'ATIKA', count: 4 }, { code: 'strecha hreben', count: 2 }]); // prettier-ignore
      expect(waits(r)).toEqual([]);
      expect(top(r)).toBeLessThan(251);
      const back = read({ keepCodes: ['ATIKA'] });
      expect(nos(back.points.filter((p) => p.state === 'excluded'))).toEqual(nos(ROOF.filter((p) => p.code !== 'ATIKA'))); // prettier-ignore
      // Vrácený kód ještě neznamená, že výška projde mlčky.
      expect(nos(waits(back))).toEqual(nos(ROOF.filter((p) => p.code === 'ATIKA')));
    }
  });

  it('navrh-teren 3.2: střecha bez kódu čeká na rozhodnutí, dobrý bod u rohu domu ne', () => {
    const cuzk = (x: number, y: number) =>
      250.2 + (x - AT[0]) * 0.04 - (y - AT[1]) * 0.03 - (y - AT[1] > 13 ? 0 : 1.5);
    for (const ground of [undefined, cuzk]) {
      const r = readSurvey(openSurvey(codedDxf(POINTS, AT, { bare: true })), { ground });
      expect(r.facts.codes).toEqual([]);
      expect(nos(waits(r))).toEqual(nos(ROOF));
      expect(waits(r).every((p) => p.issue === 'suspect' && (p.near as number) < 252)).toBe(true);
      expect(top(r)).toBeLessThan(251);
    }
  });

  it('navrh-teren 3.2: hrany z kódů nenabídne, když ve výkresu nejsou čísla a nejde poznat pořadí bodů', () => {
    const r = readSurvey(openSurvey(codedDxf(POINTS.map((p) => ({ ...p, no: '' })), AT))); // prettier-ignore
    expect(r.facts.codes?.map((c) => c.code)).toContain('HH');
    expect(r.facts.edgeCodes).toEqual([]);
  });

  it('navrh-teren 3.2: křížky bodů, mapa, obrys střechy ani čára s jedním bodem hrany nejsou', () => {
    const r = dxf();
    expect(r.reading.layers).toMatchObject({ 'Vrstva 8|lines': 'none', 'KN|lines': 'none', 'KRESBA|lines': 'edges' }); // prettier-ignore
    expect(r.edges.map((l) => [l.name, l.vertices.length])).toEqual([['KRESBA', 8]]);
    // Ani když uživatel hladinu s křížky přepne na hrany.
    expect(dxf({ layers: { 'Vrstva 8|lines': 'edges' } }).edges).toHaveLength(1);
    expect(dxf({ layers: { 'KN|lines': 'edges' } }).edges).toHaveLength(2);
  });

  it('navrh-teren 3.2: hrany z kódů jen navrhne; po zapnutí jdou podle čísel bodů a návrat zpátky srovnají', () => {
    for (const read of [dxf, txt]) {
      const r = read();
      expect(r.facts.edgeCodes).toMatchObject([{ code: 'HH', kind: 'slope', count: 6, drawn: false }, { code: 'DH', drawn: false }]); // prettier-ignore
      expect(r.edges.some((l) => /[HD]H/.test(l.name))).toBe(false);
      const on = read({ edgeCodes: ['HH', 'DH'] });
      const made = edgesOver(on.points, on.edges).filter((e) => /[HD]H/.test(e.line.name));
      expect(made.map((e) => [e.line.name, e.points, e.state])).toEqual([['HH', 6, 'ok'], ['DH', 6, 'ok']]); // prettier-ignore
      expect(made[0]!.vertices.map((v) => Math.round(v.e - AT[0]))).toEqual([-15, -9, -3, 3, 9, 15]);
    }
  });
});

it('navrh-teren 3.2: body s kódem HH a DH nečekají jen proto, že ČÚZK zlom svahu zahladil', () => {
  const smooth = (x: number, y: number) => 250.2 + (x - AT[0]) * 0.04 - (y - AT[1]) * 0.03;
  const r = readSurvey(openSurvey(codedDxf(POINTS, AT)), { ground: smooth });
  expect(waits(r)).toEqual([]);
});

describe('navrh-teren 3.2: význam kódů a hladin', () => {
  it.each(['STRECHA', 'střecha hřeben', 'Atika', 'ROH STŘECHY', 'OKAP', 'římsa', 'KOMIN', 'strop', 'BALKÓN'])('na stavbě: %s', (code) => expect(isBuildingCode(code)).toBe(true)); // prettier-ignore
  it.each(['TEREN', 'STROM', 'ASF', 'okapový chodník', 'HŘEBEN SVAHU', 'STAVBA BAZENU', 'PATA KOMÍNA', 'PATA_KOMINA', 'ROH', 'ZD', 'SACHTA'])('na zemi: %s', (code) => expect(isBuildingCode(code)).toBe(false)); // prettier-ignore
  it.each([
    ['HH', 'slope'],
    ['ZIDKA VRCH', 'wall'],
    ['zídka terén', 'slope'],
    ['OBRUBNIK', 'kerb'],
    ['PATA SVAHU', 'slope'],
    ['ZD', undefined],
    ['HRANA STRECHY', undefined],
    ['TEREN', undefined],
  ])('hrana: %s = %s', (code, kind) => expect(codeMeaning(code)?.kind).toBe(kind));
  it('hladiny katastru jsou jen podklad', () => {
    for (const l of ['KN', '1_KN_hranice', 'Katastr', 'PARCELY', 'Hranice pozemku']) expect(isCadastreLayer(l)).toBe(true); // prettier-ignore
    for (const l of [
      'Hranice svahu',
      'HRANICE_ZPEVNENYCH_PLOCH',
      'hranice trávníku',
      'KNIHOVNA',
      'HRANY',
      'Pata svahu',
    ])
      expect(isCadastreLayer(l)).toBe(false);
  });
  it('navrh-teren T2 6: rada u DWG řekne geodeta, AutoCAD i volné převodníky', () => {
    expect(DWG_ADVICE).toMatch(/geodeta.*AutoCAD.*ODA File Converter.*LibreDWG/);
  });
});

describe('navrh-teren 3.2: prudký terén není stavba', () => {
  const field = (z: (x: number, y: number) => number, step = 4): SurveyPoint[] =>
    Array.from({ length: 144 }, (_, i) => {
      const [x, y] = [(i % 12) * step + ((i * 7) % 5) * 0.2, Math.floor(i / 12) * step + ((i * 3) % 4) * 0.2];
      return { no: String(i), e: AT[0] + x, n: AT[1] + y, z: 250 + z(x, y), from: 'text' };
    });
  const flagged = (list: readonly SurveyPoint[]) => checkPoints(list).filter((p) => p.state).length;
  it('navrh-teren 3.2: svah 1 : 2, násep 1 : 1,5 a terasa nad zdí 3 m projdou bez dotazu', () => {
    expect(flagged(field((x) => x / 2))).toBe(0);
    expect(flagged(field((x) => Math.min(4, Math.max(0, (x - 14) / 1.5))))).toBe(0);
    expect(flagged(field((_, y) => (y > 24 ? 3 : 0)))).toBe(0);
    expect(flagged(field((_, y) => (y > 24 ? 3 : 0), 1.5))).toBe(0);
  });
  it('navrh-teren 3.2: z dvojice bodů vedle sebe čeká ten, který nesedí s ostatními', () => {
    const list = field((x) => x * 0.05);
    const base = list[70]!;
    for (const dz of [2.6, -2.6]) {
      const odd: SurveyPoint = { ...base, no: 'x', e: base.e + 0.5, z: (base.z as number) + dz };
      expect(checkPoints([...list, odd]).filter((p) => p.state).map((p) => p.no)).toEqual(['x']); // prettier-ignore
    }
  });
});
