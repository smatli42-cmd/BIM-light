// Průvodce zaměřením bez obrazovky (navrh-teren T1c): čtení souboru, rozhodnutí o bodech, okolí z ČÚZK a vložení
// jedním krokem Zpět. Síť je falešná, data vymyšlená.
import { beforeEach, expect, it } from 'vitest';
import {
  accepted,
  buildSample,
  createGlobalId,
  findSample,
  heightAtJtsk,
  isSurvey,
  isUsed,
  sampleSurveyFiles,
  surveysOf,
  type DownloadRequest,
  type PointSource,
} from '@bim-light/core';
import { Session } from '../../session/session.ts';
import { terrainUi } from '../../session/terrain-ui.ts';
import { answer, hill } from './fake-cuzk.ts';
import { closeWizard, openSurveyWizard, switchSource } from './open.ts';
import { insertSurvey } from './survey-insert.ts';
import { countsOf, issuesOf } from './survey-view.ts';
import { SurveyWork } from './survey-work.ts';
import { comparedOf } from './SurveyCompare.tsx';

let asked: string[] = [];
let down = false;
const net = {
  download: (r: DownloadRequest) => {
    asked.push(r.url);
    return down ? Promise.reject(new Error('offline')) : Promise.resolve(answer(r.url));
  },
};

beforeEach(() => ([asked, down] = [[], false]));

const project = () => new Session(buildSample(findSample('nastroj-3d')!, () => createGlobalId()));
const file = (i: number) => {
  const f = sampleSurveyFiles()[i]!;
  return { ...f, size: f.text.length };
};
const wizard = (s: Session, old: PointSource | null = null) => {
  const w = new SurveyWork(
    () => s.model,
    net,
    '2026-12-25',
    () => {},
    old,
  );
  terrainUi(s).survey = w;
  return w;
};
/** Seznam bodů na kopci falešného ČÚZK, o `up` metrů výš. */
const onHill = (up = 0) => {
  const rows = Array.from({ length: 49 }, (_, i) => {
    const [e, n] = [-741_500 + (i % 7) * 8 + (i % 3), -1_044_050 + Math.floor(i / 7) * 8 + (i % 2)];
    return `${i + 1} ${-e}.00 ${-n}.00 ${(hill(e, n) + up).toFixed(2)}`;
  });
  return { name: 'kopec.txt', size: 1, text: rows.join('\n') };
};

it('navrh-teren T1c 7: bez internetu jde zaměření vložit, nic neodejde a okno řekne, co chybí', async () => {
  const s = project();
  const w = wizard(s);
  w.load(file(1));
  expect(w.hasAround).toBe(false);
  expect(asked).toEqual([]);
  down = true;
  await w.download();
  expect(w.error?.net).toBe(true);
  expect(w.points.length).toBe(63);
  insertSurvey(s, w);
  const t = s.model.site!.terrain!;
  expect(t.sources).toHaveLength(1);
  const [src] = surveysOf(t);
  for (const p of src!.points.filter(isUsed)) expect(heightAtJtsk(t, p.e, p.n)).toBeCloseTo(p.z, 3);
  expect(terrainUi(s).survey).toBeNull();
});

it('navrh-teren T1c 3, 5: vložení s okolím je jeden krok Zpět a soubor na síť nejde', async () => {
  const s = project();
  const w = wizard(s);
  w.load(onHill());
  await w.download();
  expect(w.error).toBeNull();
  expect(w.hasAround).toBe(true);
  expect(asked.length).toBeGreaterThan(2);
  expect(asked.join()).not.toContain('kopec.txt');
  const before = s.model;
  insertSurvey(s, w);
  expect(s.model.site!.terrain!.sources.map(isSurvey)).toEqual([false, true]);
  s.undo();
  expect(s.model.site?.terrain ?? null).toBe(before.site?.terrain ?? null);
  expect(s.model.project.georef).toEqual(before.project.georef);
});

it('navrh-teren T1c 6: soubor o 0,40 m výš průvodce ohlásí jako Jadran a po posunu sedí', async () => {
  const s = project();
  const w = wizard(s);
  w.load(onHill(0.4));
  await w.download();
  const c = comparedOf(w)!;
  expect(c.verdict).toBe('jadran');
  w.setEdge({ shiftZ: -c.median, shiftKept: true });
  expect(comparedOf(w)!.verdict).toBe('ok');
});

it('navrh-teren T1c 11: nejasné body čekají v K vyřešení a odpověď je vrátí do terénu', () => {
  const s = project();
  const w = wizard(s);
  w.load(file(0));
  expect(countsOf(w)).toMatchObject({ open: 4, orphans: 1 });
  const typo = issuesOf(w).find((i) => i.was.issue === 'suspect')!;
  w.decide([typo.index], accepted);
  expect(countsOf(w).open).toBe(3);
  expect(isUsed(w.points[typo.index]!)).toBe(true);
  // Rozhodnutý bod v seznamu zůstává, odpověď jde změnit.
  expect(issuesOf(w).some((i) => i.index === typo.index)).toBe(true);
});

it('navrh-teren T1c 12: ruční spojení bodu a textu v kresbě', () => {
  const s = project();
  const w = wizard(s);
  w.load(file(0));
  const miss = w.points.findIndex((p) => p.issue === 'missing');
  const orphan = w.points.findIndex((p) => p.issue === 'orphan');
  const mark = [...w.result!.ofMark].find(([, i]) => i === miss)![0];
  const text = [...w.result!.ofText].find(([, i]) => i === orphan)![0];
  w.startJoin();
  w.joinMark(mark);
  w.joinText(text);
  expect(isUsed(w.points[miss]!)).toBe(true);
  expect(w.points[miss]!.z).toBe(w.points[orphan]?.z ?? w.points[miss]!.z);
  expect(countsOf(w).open).toBe(2);
});

it('navrh-teren T1c 13: Načíst znovu zachová čtení, opravy i posun', () => {
  const s = project();
  const w = wizard(s);
  w.load(file(0));
  // Bez okolí se na stovky výšek ptá.
  expect(w.result!.ask).toBe('base');
  w.setBase(200);
  const typo = w.points.findIndex((p) => p.issue === 'suspect');
  w.decide([typo], accepted);
  w.setEdge({ shiftZ: -0.4 });
  insertSurvey(s, w);
  const old = surveysOf(s.model.site!.terrain!)[0]!;
  const again = wizard(s, old);
  again.load(file(0));
  expect(isUsed(again.points[typo]!)).toBe(true);
  expect(again.result!.reading.layers).toEqual(w.result!.reading.layers);
  insertSurvey(s, again);
  const now = surveysOf(s.model.site!.terrain!);
  expect(now).toHaveLength(1);
  expect(now[0]!.shiftZ).toBe(-0.4);
  expect(now[0]!.id).toBe(old.id);
});

it('navrh-teren T1c: přepnutí na Z ČÚZK a zpět rozdělanou práci neztratí, zavření ano', () => {
  const s = project();
  const w = openSurveyWizard(s);
  w.load(file(1));
  switchSource(s, false);
  expect(terrainUi(s).survey).toBeNull();
  switchSource(s, true);
  expect(terrainUi(s).survey).toBe(w);
  closeWizard(s);
  switchSource(s, true);
  expect(terrainUi(s).survey).not.toBe(w);
});

it('kontrola rozdílu T1c / potvrzené body dostanou přičtené stovky stejně jako ostatní', () => {
  const w = wizard(project());
  w.load(file(0));
  const moved = w.points.flatMap((p, i) => (p.issue === 'moved' ? [i] : []));
  w.decide(moved, accepted);
  w.setBase(200);
  for (const i of moved) expect(w.points[i]).toMatchObject({ checked: true });
  for (const p of w.points.filter(isUsed)) expect(p.z).toBeGreaterThan(240);
});

it('kontrola rozdílu T1c / vypnutý kód vyřadí i dřív potvrzený bod', () => {
  const w = wizard(project());
  w.load(file(1));
  const at = w.points.findIndex((p) => p.code === 'plot' && !p.state);
  w.decide([at], accepted);
  w.setCode('plot', false);
  expect(w.points[at]!.state).toBe('excluded');
});

it('kontrola rozdílu T1c / Načíst znovu s jinou částí pozemku: stará vlastní hranice nevadí', () => {
  const s = project();
  const w = wizard(s);
  w.load(file(1));
  const used = w.points.filter(isUsed);
  w.setEdge({ ring: [used[0]!, used[8]!, used[40]!].map((p) => [p.e, p.n] as const) });
  expect(insertSurvey(s, w)).toBe(true);
  const again = wizard(s, surveysOf(s.model.site!.terrain!)[0]!);
  const rows = file(1)
    .text.trim()
    .split('\n')
    .map((r) => r.split('  '));
  const east = rows.map(([no, y, ...rest]) => [no, (Number(y) - 300).toFixed(2), ...rest].join('  '));
  again.load({ ...file(1), text: east.join('\n') });
  again.setEdge({ ring: null });
  expect(insertSurvey(s, again)).toBe(true);
  expect(s.model.site!.terrain!.surveyBoundary).toBeUndefined();
});

it('navrh-teren 3.2: body na stavbě jdou jedním stiskem vrátit a zas vynechat, hrany z kódů jedním stiskem spojit', () => {
  const w = wizard(project());
  w.load(file(3));
  const out = () => w.points.filter((p) => p.state === 'excluded').length;
  const roof = w.result!.facts.building.map((c) => c.code);
  expect([out(), countsOf(w).open]).toEqual([10, 0]);
  w.setCodes(roof, true);
  expect([out(), countsOf(w).open]).toEqual([0, 10]);
  w.setCodes(roof, false);
  expect([out(), countsOf(w).open]).toEqual([10, 0]);
  w.setCode('ROH', false);
  expect(out()).toBe(14);
  w.setCode('ROH', true);
  const hrany = w.edges.length;
  w.setEdgeCodes(['HH', 'DH'], true);
  expect(w.edges.length).toBe(hrany + 2);
});
