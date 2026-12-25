// Terénní hrany v průvodci zaměřením bez obrazovky (navrh-teren T2, maketa DX3): výšky z bodů, konec hrany, druh,
// kódy a vložení i nové načtení jedním krokem Zpět. Data jsou vymyšlená.
import { expect, it } from 'vitest';
import {
  buildSample,
  createGlobalId,
  findSample,
  sampleEdgeFiles,
  surveysOf,
  terrainEdges,
  withHeight,
  type PointSource,
} from '@bim-light/core';
import { Session } from '../../session/session.ts';
import { terrainUi } from '../../session/terrain-ui.ts';
import { openCount } from './edge-texts.ts';
import { insertSurvey } from './survey-insert.ts';
import { SurveyWork } from './survey-work.ts';

const net = { download: () => Promise.reject(new Error('offline')) };
const project = () => new Session(buildSample(findSample('teren-hrany')!, () => createGlobalId()));
const sourceOf = (s: Session) => surveysOf(s.model.site!.terrain!)[0]!;
function wizard(s: Session, old: PointSource | null = sourceOf(s), file = 0) {
  const w = new SurveyWork(
    () => s.model,
    net,
    '2026-12-25',
    () => {},
    old,
  );
  terrainUi(s).survey = w;
  const f = sampleEdgeFiles(s.model.project.georef)[file]!;
  w.load({ ...f, size: f.text.length });
  return w;
}
const edge = (w: SurveyWork, name: string) => w.edges.find((r) => r.line.name === name)!;

it('navrh-teren T2 1, 2: průvodce ukáže hrany souboru, pata svahu čeká na konec', () => {
  const w = wizard(project());
  expect(w.edges.map((r) => r.line.name)).toEqual(['Horní hrana svahu', 'Pata svahu', 'Zídka u terasy', 'Obrubník']); // prettier-ignore
  expect(openCount(w.edges)).toBe(1);
  const toe = edge(w, 'Pata svahu');
  expect([toe.points, toe.vertices.at(-1)!.z]).toEqual([4, null]);
  w.changeEdge(toe.line.id, { end: 'cut' });
  expect(openCount(w.edges)).toBe(0);
  expect(w.pickedEdge).toBe(toe.line.id);
});

it('navrh-teren T2 2: rozhodnutí o hraně přežije vložení i Načíst znovu, vložení je jeden krok Zpět', () => {
  const s = project();
  const w = wizard(s);
  w.changeEdge(edge(w, 'Pata svahu').line.id, { end: 251.3 });
  w.changeEdge(edge(w, 'Obrubník').line.id, { kind: 'none' });
  const before = s.model.site;
  expect(insertSurvey(s, w)).toBe(true);
  const now = terrainEdges(s.model.site!.terrain!);
  expect(now.find((r) => r.line.name === 'Pata svahu')).toMatchObject({ state: 'ok' });
  expect(now.every((r) => r.line.sourceId === sourceOf(s).id)).toBe(true);
  const again = wizard(s);
  expect(edge(again, 'Pata svahu').vertices.at(-1)!.z).toBeCloseTo(251.3, 6);
  expect(edge(again, 'Obrubník').state).toBe('off');
  s.undo();
  expect(s.model.site).toEqual(before);
});

it('navrh-teren T2 1: opravená výška bodu hned opraví hranu', () => {
  const w = wizard(project());
  const v = edge(w, 'Horní hrana svahu').vertices[0]!;
  const i = w.points.findIndex((p) => p.e === v.e && p.n === v.n);
  w.decide([i], (p) => withHeight(p, 240));
  expect(edge(w, 'Horní hrana svahu').vertices[0]!.z).toBeCloseTo(240, 6);
});

it('navrh-teren T2 6: zrcadlený výkres a výkres s atributy dají tytéž hrany', () => {
  const s = project();
  const heights = (file: number) =>
    wizard(s, sourceOf(s), file).edges.map((r) => r.vertices.map((v) => v.z && Math.round(v.z * 100)));
  const plain = heights(0);
  expect(heights(1)).toEqual(plain);
  expect(heights(2)).toEqual(plain);
});

it('navrh-teren T2 / 3.2: v seznamu bodů jde kód označit jako hranu', () => {
  const s = new Session(buildSample(findSample('nastroj-3d')!, () => createGlobalId()));
  const w = new SurveyWork(
    () => s.model,
    net,
    '2026-12-25',
    () => {},
  );
  const rows = Array.from({ length: 30 }, (_, i) => {
    const [e, n] = [741_500 + (i % 6) * 8, 1_044_050 + Math.floor(i / 6) * 8];
    return `${i + 1} ${e}.00 ${n}.00 ${(250 + i / 10).toFixed(2)} ${i > 11 && i < 18 ? 'svah' : 'ter'}`;
  });
  w.load({ name: 'body.txt', size: 1, text: rows.join('\n') });
  w.setEdgeCode('svah', true);
  expect(w.edges.map((r) => [r.points, r.state])).toEqual([[6, 'ok']]);
  w.setEdgeCode('svah', false);
  expect(w.edges).toEqual([]);
});
