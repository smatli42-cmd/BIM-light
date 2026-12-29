// Zkušební stavby 2026-12-29, nález 3-1: hláška poradila „nejvýš 3002 mm“ a vikýř široký 3002 mm program odmítl.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';

function hipRoof(edge: number, along: number) {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(e.model.storeys)[0];
  const typeId = Object.values(e.model.roofTypes)[0]?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 12000, y: 9000 } };
  const r = e.execute('roof.create', { storeyId, typeId, rect, shape: 'hip', slope: 40, refOffset: 1000 });
  const roofId = r.ok ? r.created[0] : '';
  return (width: number, over: Record<string, unknown> = {}) => {
    const d = e.execute('dormer.create', { roofId, edge, along, eaveDistance: 600, width, ...over });
    return d.ok ? null : d.error.message;
  };
}

const advised = (msg: string | null) => Number(/nejvýš (\d+) mm/.exec(msg ?? '')?.[1]);

describe('zkušební stavby 3-1: největší šířka vikýře v hlášce', () => {
  it.each([
    ['na hřeben', 0, 6000, { frontHeight: 1800 }],
    ['na hřeben, protější strana', 2, 6000, { frontHeight: 1800 }],
    ['se sklonem 15°', 0, 6000, { roofTo: 'slope', slope: 15, frontHeight: 1500 }],
    ['mimo střed', 0, 5000, { roofTo: 'slope', slope: 15, frontHeight: 1500 }],
  ])('%s: poradená šířka projde, o 5 mm větší ne', (_n, edge, along, over) => {
    const max = advised(hipRoof(edge, along)(9000, over));
    expect(max).toBeGreaterThan(1000);
    expect(hipRoof(edge, along)(max + 5, over)).toMatch(/nejvýš/);
    expect(hipRoof(edge, along)(max, over)).toBeNull();
  });
});
