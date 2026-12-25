// Hrany z výkresu a další podoby DXF (docs/navrh-teren.md, T2 1, 4–6). Výkres je vymyšlený (samples/zamereni-hrany.ts).
import { describe, expect, it } from 'vitest';
import { edgesDxf, slopeDrawing, type EdgeDrawing, type EdgeDrawingOptions } from '../../samples/zamereni-hrany.ts'; // prettier-ignore
import type { SurveyPoint } from '../survey-types.ts';
import type { Terrain } from '../types.ts';
import { edgesOver } from './edges.ts';
import { openSurvey, readSurvey, type ReadOptions, type SurveyResult } from './read.ts';
import { terrainMesh } from './surface.ts';

const [E, N] = [-700_100, -1_060_100];
const hill = (x: number, y: number) => 250.2 + x * 0.04 - y * 0.05 + Math.sin(x / 17) * 0.6;
const ground = (e: number, n: number) => hill(e - E, n - N);
const place = ([x, y]: readonly [number, number]) => [E + x, N + y] as const;
const SLOPE = slopeDrawing(hill);
const read = (o: EdgeDrawingOptions = {}, r: ReadOptions = {}, d: EdgeDrawing = SLOPE) => readSurvey(openSurvey(edgesDxf(d, place, o)), { ground, ...r }); // prettier-ignore
const edge = (r: SurveyResult, name: string) => edgesOver(r.points, r.edges).find((e) => e.line.name === name)!; // prettier-ignore
const terrain = (r: SurveyResult): Terrain => ({
  id: 't', status: 'existing', breaklines: r.edges.map((l) => ({ ...l, sourceId: 's' })),
  sources: [{ id: 's', kind: 'points', origin: 'other', fetched: '2026-12-25', file: 'v.dxf', points: r.points, reading: r.reading }],
}); // prettier-ignore

describe('navrh-teren T2: hrany z plochého výkresu', () => {
  it('navrh-teren T2 1: hrana svahu má jméno hladiny a výšky z bodů, pata má otevřený konec', () => {
    const r = read();
    expect(r.ask).toBeUndefined();
    expect(r.edges.map((l) => [l.name, l.kind])).toEqual([
      ['Horní hrana svahu', 'slope'],
      ['Pata svahu', 'slope'],
      ['Zídka u terasy', 'wall'],
      ['Obrubník', 'kerb'],
    ]);
    const top = edge(r, 'Horní hrana svahu');
    expect(top).toMatchObject({ points: 8, state: 'ok' });
    expect(top.vertices.map((v) => v.from).filter((f) => f === 'between')).toHaveLength(1);
    expect(edge(r, 'Pata svahu')).toMatchObject({ points: 4, state: 'open', open: { start: false, end: true } }); // prettier-ignore
  });

  it('navrh-teren T2 4: zídka ze dvou výšek u bodů a obrubník ze dvou čar mají horní i dolní výšku', () => {
    const r = read();
    const wall = edge(r, 'Zídka u terasy');
    expect(wall.state).toBe('ok');
    for (const v of wall.vertices) expect(v.z! - v.low!).toBeCloseTo(0.8, 1);
    expect(r.points.filter((p) => p.low !== undefined)).toHaveLength(4);
    expect(r.points.filter((p) => p.state === 'waiting')).toEqual([]);
    const kerb = edge(r, 'Obrubník');
    expect(kerb.state).toBe('ok');
    expect(kerb.line.foot).toBeDefined();
    const t = terrain(r);
    const at = (x: number, y: number) => terrainMesh(t)!.heightAt(E + x, N + y)!;
    expect(at(6, -4.9) - at(6, -5.1)).toBeGreaterThan(0.7);
    expect(at(20.2, 3) - at(20.45, 3)).toBeGreaterThan(0.08);
  });

  it('navrh-teren T1c 11: dvě výšky na čáře, kterou program za zídku nepokládá, čekají na rozhodnutí', () => {
    const d = { ...SLOPE, lines: SLOPE.lines.map((l) => (l.layer.startsWith('Zídka') ? { ...l, layer: 'CARY' } : l)) }; // prettier-ignore
    const r = read({}, {}, d);
    expect(r.points.filter((p) => p.issue === 'two')).toHaveLength(4);
    // Čára je v seznamu, aby šla za zídku označit.
    expect(edge(r, 'CARY')).toMatchObject({ state: 'few' });
    const wall = r.edges.map((l) => (l.name === 'CARY' ? { ...l, kind: 'wall' as const } : l));
    const q = read({}, { oldEdges: wall, old: r.points, reading: r.reading }, d);
    expect(edge(q, 'CARY')).toMatchObject({ state: 'ok', line: { kind: 'wall' } });
    expect(q.points.some((p) => p.issue === 'two')).toBe(false);
  });

  it('navrh-teren 3.2: šrafy svahu se vynechají a úsečky na sebe navazující jsou jedna hrana', () => {
    const lines = SLOPE.lines[0]!.points.slice(1).map((p, i) => ({ layer: 'HRANY', points: i % 2 ? [SLOPE.lines[0]!.points[i]!, p] : [p, SLOPE.lines[0]!.points[i]!] })); // prettier-ignore
    const r = read({}, {}, { points: SLOPE.points, lines: [...lines, ...SLOPE.lines.slice(5)] });
    expect(r.edges).toHaveLength(1);
    expect(r.edges[0]!.vertices).toHaveLength(9);
    expect(edge(r, 'HRANY')).toMatchObject({ points: 8, state: 'ok' });
  });

  it('navrh-teren T1c 13 / T2: Načíst znovu zachová druh, konec i zapsanou výšku hrany', () => {
    const first = read();
    const old = first.edges.map((l) => {
      if (l.name === 'Pata svahu') return { ...l, id: 'pata', end: 'cut' as const, tolerance: 0.1 };
      return l.name.startsWith('Horní') ? { ...l, id: 'horni', kind: 'none' as const } : l;
    });
    const back = SLOPE.lines.map((l) => ({ ...l, points: [...l.points].reverse() }));
    const r = read({}, { oldEdges: old, old: first.points, reading: first.reading }, { ...SLOPE, lines: [...back].reverse() }); // prettier-ignore
    expect(r.edges).toHaveLength(4);
    expect(new Set(r.edges.map((l) => l.id)).size).toBe(4);
    expect(edge(r, 'Pata svahu').line).toMatchObject({ id: 'pata', start: 'cut', tolerance: 0.1 });
    expect(edge(r, 'Pata svahu').state).toBe('ok');
    expect(edge(r, 'Horní hrana svahu')).toMatchObject({ state: 'off', line: { id: 'horni' } });
    expect(edge(r, 'Obrubník').line.foot).toBeDefined();
  });

  it('navrh-teren 3.2: skok výšky přes hranu není podezřelý', () => {
    const cliff = (up: boolean): EdgeDrawing => ({
      points: [-12, -8, -4, 4, 8, 12].flatMap((y) => [-15, -9, -3, 3, 9, 15].map((x) => ({ at: [x + y / 9, y] as const, z: hill(x, y) + (y > 0 ? 4 : 0) }))), // prettier-ignore
      lines: up ? [{ layer: 'HRANY', points: [[-15, 0], [15, 0]] }] : [], // prettier-ignore
    });
    const suspect = (up: boolean) => read({}, { ground: undefined, reading: { base: 200 } }, cliff(up)).points.filter((p) => p.issue === 'suspect').length; // prettier-ignore
    expect(suspect(true)).toBe(0);
  });
});

describe('navrh-teren T2 5: tentýž terén z textu, z atributu i ze skutečného Z', () => {
  // Svah s celou patou; vrchol bez bodu má v prostorovém výkresu výšku mezi sousedy.
  const base = slopeDrawing(hill);
  const [top, toe] = [base.lines[0]!, base.lines[1]!];
  const last = toe.points.at(-1)!;
  const points = [...base.points.map(({ at, z }) => ({ at, z })), { at: last, z: Math.round(hill(...last) * 100) / 100 }]; // prettier-ignore
  const flat: EdgeDrawing = { points, lines: [top, toe] };
  const text = read({}, {}, flat);
  const full: EdgeDrawing = {
    points,
    lines: flat.lines.map((l, i) => ({ ...l, zs: edgesOver(text.points, text.edges)[i]!.vertices.map((v) => v.z!) })), // prettier-ignore
  };
  const list = (ps: readonly SurveyPoint[]) => ps.map((p) => `${p.e} ${p.n} ${p.z}`).sort();

  it.each(['attribute', 'z'] as const)('navrh-teren T2 5: %s', (heights) => {
    const r = read({ heights }, {}, full);
    expect(r.ask).toBeUndefined();
    expect(r.points.filter((p) => p.state)).toEqual([]);
    expect(new Set(r.points.map((p) => p.from))).toEqual(new Set([heights]));
    expect(list(r.points)).toEqual(list(text.points));
    const [a, b] = [terrainMesh(terrain(text))!, terrainMesh(terrain(r))!];
    expect(b.triangles.length).toBe(a.triangles.length);
    for (let x = -13; x < 18; x += 1.7)
      for (let y = -8; y < 20; y += 1.3) {
        const z = a.heightAt(E + x, N + y);
        if (z === null) expect(b.heightAt(E + x, N + y)).toBeNull();
        else expect(b.heightAt(E + x, N + y)).toBeCloseTo(z, 2);
      }
  });

  it('navrh-teren T2 5: výška čáry se skutečným Z je i ve vrcholu bez bodu', () => {
    const r = read({ heights: 'z' }, {}, full);
    expect(
      edge(r, 'Horní hrana svahu')
        .vertices.map((v) => v.from)
        .sort(),
    ).toContain('z');
  });

  it('kontrola rozdílu T2: čáry nakreslené v nesmyslné výšce výšku nedají a zaměření jde načíst', () => {
    const low = { ...flat, lines: flat.lines.map((l) => ({ ...l, zs: l.points.map((_, i) => 3 + i) })) };
    const lines = read({ heights: 'z' }, {}, low).edges;
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.flatMap((l) => l.vertices).some((v) => v.z !== undefined)).toBe(false);
  });

  it('navrh-teren T2 5: plochý výkres nakreslený celý v jedné výšce výšku čárám nedá', () => {
    const one = { ...flat, lines: flat.lines.map((l) => ({ ...l, zs: l.points.map(() => 180) })) };
    const lines = read({ heights: 'z' }, {}, one).edges;
    expect(lines.flatMap((l) => l.vertices).some((v) => v.z !== undefined)).toBe(false);
  });
});

describe('navrh-teren T2 6: zrcadlený výkres a DWG', () => {
  it('navrh-teren T2 6: zrcadlený výkres pozná a srovná na tentýž terén', () => {
    const [a, b] = [read(), read({ mirror: true })];
    expect(a.facts.placing?.mirrored).toBeUndefined();
    expect(b.ask).toBeUndefined();
    expect(b.facts.placing?.mirrored).toBe(true);
    const list = (r: SurveyResult) => r.points.map((p) => `${p.e} ${p.n} ${p.z} ${p.low}`).sort();
    expect(list(b)).toEqual(list(a));
    expect(b.edges.map((l) => l.vertices)).toEqual(a.edges.map((l) => l.vertices));
  });

  it('navrh-teren T2 6: prohozené osy ve výkresu jsou také zrcadlení', () => {
    const swapped = readSurvey(openSurvey(edgesDxf(SLOPE, (p) => { const [e, n] = place(p); return [n, e]; })), { ground }); // prettier-ignore
    expect(swapped.facts.placing).toMatchObject({ order: 'xy', mirrored: true });
    expect(edge(swapped, 'Horní hrana svahu').points).toBe(8);
  });

  it('navrh-teren T2 6: DWG odmítne s radou uložit jako DXF', () => {
    expect(() => openSurvey('AC1032\0\0\0')).toThrow(/DWG.*DXF/);
  });
});

describe('navrh-teren 3.4: hrany z kódů v seznamu bodů', () => {
  it('navrh-teren 3.4: body se stejným kódem po sobě jsou hrana, jen když ji kód znamená', () => {
    const rows = SLOPE.points.map((p, i) => ({
      no: i,
      p,
      code: Math.abs(p.at[1] - 15.4) < 0.8 ? 'HR' : 'ter',
    }));
    const file = openSurvey(rows.map(({ no, p, code }) => `${no + 1} ${(-E - p.at[0]).toFixed(2)} ${(-N - p.at[1]).toFixed(2)} ${p.z.toFixed(2)} ${code}`).join('\n')); // prettier-ignore
    expect(readSurvey(file).edges).toEqual([]);
    const r = readSurvey(file, { reading: { edgeCodes: ['HR'] } });
    expect(r.edges).toHaveLength(1);
    expect(edge(r, 'HR')).toMatchObject({ points: 8, state: 'ok' });
  });
});
