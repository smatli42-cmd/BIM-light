// Fronta VJ-1: zarážky stěn o trámy se drží podle objektu trámu, ne podle modelu. Po každé změně, Zpět i Znovu
// musí stěny pod střechou končit stejně jako při výpočtu od začátku; posun stěny trámy znovu nepočítá.
import { describe, expect, it } from 'vitest';
import { allBeams } from '../beam/queries.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { clearClipMemo } from '../covering/clip-memo.ts';
import { sequentialIds } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { allWalls } from '../wall/queries.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallFootprint, wallLayerPrisms } from './attach.ts';

const P = 'fronta VJ-1';

function editorOf(key: string) {
  const model = buildSample(findSample(key)!, sequentialIds());
  const editor = new Editor(model, { registry: createCoreRegistry(), newId: sequentialIds(9) });
  const run = (name: string, params: unknown) => {
    const r = editor.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  };
  return { editor, run };
}

/** Hranoly všech stěn připojených ke střeše. */
const tops = (m: Model) =>
  allWalls(m)
    .filter((w) => w.roofAttach)
    .map((w) => {
      const h = wallHeight(m, w);
      return wallLayerPrisms(m, w, [wallFootprint(m, w)], h.bottom, h.flatTop);
    });

/** Výpočet od začátku: jiné objekty prvků (žádná paměť podle objektu ani modelu) a prázdná paměť ořezů. */
function fresh(m: Model) {
  clearClipMemo();
  return tops(JSON.parse(JSON.stringify(m)) as Model);
}

describe(`${P}: zarážky stěn o trámy`, () => {
  it(`${P}: změna trámu, typu, podlaží, zakončení i stěny, Zpět a Znovu sedí s výpočtem od začátku`, () => {
    const { editor, run } = editorOf('krov-generator');
    const plate = () => allBeams(editor.model).filter((b) => b.role === 'wallplate');
    const [a, b] = plate();
    const wall = allWalls(editor.model).find((w) => w.roofAttach)!;
    const type = editor.model.beamTypes[a!.typeId]!;
    const free = (z: number) => ({
      start: { ...a!.start, z: a!.start.z + z },
      end: { ...a!.end, z: a!.end.z + z },
    });
    const steps: [string, unknown][] = [
      ['selection.move', { wallIds: [wall.id], vector: { x: 40, y: 30 } }],
      ['beamType.update', { typeId: type.id, height: type.height + 40, width: type.width + 20 }],
      ['beam.update', { beamIds: [a!.id], ...free(-90) }],
      ['beam.update', { beamIds: [a!.id], endCut: { kind: 'element', elementId: b!.id } }],
      ['beam.move', { beamIds: [b!.id], vector: { x: 70, y: -60 } }],
      ['storey.update', { storeyId: a!.storeyId, elevation: 250 }],
      ['selection.delete', { beamIds: [b!.id] }],
    ];
    const seen = [tops(editor.model)];
    for (const [name, params] of steps) {
      run(name, params);
      const now = tops(editor.model);
      expect(now, name).toEqual(fresh(editor.model));
      seen.push(now);
    }
    // Kroky, které koruny opravdu mění (jinak by test nic nehlídal).
    expect(
      seen.filter((x, i) => i && JSON.stringify(x) !== JSON.stringify(seen[i - 1])).length,
    ).toBeGreaterThan(3);
    for (let i = steps.length - 1; i >= 0; i--) {
      editor.undo();
      expect(tops(editor.model), `Zpět ${steps[i]![0]}`).toEqual(seen[i]);
    }
    for (let i = 1; i <= steps.length; i++) {
      editor.redo();
      expect(tops(editor.model), `Znovu ${steps[i - 1]![0]}`).toEqual(seen[i]);
    }
  });

  it(`${P}: posun stěny počítá jen trámy, které se změnily, ne každý pro každou stěnu`, () => {
    const { editor, run } = editorOf('krov-generator');
    tops(editor.model);
    const wall = allWalls(editor.model).find((w) => !w.roofAttach) ?? allWalls(editor.model)[0]!;
    const known = new Set(allBeams(editor.model));
    const before = workCounts();
    run('selection.move', { wallIds: [wall.id], vector: { x: 10, y: 0 } });
    tops(editor.model);
    const cut = (c?: { kind: string }) => !!c && c.kind !== 'square';
    const list = allBeams(editor.model);
    const again = list.filter((b) => !known.has(b) || cut(b.startCut) || cut(b.endCut));
    // Příkaz projde několik mezistavů modelu; trám s rovnými konci v žádném z nich počítat nemusí.
    expect(again.length).toBeLessThan(list.length);
    expect(workSince(before).beamStop).toBeLessThanOrEqual(6 * Math.max(1, again.length));
  });
});
