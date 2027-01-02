// 60 kót v jedné dávce přes AI s otevřeným řezem (pád programu 2. 1. 2027, docs/STAV-vykon.md): po kroku se nepočítá
// nic, co se kótou nemění, a dávka je jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/index.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { workCounts, workSince } from '../memo/work-counts.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { AiSession } from './session.ts';

const P = 'STAV-vykon / dávka kót';

describe(`${P}: 60 kót v jedné dávce`, () => {
  it.each(['dum', 'dum-podkrovi'])(
    `${P}: řez, nálezy ani výšky nábytku se po kroku nepočítají znovu (%s)`,
    (key) => {
      const registry = createCoreRegistry();
      const model = buildSample(findSample(key)!, sequentialIds());
      const editor = new Editor(model, { registry, newId: sequentialIds(7) });
      const ai = new AiSession(editor.model, { registry, editor, stepPrefix: 'AI: ' });
      const run = (name: string, args: unknown) => ai.call('command.run', { name, args });
      const sectionId = Object.values(ai.model.sections).find((x) => x.kind === 'section')!.id;
      const targets = run('levelDim.targets', { sectionId }).data as { ref: { kind: string }; z?: number }[];
      const [a, b, ...rest] = targets.map((t) => t.ref).filter((r) => r.kind === 'storey');
      expect(b).toBeDefined();
      const step = (i: number) => {
        const r =
          i % 5 === 4
            ? run('levelDim.create', { sectionId, ref: a, at: -2000 - i * 50 })
            : run('sectionDim.create', { sectionId, a, b, chain: rest.slice(0, 3), offset: -1000 - i * 100 });
        expect(r.ok, JSON.stringify(r.error)).toBe(true);
        drawSection(ai.model, sectionId);
      };
      const history = editor.history.length;
      expect(ai.call('ai.batch', { action: 'begin', label: 'Kóty' }).ok).toBe(true);
      step(0);
      const before = workCounts();
      for (let i = 1; i < 60; i++) step(i);
      const work = workSince(before);
      expect([work.findings, work.furnitureLevel, work.sectionBody]).toEqual([0, 0, 0]);
      expect(ai.call('ai.batch', { action: 'commit' }).ok).toBe(true);
      expect(editor.history.length).toBe(history + 1);
      // Řetězec přes víc hladin si přidá i celkovou kótu, proto „aspoň“.
      const added = (part: 'sectionDims' | 'levelDims') =>
        Object.keys(editor.model[part]).length - Object.keys(model[part]).length;
      expect(added('levelDims')).toBe(12);
      expect(added('sectionDims')).toBeGreaterThanOrEqual(48);
    },
    60_000,
  );
});
