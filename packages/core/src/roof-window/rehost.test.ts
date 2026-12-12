import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Roof } from '../roof/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';

const N = 'navrh-stresni-okna 5 / Rozhodl Code 1 (rovina po úpravě obrysu)';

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
  const [roofId] = run<string[]>('roof.create', {
    storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 40,
    refOffset: 800,
  });
  const [id] = run<string[]>('roofWindow.place', {
    point: { x: 3000, y: 2000 },
    template: 'stresni-kyvne-78x118',
  });
  const roof = () => ed.model.elements[roofId as string] as Roof;
  const win = () => ed.model.slabOpenings[id as string] as SlabOpening;
  return { run, roofId: roofId as string, roof, win };
}

describe(N, () => {
  it(`${N}: obrys zadaný od jiného bodu – okno zůstane ve stejné rovině a na stejném místě`, () => {
    const { run, roofId, roof, win } = scene();
    const before = win();
    const r = roof();
    const k = 2;
    const rot = <T>(a: readonly T[]) => [...a.slice(k), ...a.slice(0, k)];
    run('roof.setOutline', { roofId, outline: rot(r.outline), edges: rot(r.edges) });
    const after = win();
    expect(after.roofPlace?.edge).toBe(((((before.roofPlace?.edge ?? 0) - k) % 4) + 4) % 4);
    expect(after.roofPlace?.s).toBeCloseTo(before.roofPlace?.s ?? 0, 6);
    after.outline.forEach((p, i) => {
      expect(p.x).toBeCloseTo(before.outline[i]?.x ?? NaN, 3);
      expect(p.y).toBeCloseTo(before.outline[i]?.y ?? NaN, 3);
    });
  });

  it(`${N}: bod vložený do okapu před oknem – okno zůstane na místě v kratší hraně`, () => {
    const { run, roofId, roof, win } = scene();
    const before = win();
    const r = roof();
    const e = before.roofPlace?.edge ?? 0;
    const a = r.outline[e];
    const b = r.outline[(e + 1) % 4];
    if (!a || !b) throw new Error('hrana');
    const mid = { x: a.x + (b.x - a.x) * 0.1, y: a.y + (b.y - a.y) * 0.1 };
    const outline = [...r.outline.slice(0, e + 1), mid, ...r.outline.slice(e + 1)];
    const edges = [...r.edges.slice(0, e + 1), r.edges[e], ...r.edges.slice(e + 1)];
    run('roof.setOutline', { roofId, outline, edges });
    const after = win();
    expect(after.roofPlace?.edge).toBe(e + 1);
    after.outline.forEach((p, i) => {
      expect(p.x).toBeCloseTo(before.outline[i]?.x ?? NaN, 3);
      expect(p.y).toBeCloseTo(before.outline[i]?.y ?? NaN, 3);
    });
  });
});
