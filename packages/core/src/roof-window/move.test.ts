import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { SlabOpening } from '../slab-opening/types.ts';

const N = 'navrh-stresni-okna 3.7 (přesun a kopie běžnými příkazy otvoru)';

function scene() {
  const newId = sequentialIds();
  const ed = new Editor(createEmptyProject(newId, 'Test'), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(ed.model.storeys)[0] as string;
  const run = <T>(name: string, p: unknown): T => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created as T;
  };
  const typeId = Object.values(ed.model.roofTypes).find((t) => t.name.startsWith('Šikmá'))?.id;
  run('roof.create', {
    storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const [id] = run<string[]>('roofWindow.place', {
    point: { x: 3000, y: 2000 },
    template: 'stresni-kyvne-78x118',
    sill: 1100,
  });
  const win = (k: string) => ed.model.slabOpenings[k] as SlabOpening;
  return { ed, run, id: id as string, win };
}

const cx = (o: SlabOpening) => o.outline.reduce((s, p) => s + p.x, 0) / o.outline.length;
const cy = (o: SlabOpening) => o.outline.reduce((s, p) => s + p.y, 0) / o.outline.length;

describe(N, () => {
  it(`${N}: posun po okapu o 500 – okno se posune v rovině, obrys s ním`, () => {
    const { run, id, win } = scene();
    const before = win(id);
    run('slabOpening.move', { openingIds: [id], vector: { x: 500, y: 0 } });
    const after = win(id);
    expect(Math.abs((after.roofPlace?.s ?? 0) - (before.roofPlace?.s ?? 0))).toBeCloseTo(500, 3);
    expect(cx(after) - cx(before)).toBeCloseTo(500, 3);
    expect(after.roofPlace?.sill).toBeCloseTo(1100, 3);
  });

  it(`${N}: posun do svahu o 300 v půdorysu – spodní hrana výš o 300 (sklon 45°)`, () => {
    const { run, id, win } = scene();
    const before = win(id);
    run('slabOpening.move', { openingIds: [id], vector: { x: 0, y: 300 } });
    const after = win(id);
    expect(after.roofPlace?.sill).toBeCloseTo(1400, 3);
    expect(cy(after) - cy(before)).toBeCloseTo(300, 3);
  });

  it(`${N}: kopie – původní zůstane, kopie leží o vektor dál`, () => {
    const { run, id, win } = scene();
    const [copy] = run<string[]>('slabOpening.move', {
      openingIds: [id],
      vector: { x: 2000, y: 0 },
      copy: true,
    });
    expect(cx(win(copy as string)) - cx(win(id))).toBeCloseTo(2000, 3);
    expect(win(copy as string).roofPlace?.sill).toBeCloseTo(1100, 3);
  });

  it(`${N}: změna typu, úprava okna a sklonu střechy nejsou přesun – SH a střed po okapu drží`, () => {
    const { ed, run, id, win } = scene();
    const s0 = win(id).roofPlace?.s ?? 0;
    run('roofWindow.update', { id, template: 'stresni-kyvne-114x118' });
    expect(win(id).roofPlace).toMatchObject({ sill: 1100 });
    expect(win(id).roofPlace?.s).toBeCloseTo(s0, 3);
    run('roofWindow.update', { id, sill: 1200 });
    expect(win(id).roofPlace?.sill).toBeCloseTo(1200, 3);
    const roofId = win(id).hostIds[0];
    run('roof.setEdge', { roofId, indices: [win(id).roofPlace?.edge ?? 0], slope: 40 });
    expect(win(id).roofPlace?.sill).toBeCloseTo(1200, 3);
    expect(win(id).roofPlace?.s).toBeCloseTo(s0, 3);
    expect(ed.model.slabOpenings[id]).toBeDefined();
  });

  it(`navrh-stresni-okna 3.6 (chyba od uživatele 2026-12-11): nástroj (atPoint) = střed okna v bodě kliku, SH se dopočte`, () => {
    const { run, win } = scene();
    const [id] = run<string[]>('roofWindow.place', {
      point: { x: 7000, y: 2600 },
      template: 'stresni-kyvne-78x118',
      atPoint: true,
    });
    const o = win(id as string);
    expect(cx(o)).toBeCloseTo(7000, 0);
    // Obrys = průmět stavebního otvoru v rovině rámu, bod kliku leží na rovině střechy – rozdíl do 100.
    expect(Math.abs(cy(o) - 2600)).toBeLessThan(100);
    expect(o.roofPlace?.sill).not.toBe(1000);
    // Zadaná výška má přednost: okno se posune po spádnici, střed po okapu zůstane.
    const [h] = run<string[]>('roofWindow.place', {
      point: { x: 7000, y: 2600 },
      template: 'stresni-kyvne-78x118',
      sill: 1000,
      atPoint: true,
    });
    expect(win(h as string).roofPlace?.sill).toBe(1000);
  });
});
