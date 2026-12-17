// Fronta nálezů A3c-3: pokosové vlysy rámových dvířek se pod šikminou ořezávají stejně jako tupé vlysy
// a obyčejná dvířka (ořez rovinou střechy – navrh-nabytek N1b, vzor 3b).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'fronta A3c-3';

function a12(template: string | null) {
  const newId = sequentialIds();
  const m = buildSample(findSample('nabytek')!, newId);
  const ed = new Editor(m, { registry: createCoreRegistry(), newId });
  const run = (n: string, p: unknown) => {
    const r = ed.execute(n, p);
    if (!r.ok) throw new Error(`${n}: ${r.error.message}`);
    return r.created;
  };
  const c = () => Object.values(ed.model.cabinets).find((x) => x.mark === 'A12') as Cabinet;
  if (template) {
    const [styleId] = run('frontStyle.create', { template });
    run('cabinet.setFrontStyle', { cabinetId: c().id, path: [], styleId });
  }
  const doors = new Set(
    c()
      .boards.filter((b) => b.role === 'door')
      .map((b) => b.id),
  );
  const solids = cabinetSolids(ed.model, c()).filter((s) => doors.has(s.boardId as string));
  return { solids, top: Math.max(...solids.flatMap((s) => s.faces.flat().map((p) => p.z))) };
}

describe(P, () => {
  it(`${P}: pokosová dvířka A12 pod šikminou jsou oříznutá jako dvířka bez stylu`, () => {
    const plain = a12(null);
    const miter = a12('ramove-dub');
    expect(plain.solids.some((s) => s.clipped)).toBe(true);
    expect(miter.solids.some((s) => s.clipped)).toBe(true);
    expect(miter.top).toBeLessThanOrEqual(plain.top + 1);
  });
});
