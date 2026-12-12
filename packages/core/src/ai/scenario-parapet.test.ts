// AI scénář (STAV-plocha-strecha P2, bod 8): „oplechuj atiku a vytáhni hydroizolaci 200 mm“ jen JSON
// voláními nástrojů – atika po obvodu, střecha založená na atice, oplechování, vytažení, kontrola dotazem.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface CopingReport {
  coping: { outside: number; inside: number; slope: number } | null;
  material: string | null;
  outerTop: number | null;
  innerTop: number | null;
  parapet: { slabId: string; aboveSurface: number; upturn: number; membrane: boolean }[];
  issues: { kind: string }[];
}

describe('AI scénář: atika a oplechování ploché střechy (plocha-strecha P2)', () => {
  it('STAV-plocha-strecha P2 8: AI oplechuje atiku a vytáhne hydroizolaci 200 mm – stejně jako info box', () => {
    const c = start();
    const wallTypes = c.ai.call<{ id: string; name: string }[]>('wallType.list');
    const zdivo = must(wallTypes.find((t) => t.name === 'Zdivo 300')).id;
    const [storeyId] = c.ai.call<string[]>('storey.create', {
      name: 'Střecha',
      elevation: 3300,
      height: 1000,
    });
    const roof = must(storeyId);
    const wallIds = c.ai.call<string[]>('wall.rectangle', {
      storeyId: roof,
      typeId: zdivo,
      a: { x: 0, y: 0 },
      b: { x: 12000, y: 8000 },
      height: { baseStoreyId: roof, baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    const types = c.ai.call<{ id: string; name: string }[]>('slabType.list');
    const typeId = must(types.find((t) => t.name === 'ŽB strop 250')).id;
    const [slabId] = c.ai.call<string[]>('slab.create', {
      storeyId: roof,
      typeId,
      walls: { wallIds },
      slabFunction: 'roof',
      topOffset: 260,
    });
    c.ai.call('wall.setCoping', { wallIds, coping: { outside: 60 } });
    c.ai.call('slabType.update', { typeId, upturn: 200 });
    const r = c.ai.call<CopingReport>('wall.coping', { wallId: must(wallIds[0]) });
    expect(r.coping).toEqual({ materialId: expect.any(String), outside: 60, inside: 50, slope: 3 });
    expect(r.material).toBe('Ocel');
    // Vnější hrana plechu je výš než vnitřní (spád do střechy).
    expect(r.outerTop ?? 0).toBeGreaterThan(r.innerTop ?? Infinity);
    expect(r.parapet).toEqual([{ slabId, aboveSurface: 740, upturn: 200, membrane: false, walkable: false }]);
    expect(r.issues).toEqual([]);
    // Nízká atika: kontrola modelu ji nahlásí.
    c.ai.call('wall.setHeight', { wallIds, height: { baseOffset: 0, top: { kind: 'height', value: 400 } } });
    const issues = c.ai.call<{ kind: string }[]>('model.check', { storeyId: roof });
    expect(issues.filter((i) => i.kind === 'parapet')).toHaveLength(4);
  });
});
