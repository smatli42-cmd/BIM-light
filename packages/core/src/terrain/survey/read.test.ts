// Čtení zaměření (docs/navrh-teren.md, T1c 1–3 a 6–13). Soubory jsou vymyšlené (samples/zamereni-ukazka.ts).
import { describe, expect, it } from 'vitest';
import { inventedPoints, surveyDxf, surveyTxt, type DrawingOptions, type ListOptions } from '../../samples/zamereni-ukazka.ts'; // prettier-ignore
import type { SurveyPoint } from '../survey-types.ts';
import { compareWith } from './compare.ts';
import { typoFix } from './checks.ts';
import { openSurvey, readSurvey, type ReadOptions } from './read.ts';

const [E0, N0] = [-700_100, -1_060_100];
const hill = (e: number, n: number) => 250.2 + (n - N0) * 0.05 + Math.sin((e - E0) / 19) * 0.9;
const POINTS = inventedPoints([E0, N0], hill);
const txt = (o?: ListOptions, r?: ReadOptions) => readSurvey(openSurvey(surveyTxt(POINTS, o)), r);
const dxf = (o?: DrawingOptions, r: ReadOptions = { ground: hill }) => readSurvey(openSurvey(surveyDxf(POINTS, o)), r); // prettier-ignore

/** Body, které tvoří terén, seřazené podle polohy. */
const used = (list: readonly SurveyPoint[]) =>
  list
    .filter((p) => !p.state && p.z !== null)
    .map((p) => [p.e.toFixed(2), p.n.toFixed(2), (p.z as number).toFixed(2)].join(' '))
    .sort();
const TRUTH = POINTS.map((p) => [p.e.toFixed(2), p.n.toFixed(2), p.z.toFixed(2)].join(' ')).sort();
const issues = (list: readonly SurveyPoint[]) => list.filter((p) => p.state === 'waiting').map((p) => p.issue).sort(); // prettier-ignore

describe('navrh-teren T1c: seznam bodů', () => {
  it.each<[string, ListOptions]>([
    ['Y, X', {}],
    ['X, Y', { order: 'xy' }],
    ['záporné souřadnice', { negative: true }],
    ['milimetry', { unit: 'mm' }],
    ['středník a záhlaví', { split: ';', header: 'cislo;Y;X;vyska;kod', comma: true }],
    ['tabulátor', { split: '\t', comma: true }],
    ['čárka jako oddělovač', { split: ',' }],
    ['čárka s mezerou', { split: ', ' }],
  ])('navrh-teren T1c 1: %s dá stejný terén', (_, o) => {
    const r = txt(o);
    expect(r.ask).toBeUndefined();
    expect(used(r.points)).toEqual(TRUTH);
    expect(r.facts.placing?.order).toBe(o.order ?? 'yx');
  });

  it('navrh-teren T1c 2: čísla bodů zůstanou i s nulami, desetinná čárka i tečka projdou', () => {
    for (const comma of [true, false]) {
      const r = txt({ comma });
      expect(r.points.map((p) => p.no)).toEqual(POINTS.map((p) => p.no));
      expect(r.points[0]).toMatchObject({ no: '001120001', z: POINTS[0]?.z, code: 'plot', from: 'column' });
    }
    // Dlouhé číslo bodu, které vypadá jako souřadnice v milimetrech.
    const long = POINTS.map((p, i) => ({ ...p, no: `7001${String(i).padStart(5, '0')}` }));
    expect(used(readSurvey(openSurvey(surveyTxt(long))).points)).toEqual(TRUTH);
  });

  it('navrh-teren T1c 3: bod s výškou 0,00 je v hlášení a není v terénu', () => {
    const r = txt({ zero: ['001120004', '001120031'], comma: true });
    expect(r.facts).toMatchObject({ points: 63, withHeight: 61 });
    expect(issues(r.points)).toEqual(['missing', 'missing']);
    expect(used(r.points)).toHaveLength(61);
  });

  it('navrh-teren 3.2: soubor bez kódu, bez čísla a bez výšky', () => {
    const plain = (f: (p: (typeof POINTS)[number], i: number) => unknown[]) => readSurvey(openSurvey(POINTS.map((p, i) => f(p, i).join(' ')).join('\n'))); // prettier-ignore
    expect(used(plain((p) => [-p.e, -p.n, p.z.toFixed(2)]).points)).toEqual(TRUTH);
    expect(used(plain((p, i) => [i + 1, -p.e, -p.n, p.z.toFixed(2)]).points)).toEqual(TRUTH);
    const flat = plain((p, i) => [i + 1, (-p.e).toFixed(2), (-p.n).toFixed(2)]);
    expect(flat.facts).toMatchObject({ points: 63, withHeight: 0 });
  });

  it('navrh-teren 3.2: místní souřadnice potřebují posun, s ním terén sedí', () => {
    const local = POINTS.map((p) => ({ ...p, e: p.e + 700_000, n: p.n + 1_060_000 }));
    const file = openSurvey(surveyTxt(local));
    expect(readSurvey(file).ask).toBe('shift');
    expect(used(readSurvey(file, { reading: { shift: [700_000, 1_060_000] } }).points)).toEqual(TRUTH);
  });

  it('navrh-teren 3.2: vyřazený kód do terénu nejde', () => {
    const r = txt({}, { reading: { skipCodes: ['plot'] } });
    expect(used(r.points)).toHaveLength(35);
    expect(r.facts.codes).toEqual([{ code: 'ter', count: 35 }, { code: 'plot', count: 28 }]); // prettier-ignore
  });

  it('navrh-teren T1c 6: rozdíl +0,40 m na všech bodech vyvolá upozornění na Jadran', () => {
    const high = POINTS.map((p) => ({ ...p, z: p.z + 0.34 }));
    const r = readSurvey(openSurvey(surveyTxt(high)), { ground: hill });
    expect(compareWith(r.points, hill)).toMatchObject({ verdict: 'jadran', median: 0.4 });
    expect(compareWith(r.points, hill, -0.4)).toMatchObject({ verdict: 'ok', median: 0 });
    expect(compareWith(txt().points, hill)).toMatchObject({ verdict: 'ok', outliers: [] });
    expect(compareWith(POINTS.map((p) => ({ ...p, z: p.z + 3, from: 'column' as const })), hill)).toMatchObject({ verdict: 'shift' }); // prettier-ignore
  });
});

describe('navrh-teren T1c: výkres DXF s výškou v textu', () => {
  it.each<[string, DrawingOptions]>([
    ['vpravo nahoře', {}],
    ['vlevo', { offset: [-3.6, 0.2] }],
    ['vlevo, zarovnaný doprava', { offset: [-0.4, 0.2], align: 2 }],
    ['přes bod', { offset: [0, -0.45], align: 1 }],
    ['hladiny jinak pojmenované', { layers: { points: 'Vrstva 3', heights: '1_KOTA', numbers: 'x-cb' } }],
    ['POINT', { mark: 'point' }],
    ['kroužky', { mark: 'circle' }],
    ['bloky', { mark: 'block' }],
    ['kladné souřadnice', { negative: false }],
    ['natočené texty', { turn: 25 }],
    ['desetinná čárka, celé výšky', { comma: true, short: 0 }],
    ['malé písmo', { textHeight: 0.4, offset: [0.3, 0.1] }],
  ])('navrh-teren T1c 8: text %s dá stejný terén jako TXT', (_, o) => {
    const r = dxf(o);
    expect(r.ask).toBeUndefined();
    expect(used(r.points)).toEqual(TRUTH);
    expect(r.pairing?.score).toBeGreaterThan(0.95);
    expect(r.points[7]?.no).toBe('5008');
  });

  it('navrh-teren T1c 8: čáry na hladině hran nejsou body ani výšky', () => {
    const roles = dxf().pairing?.roles;
    expect(roles).toMatchObject({ 'HRANY|lines': 'edges', 'BODY|cross': 'points', 'VYSKY|dec': 'heights', 'CISLA|int': 'numbers' }); // prettier-ignore
  });

  it('navrh-teren T1c 9: číslo bodu, parcela 123/4, DN 200 ani kóta 32.50 se nestanou výškou', () => {
    const r = dxf();
    expect(r.pairing?.roles).toMatchObject({ 'KOTY|dec': 'none', 'PARCELY|frac': 'none', 'PARCELY|int': 'none', 'SITE|text': 'none' }); // prettier-ignore
    for (const p of r.points) expect(['5', '1', '3'].includes(p.text?.[0] ?? '')).toBe(/^[45]\d\.\d\d$/.test(p.text ?? '') && p.text?.[0] === '5'); // prettier-ignore
    // Kóta ve stejné hladině a stejným písmem jako výšky: do terénu sama nevstoupí.
    const same = surveyDxf(POINTS)
      .replace(/KOTY/g, 'VYSKY')
      .replace(/40\n1.4\n1\n32.50/, '40\n0.9\n1\n32.50');
    const q = readSurvey(openSurvey(same), { ground: hill });
    expect(used(q.points)).toEqual(TRUTH);
    expect(q.points.filter((p) => p.text === '32.50')).toMatchObject([{ issue: 'orphan', state: 'waiting' }]);
  });

  it('navrh-teren T1c 10: „49.57“ i „49,57“ je 249,57 a hlášení řekne, že se přičetlo 200 m', () => {
    for (const comma of [false, true]) {
      const r = dxf({ comma });
      expect(r.facts.base).toBe(200);
      expect(used(r.points)).toEqual(TRUTH);
    }
    // Bez výšek okolí se program zeptá a do odpovědi nic nevloží.
    expect(dxf({}, {}).ask).toBe('base');
    expect(used(dxf({}, { reading: { base: 200 } }).points)).toEqual(TRUTH);
    // Svah přes stovku: 299,5 psané 99.50 a 300,8 psané 00.80.
    const over = POINTS.map((p) => ({ ...p, z: p.z + 50 }));
    const lines = surveyDxf(over, { short: 200 }).replace(/\n1\n10(\d\.\d\d)\n/g, '\n1\n0$1\n');
    const r = readSurvey(openSurvey(lines), { ground: (e, n) => hill(e, n) + 50 });
    expect(used(r.points)).toEqual(POINTS.map((p) => [p.e.toFixed(2), p.n.toFixed(2), (p.z + 50).toFixed(2)].join(' ')).sort()); // prettier-ignore
  });

  it('navrh-teren T1c 11: bod bez výšky, dva texty, výška o 10 m jinde a text bez bodu čekají', () => {
    const orphan = [E0 - 33, N0 + 24, hill(E0 - 33, N0 + 24)] as const;
    for (const ground of [hill, undefined]) {
      const o: DrawingOptions = { short: 0, errors: { missing: 20, two: 40, typo: 31, orphan } };
      const r = dxf(o, { ground });
      expect(issues(r.points)).toEqual(['missing', 'orphan', 'suspect', 'two']);
      expect(used(r.points)).toHaveLength(60);
      const typo = r.points.find((p) => p.issue === 'suspect') as SurveyPoint;
      expect(typoFix(typo)).toBeCloseTo(POINTS[31]?.z as number, 2);
      const two = r.points.find((p) => p.issue === 'two');
      expect(two).toMatchObject({ z: POINTS[40]?.z, other: { z: expect.closeTo((POINTS[40]?.z as number) + 0.38, 2) as number } }); // prettier-ignore
    }
  });

  it('navrh-teren T1c 11: odsunutý text čeká na potvrzení, sám do terénu nevstoupí', () => {
    const r = dxf({ movedEach: 12 });
    expect(issues(r.points)).toEqual(Array(5).fill('moved'));
    expect(used(r.points)).toHaveLength(58);
    for (const p of r.points.filter((q) => q.issue === 'moved')) expect(p.z).toBe(POINTS.find((q) => Math.hypot(q.e - p.e, q.n - p.n) < 0.01)?.z); // prettier-ignore
  });

  it('navrh-teren T1c 12: ukážu jeden bod a jeho výšku, ostatní se dohledají', () => {
    // Texty střídavě vpravo a vlevo dole: žádný posun nesedí u 60 % bodů.
    const [a, b, c] = [surveyDxf(POINTS.slice(0, 27)), surveyDxf(POINTS.slice(27, 47), { offset: [-4, -1.4] }), surveyDxf(POINTS.slice(47), { offset: [1.2, -2.2] })]; // prettier-ignore
    const body = (s: string) => s.slice(s.indexOf('2\nENTITIES\n') + 11, s.lastIndexOf('0\nENDSEC'));
    const file = openSurvey(a.replace(body(a), body(a) + body(b) + body(c)));
    const r = readSurvey(file, { ground: hill });
    expect(r.ask).toBe('pattern');
    expect(used(r.points)).toHaveLength(0);
    if (file.format !== 'dxf') throw new Error('čekám výkres');
    const mark = r.pairing?.links[3]?.mark as number;
    const at = file.drawing.marks[mark] as { x: number; y: number };
    const label = file.drawing.texts.findIndex((t) => t.row === 'VYSKY|dec' && Math.hypot(t.x - at.x - 0.7, t.y - at.y - 0.8) < 0.1); // prettier-ignore
    const q = readSurvey(file, { ground: hill, hint: { mark, text: label } });
    expect(q.ask).toBeUndefined();
    expect(used(q.points)).toEqual(TRUTH.filter((t) => used(q.points).includes(t)));
    expect(used(q.points).length).toBeGreaterThanOrEqual(27);
    // Zbylé výšky najde jako odsunuté texty; nic nezůstane potichu.
    expect(q.points.filter((p) => p.state === 'waiting' && !p.issue)).toEqual([]);
  });

  it('navrh-teren T1c 13: Načíst znovu použije stejné hladiny a zachová opravy', () => {
    const first = dxf({ short: 0, errors: { missing: 20, two: 40, typo: 31 } });
    const fixed = first.points.map((p): SurveyPoint => {
      if (!p.issue) return p;
      const { issue, state: _s, ...rest } = p;
      if (issue === 'missing') return { ...rest, z: 251.11, from: 'manual', checked: true };
      if (issue === 'two') return { ...rest, z: p.other?.z ?? null, checked: true };
      return { ...p, state: 'excluded', checked: true };
    });
    // Nový soubor: jiné body posunuté o pár cm výš, stejné chyby.
    const next = surveyDxf(POINTS.map((p) => ({ ...p, z: p.z + 0.03 })), { short: 0, errors: { missing: 20, two: 40, typo: 31 } }); // prettier-ignore
    const r = readSurvey(openSurvey(next), { ground: hill, reading: first.reading, old: fixed });
    expect(r.reading.layers).toEqual(first.reading.layers);
    expect(issues(r.points)).toEqual([]);
    const at = (i: number) => r.points.find((p) => Math.abs(p.e - (POINTS[i]?.e as number)) < 0.01 && Math.abs(p.n - (POINTS[i]?.n as number)) < 0.01); // prettier-ignore
    expect(at(20)).toMatchObject({ z: 251.11, from: 'manual', checked: true });
    expect(at(40)).toMatchObject({ checked: true, z: expect.closeTo((POINTS[40]?.z as number) + 0.41, 2) as number }); // prettier-ignore
    expect(at(31)).toMatchObject({ state: 'excluded' });
    expect(at(5)?.z).toBeCloseTo((POINTS[5]?.z as number) + 0.03, 2);
  });
});

describe('navrh-teren 3.2: párování se potichu nesplete', () => {
  it('navrh-teren 3.2: 20 vymyšlených výkresů s odsunutými texty a třemi chybami', () => {
    let [all, sure, waits] = [0, 0, 0];
    for (let seed = 1; seed <= 20; seed++) {
      const list = inventedPoints([E0, N0], hill, { seed, step: seed % 2 ? 6 : 4 });
      const file = surveyDxf(list, { seed, movedEach: 9 + (seed % 5), errors: { missing: 20, two: 40, typo: 31 }, comma: seed % 3 === 0 }); // prettier-ignore
      const r = readSurvey(openSurvey(file), { ground: hill });
      const truth = new Map(list.map((p) => [`${p.e.toFixed(2)} ${p.n.toFixed(2)}`, p.z]));
      for (const p of r.points) {
        if (p.state) waits++;
        else {
          sure++;
          expect(p.z).toBeCloseTo(truth.get(`${p.e.toFixed(2)} ${p.n.toFixed(2)}`) as number, 2);
        }
      }
      all += list.length;
    }
    expect(sure / all).toBeGreaterThan(0.8);
    expect(waits).toBeGreaterThan(60);
  });
});
