// Řez a pohled schodištěm po oblouku (K4b; katalog-schodiste 26, navrh-schodiste-ai-2 tabulka Řez – „točité
// vždy v pohledu“): rovina přes střed vřetenového i točitého prořízne tělesa po ploškách (průřez po
// materiálech), řez vedle schodiště ukáže jen pohledové hrany.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { effectiveFrame } from '../section/frame.ts';
import { allStairs } from './geometry.ts';
import { stairCut } from './section.ts';

const K = 'katalog-schodiste 26 / navrh-schodiste-ai-2 K4';

function section(key: string, y: number) {
  const m = buildSample(findSample(key)!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
  const r = ed.execute('section.create', { start: { x: -500, y }, end: { x: 7000, y } });
  if (!r.ok) throw new Error(r.error.message);
  const id = r.created[0]!;
  return { ed, id, sec: ed.model.sections[id]! };
}

describe(`${K}: řez schodištěm po oblouku`, () => {
  for (const [key, y] of [
    ['schodiste-vretenove', 1200],
    ['schodiste-tocite', 1700],
  ] as const)
    it(`${K}: ${key} – řez středem: průřezy konečné, ve výšce schodiště; pohledové hrany`, () => {
      const { ed, id, sec } = section(key, y);
      const s = allStairs(ed.model)[0]!;
      const pieces = stairCut(ed.model, s, effectiveFrame(ed.model.sectionPresets, sec), null);
      expect(pieces.length).toBeGreaterThan(0);
      for (const p of pieces)
        for (const sh of p.shapes)
          for (const q of sh.outer) {
            expect(Number.isFinite(q.x + q.y)).toBe(true);
            expect(q.y).toBeGreaterThan(-1);
            expect(q.y).toBeLessThan(4100);
          }
      const prims = drawSection(ed.model, id).primitives.filter((p) => p.source.elementId === s.id);
      expect(prims.some((p) => p.source.role === 'pohledová hrana')).toBe(true);
    });
});
