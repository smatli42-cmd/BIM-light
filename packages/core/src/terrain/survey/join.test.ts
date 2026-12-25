// Ruční spojení bodu s textem a řez hranicí zaměření (navrh-teren T1c 5, 12) na vymyšlených souborech ukázky.
import { expect, it } from 'vitest';
import { sequentialIds } from '../../ids/index.ts';
import { buildSample, findSample } from '../../samples/index.ts';
import { sampleSurveyFiles } from '../../samples/scenes-teren.ts';
import { edgeSection } from './edge-section.ts';
import { joined } from './join.ts';
import { openSurvey, readSurvey } from './read.ts';

const drawing = () => {
  const doc = openSurvey(sampleSurveyFiles()[0]!.text);
  if (doc.format !== 'dxf') throw new Error('Ukázka není výkres.');
  return { d: doc.drawing, r: readSurvey(doc) };
};
const keyOf = (map: ReadonlyMap<number, number>, i: number) => [...map].find(([, x]) => x === i)![0];

it('navrh-teren T1c 12 / ruční spojení: ukázaný text je výška, text bez bodu přestane čekat', () => {
  const { d, r } = drawing();
  const at = r.points.findIndex((p) => p.issue === 'missing');
  const own = r.points.findIndex((p) => p.issue === 'orphan');
  const points = joined(r, d, keyOf(r.ofMark, at), keyOf(r.ofText, own))!;
  expect(points[at]).toMatchObject({ z: r.points[own]!.z, checked: true });
  expect(points[at]!.state).toBeUndefined();
  expect(points[own]!.state).toBe('excluded');
});

it('navrh-teren 3.2 / ruční spojení: bod, kterému text patřil, zůstane bez výšky a čeká', () => {
  const { d, r } = drawing();
  const at = r.points.findIndex((p) => p.issue === 'missing');
  const link = r.pairing!.links.find((l) => !l.other && !r.points[r.ofMark.get(l.mark)!]!.state)!;
  const from = r.ofMark.get(link.mark)!;
  const points = joined(r, d, keyOf(r.ofMark, at), link.text ?? -1)!;
  expect(points[at]!.z).toBe(r.points[from]!.z);
  expect(points[from]).toMatchObject({ z: null, issue: 'missing', state: 'waiting' });
});

it('navrh-teren T1c 5 / řez hranicí: s přechodem plynule, bez úprav skok u hranice', () => {
  const plain = buildSample(findSample('teren-zamereni')!, sequentialIds()).site!.terrain!;
  const t = { ...plain, sources: plain.sources.map((s) => (s.kind === 'points' ? { ...s, shiftZ: 1 } : s)) };
  const smooth = edgeSection(t)!;
  expect(smooth.ground.length).toBeGreaterThan(20);
  // Body v řezu leží na čáře terénu.
  expect(smooth.points.length).toBeGreaterThan(1);
  for (const [d, z] of smooth.points) {
    const near = smooth.surface.reduce((a, b) => (Math.abs(a[0] - d) < Math.abs(b[0] - d) ? a : b));
    expect(Math.abs(near[1] - z)).toBeLessThan(0.12);
  }
  const jump = (list: readonly (readonly [number, number])[]) =>
    Math.max(
      ...list.slice(1).map((p, i) => Math.abs(p[1] - list[i]![1]) / Math.max(p[0] - list[i]![0], 0.01)),
    );
  const step = edgeSection({ ...t, blend: 0 })!;
  expect(Math.abs(step.delta)).toBeGreaterThan(0.8);
  expect(jump(step.surface)).toBeGreaterThan(2 * jump(smooth.surface));
});

it('kontrola rozdílu T1c / ruční spojení přežije nové čtení, bez textu geodeta se zahodí', () => {
  const { d, r } = drawing();
  const at = r.points.findIndex((p) => p.issue === 'missing');
  const link = r.pairing!.links.find((l) => !l.other && !r.points[r.ofMark.get(l.mark)!]!.state)!;
  const from = r.ofMark.get(link.mark)!;
  const old = joined(r, d, keyOf(r.ofMark, at), link.text ?? -1)!;
  // Čte se znovu s okolím: spojení zůstane a výšky dostanou stovky.
  const again = readSurvey({ format: 'dxf', drawing: d }, { old, ground: () => 250 });
  expect(again.points[at]).toMatchObject({ z: r.points[from]!.z! + again.facts.base, checked: true });
  expect(again.points[from]).toMatchObject({ z: null, issue: 'missing' });
  const without = { ...d, texts: d.texts.map((t, i) => (i === link.text ? { ...t, text: '51.11' } : t)) };
  expect(readSurvey({ format: 'dxf', drawing: without }, { old }).points[at]!.z).toBeNull();
});

it('kontrola rozdílu T1c / svah přes stovku: ruční spojení i potvrzený bod berou stovky podle místa', () => {
  const { d, r } = drawing();
  const at = r.points.findIndex((p) => p.issue === 'missing');
  const low = { ...d, texts: d.texts.map((t, i) => (i === keyOf(r.ofText, r.points.findIndex((p) => p.issue === 'orphan')) ? { ...t, text: '00.80' } : t)) }; // prettier-ignore
  const spot = r.points[at]!;
  const ground = (e: number, n: number) => (Math.hypot(e - spot.e, n - spot.n) < 1 ? 301 : 250);
  const now = readSurvey({ format: 'dxf', drawing: low }, { ground });
  const text = low.texts.findIndex((t) => t.text === '00.80');
  expect(joined(now, low, keyOf(now.ofMark, at), text)![at]!.z).toBe(300.8);
});
