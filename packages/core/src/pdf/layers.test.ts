// Vrstva PDF pro čáru, výplň a text podle prvku a role (zadání exportu PDF 2026-12-22, bod 5).
import { beforeAll, describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { PdfLayers } from './layers.ts';

const prim = (kind: string, role: string, elementId?: string): Primitive =>
  ({ kind, source: { role, ...(elementId && { elementId }) } }) as unknown as Primitive;

describe('export PDF: vrstvy', () => {
  let m: Model;
  let layers: PdfLayers;
  const first = (part: Readonly<Record<string, { id: string }>>) => Object.values(part)[0]?.id ?? '';
  beforeAll(() => {
    m = buildSample(findSample('dum-podkrovi')!, sequentialIds());
    layers = new PdfLayers(m);
  });

  it('export PDF 5: čára stěny patří ke stěnám, její výplň i ke šrafám a popiska i k popiskám', () => {
    const wall = first(m.elements);
    expect(layers.of(prim('line', 'obrys', wall), 'view')).toEqual(['Stěny a sloupy']);
    expect(layers.of(prim('hatch', 'vrstva', wall), 'view')).toEqual(['Šrafy a výplně', 'Stěny a sloupy']);
    expect(layers.of(prim('text', 'popiska', wall), 'view')).toEqual(['Popisky', 'Stěny a sloupy']);
  });

  it('export PDF 5: barva stěny z místnosti (povrch) patří ke stěnám, název místnosti jen k místnostem', () => {
    const room = first(m.rooms);
    expect(layers.of(prim('fill', 'povrch', room), 'view3d')).toEqual(['Šrafy a výplně', 'Stěny a sloupy']);
    expect(layers.of(prim('text', 'název', room), 'view')).toEqual(['Místnosti']);
  });

  it('export PDF 5: razítko, výkaz a výšková kóta mají svou vrstvu', () => {
    expect(layers.of(prim('line', 'razítko'), 'paper')).toEqual(['Rámeček a razítko']);
    expect(layers.of(prim('text', 'buňka'), 'schedule')).toEqual(['Výkazy']);
    expect(layers.of(prim('text', 'výšková kóta'), 'section')).toEqual(['Výškové kóty']);
  });

  it('export PDF 5: seznam vrstev se neopakuje', () => {
    expect(new Set(layers.order()).size).toBe(layers.order().length);
  });
});
