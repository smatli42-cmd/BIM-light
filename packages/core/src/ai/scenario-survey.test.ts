// Scénář AI: zaměření geodeta do terénu z ČÚZK (navrh-teren T1c): přečíst nanečisto, vložit, vyřešit nejasné body,
// napojení, posun a Načíst znovu. Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { codedDxf, codedPoints } from '../samples/zamereni-kody.ts';
import { inventedPoints, surveyDxf, surveyTxt } from '../samples/zamereni-ukazka.ts';
import { must, start } from './scenario-helpers.ts';

const [E0, N0] = [-741_600, -1_044_000];
const hill = (e: number, n: number) => 250 + (n - N0) * 0.05 + (e - E0) * 0.02;
const POINTS = inventedPoints([E0, N0], hill);
const grid = { x0: E0 - 60, y0: N0 - 60, step: 5, cols: 25, rows: 25, elevations: Array.from({ length: 625 }, (_, i) => hill(E0 - 60 + (i % 25) * 5, N0 - 60 + Math.floor(i / 25) * 5)), origin: 'cuzk', fetched: '2026-12-25' }; // prettier-ignore
const georef = { sjtskY: -E0, sjtskX: -N0, rotationDeg: 0, elevationBpv: 250 };
const day = '2026-12-25';

interface Issue {
  index: number;
  issue: string;
  at: { x: number; y: number };
  suggested: number | null;
}
interface Summary {
  sources: { id: string; kind: string; points: number; waiting?: number; againstCuzk?: { verdict: string; median: number } | null }[]; // prettier-ignore
  blend?: number;
}

describe('navrh-teren T1c: AI vloží zaměření', () => {
  it('výkres DXF do terénu z ČÚZK, nejasné body rozhodne a soubor načte znovu', () => {
    const c = start();
    c.ai.call('terrain.create', { grid, georef });
    const errors = { missing: 20, two: 40, typo: 31 };
    const text = surveyDxf(POINTS, { errors });
    const seen = c.ai.call<{ format: string; ask: string | null; facts: { base: number }; content: { key: string }[] }>('terrain.readSurvey', { text }); // prettier-ignore
    expect(seen).toMatchObject({ format: 'dxf', ask: null, facts: { base: 200, points: 63 } });
    const [id] = c.ai.call<string[]>('terrain.importSurvey', { text, file: 'vymysl.dxf', fetched: day });
    const issues = () => c.ai.call<Issue[]>('terrain.surveyIssues', {});
    expect(issues().map((i) => i.issue).sort()).toEqual(['missing', 'suspect', 'two']); // prettier-ignore
    const of = (issue: string) => must(issues().find((i) => i.issue === issue));
    c.ai.call('terrain.excludePoints', { points: [of('missing').index] });
    const typo = of('suspect');
    c.ai.call('terrain.setPointHeight', { point: typo.index, z: typo.suggested });
    c.ai.call('terrain.acceptPoints', { points: [of('two').index] });
    expect(issues()).toEqual([]);
    const at = c.ai.call<{ bpv: number }>('terrain.heightAt', { point: typo.at });
    expect(at.bpv).toBeCloseTo(must(POINTS[31]).z, 2);
    const summary = () => c.ai.call<Summary>('terrain.summary');
    expect(summary().sources.map((s) => s.kind)).toEqual(['grid', 'points']);
    expect(summary().sources[1]).toMatchObject({ points: 62, waiting: 0, againstCuzk: { verdict: 'ok' } });
    // Celý soubor o 0,40 m níž a zpět, užší pás napojení, vlastní hranice.
    c.ai.call('terrain.shiftSource', { dz: -0.4 });
    expect(c.ai.call<{ bpv: number }>('terrain.heightAt', { point: typo.at }).bpv).toBeCloseTo(must(POINTS[31]).z - 0.4, 2); // prettier-ignore
    c.ai.call('terrain.shiftSource', { dz: 0 });
    c.ai.call('terrain.setSurveyBoundary', { blend: 5, ring: [[E0 - 15, N0 - 12], [E0 + 15, N0 - 12], [E0 + 15, N0 + 12], [E0 - 15, N0 + 12]] }); // prettier-ignore
    expect(summary().blend).toBe(5);
    c.ai.call('terrain.setSurveyBoundary', { ring: null });
    // Nový soubor od geodeta: moje opravy zůstanou.
    c.ai.call('terrain.importSurvey', { text: surveyDxf(POINTS, { errors, seed: 5 }), file: 'vymysl-2.dxf', fetched: day, sourceId: id }); // prettier-ignore
    expect(issues()).toEqual([]);
    expect(c.ai.call<{ count: number }>('terrain.points', { state: 'excluded' }).count).toBe(1);
    expect(c.ai.call<{ points: { from: string }[] }>('terrain.points', { near: typo.at, radius: 100 }).points).toMatchObject([{ from: 'manual' }]); // prettier-ignore
  });

  it('navrh-teren T1c 7: seznam bodů bez ČÚZK založí terén sám a okolí se přidá potom', () => {
    const c = start();
    const [terrainId] = c.ai.call<string[]>('terrain.importSurvey', { text: surveyTxt(POINTS), file: 'vymysl.txt', fetched: day, georef }); // prettier-ignore
    expect(terrainId).toBeTruthy();
    const bpv = (x: number, y: number) => c.ai.call<{ bpv: number | null }>('terrain.heightAt', { point: { x, y } }).bpv; // prettier-ignore
    const before = bpv(0, 0);
    expect(before).toBeCloseTo(hill(E0, N0) + 0.06, 1);
    expect(bpv(45_000, 0)).toBeNull();
    c.ai.call('terrain.addSource', { grid });
    expect(bpv(0, 0)).toBe(before);
    expect(bpv(45_000, 0)).toBeCloseTo(hill(E0 + 45, N0), 2);
    expect(c.ai.call<Summary>('terrain.summary').sources.map((s) => s.kind)).toEqual(['grid', 'points']);
  });

  it('navrh-teren T1c 11: nejasný soubor program nevloží a řekne, co chybí', () => {
    const c = start();
    const call = (text: string, more = {}) => () => c.ai.call('terrain.importSurvey', { text, file: 'x', fetched: day, georef, ...more }); // prettier-ignore
    expect(call(surveyDxf(POINTS))).toThrow(/zkrácené/);
    expect(call('jen poznámka\nbez čísel')).toThrow(/souřadnice/);
    expect(call(surveyTxt(POINTS.map((p) => ({ ...p, e: p.e + 700_000, n: p.n + 1_000_000 }))))).toThrow(/shift/); // prettier-ignore
    expect(call(surveyDxf(POINTS), { base: 200 })).not.toThrow();
    expect(call(surveyDxf(POINTS), { layers: { 'VYSKY|dec': 'cokoli' } })).toThrow(/povoleno/);
  });
});

describe('navrh-teren T2: AI vloží výkres s kódy bodů', () => {
  it('navrh-teren 3.2: body na střeše vynechá, hrany z kódů zapne, vrácená střecha čeká', () => {
    const c = start();
    const text = codedDxf(
      codedPoints((x, y) => hill(E0 + x, N0 + y)),
      [E0, N0],
    );
    const seen = c.ai.call<{ facts: { building: { code: string }[]; edgeCodes: { code: string }[] } }>('terrain.readSurvey', { text }); // prettier-ignore
    expect(seen.facts.building.map((b) => b.code)).toEqual(['STRECHA', 'ATIKA', 'strecha hreben']);
    const edgeCodes = seen.facts.edgeCodes.map((b) => b.code);
    const base = { text, file: 'vymysl.dxf', fetched: day, georef };
    const [, id] = c.ai.call<string[]>('terrain.importSurvey', { ...base, edgeCodes });
    const count = (state: string) => c.ai.call<{ count: number }>('terrain.points', { state }).count;
    expect([count('excluded'), count('waiting')]).toEqual([10, 0]);
    expect(c.ai.call<{ breaklines: { name: string }[] }>('terrain.breaklines').breaklines.map((l) => l.name)).toEqual(['KRESBA', 'HH', 'DH']); // prettier-ignore
    c.ai.call('terrain.importSurvey', { ...base, sourceId: id, keepCodes: ['STRECHA'] });
    expect([count('excluded'), count('waiting')]).toEqual([6, 4]);
  });
});
