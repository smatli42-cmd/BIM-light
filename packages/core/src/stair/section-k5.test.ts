import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { levelZ } from '../level-dim/value.ts';
import { sectionDimValue } from '../section-dim/points.ts';

const P = 'navrh-schodiste-ai-2 5.1 / řez schodištěm (K5)';

const sectionOf = (m: Model) => {
  const s = Object.values(m.sections).find((x) => x.name.includes('schodiště'));
  if (!s) throw new Error('Řez schodištěm chybí');
  return s;
};
const stairPrims = (m: Model, role: string): Primitive[] =>
  drawSection(m, sectionOf(m).id).primitives.filter(
    (p) => p.source.role === role && !!m.stairs[p.source.elementId ?? ''],
  );

describe(P, () => {
  const m = buildSample(findSample('schodiste-vykres')!, sequentialIds());
  const s = sectionOf(m);

  it(`${P}: čára v ose nástupního ramene, pohled k druhému rameni, měřítko 1 : 50`, () => {
    const [a, b] = s.points;
    expect(a!.y).toBeCloseTo(1400, 0);
    expect(b!.y).toBeCloseTo(1400, 0);
    expect(s.direction).toBe('left');
    expect(s.scale).toBe(50);
  });

  it(`${P}: nástupní rameno řezané se šrafou, za ním druhé rameno čárkovaně (zakryté hrany)`, () => {
    expect(stairPrims(m, 'obrys').length).toBeGreaterThan(0);
    const hidden = stairPrims(m, 'zakrytá hrana');
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every((p) => p.kind === 'line' && p.stroke.lineType === 'dashed')).toBe(true);
  });

  it(`${P}: popis ramen n × h × b podél sklonu u obou ramen`, () => {
    const t = stairPrims(m, 'popis ramene v řezu').map((p) => (p.kind === 'text' ? p.text : ''));
    expect(t).toEqual(['9 × 172,2 × 275', '9 × 172,2 × 275']);
  });

  it(`${P}: výšková kóta podesty čistá i hrubá (obklad), světlá výška od podlahy ke stropu`, () => {
    const levels = Object.values(m.levelDims).filter((d) => d.sectionId === s.id);
    const zs = levels.map((d) => levelZ(m, d.ref)).sort((x, y) => (x ?? 0) - (y ?? 0));
    expect(zs).toHaveLength(2);
    expect(zs[1]).toBeCloseTo(1550, 0);
    expect((zs[1] as number) - (zs[0] as number)).toBeGreaterThan(10);
    const clear = Object.values(m.sectionDims)
      .filter((d) => d.sectionId === s.id)
      .map((d) => Math.round(sectionDimValue(m, s, d) ?? 0))
      .sort((x, y) => x - y);
    // Od podlahy ke spodnímu líci stropu 2.NP; nad podestou je otvor ve stropě (podchodná výška) – bez kóty.
    const slab = Object.values(m.elements).find((e) => e.category === 'slab')!;
    expect(clear).toEqual([Math.round(levelZ(m, { kind: 'edge', elementId: slab.id, edge: 'bottom' })!)]);
  });

  it(`${P}: Rozhodl Code 139 – točité je celé v pohledu (žádný průřez)`, () => {
    const t = buildSample(findSample('schodiste-rez-tocite')!, sequentialIds());
    expect(stairPrims(t, 'obrys')).toEqual([]);
    expect(stairPrims(t, 'pohledová hrana').length).toBeGreaterThan(10);
  });
});
