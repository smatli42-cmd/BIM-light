// Velký projekt (docs/revize/2026-12-29-rychlost-a-zbytek.md): dům se třemi podlažími navíc smí stát nejvýš tolikrát
// víc výpočtů, kolikrát je větší. Počítají se výpočty, ne čas.
import { beforeAll, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { workCounts, workSince, type WorkKind } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { allWalls } from '../wall/queries.ts';
import { blockHouse } from './block-house.ts';

const editorOf = (m: Model) => new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });

function work(e: Editor, kinds: readonly WorkKind[], run: () => unknown): number[] {
  const before = workCounts();
  run();
  const done = workSince(before);
  return kinds.map((k) => done[k]);
}

function moveInner(e: Editor): void {
  const w = allWalls(e.model).find((x) => e.model.wallTypes[x.typeId]?.name === 'Příčka 125');
  const r = e.execute('wall.move', { wallIds: [w?.id], vector: { x: 20, y: 0 } });
  if (!r.ok) throw new Error(r.error.message);
}

describe('velký projekt: práce roste nejvýš tak rychle jako model', () => {
  let low: Editor;
  let high: Editor;
  beforeAll(() => {
    low = editorOf(blockHouse({ flats: 2, storeys: 2 }));
    high = editorOf(blockHouse({ flats: 2, storeys: 4 }));
  });

  /** Kolikrát víc práce stojí dvojnásobný dům (přes 2 jen o krajní podlaží: dole není strop pod stěnou). */
  function growth(kinds: readonly WorkKind[], run: (e: Editor) => unknown): void {
    const a = work(low, kinds, () => run(low));
    const b = work(high, kinds, () => run(high));
    kinds.forEach((k, i) => {
      expect(a[i], `${k}: měří se něco`).toBeGreaterThan(0);
      expect((b[i] ?? 0) / (a[i] ?? 1), k).toBeLessThanOrEqual(2.5);
    });
  }

  it('základ 4: vymyšlený dům je celistvý a dvojnásobný', () => {
    expect(checkIntegrity(high.model)).toEqual([]);
    expect(allWalls(high.model)).toHaveLength(2 * allWalls(low.model).length);
  });

  it('základ 12: posun stěny – desky pod stěnami se hledají jen ve výšce stěny', () => {
    growth(['slabUnderWall', 'boundingWalls', 'wallHeight'], moveInner);
  });

  it('základ 4: krok tahu stěny hledá místnosti jen na jejím podlaží, ne v celém domě', () => {
    const step = (e: Editor, x: number) => {
      const w = allWalls(e.model).find((q) => e.model.wallTypes[q.typeId]?.name === 'Příčka 125');
      const m = e.preview('wall.move', { wallIds: [w?.id], vector: { x, y: 0 } });
      if (!m) throw new Error('náhled neprošel');
    };
    const pairs = [low, high].map((e) => {
      step(e, 30);
      return work(e, ['roomEdgePair', 'slabUnderWall'], () => step(e, 40));
    });
    expect(pairs[0]?.[0]).toBeGreaterThan(0);
    expect(pairs[1]).toEqual(pairs[0]);
  });

  it('základ 14: stěny kolem místností se hledají jednou za podlaží, ne pro každou místnost', () => {
    moveInner(high);
    const [found = 0] = work(high, ['boundingWalls'], () => {
      for (const s of Object.values(high.model.schedules)) computeSchedule(high.model, s);
    });
    expect(found).toBeLessThanOrEqual(2 * Object.keys(high.model.storeys).length);
  });

  it('základ 11: kresba řezu – obálky zakrývajících prvků jednou na výkres', () => {
    const cut = (e: Editor) => {
      moveInner(e);
      const s = Object.values(e.model.sections).find((x) => x.kind === 'section');
      drawSection(e.model, s?.id ?? '');
    };
    growth(['sectionRingBox', 'sectionCut'], cut);
  });

  it('deska sleduje stěny: kopie podlaží zkouší jen stěny na čáře hrany desky', () => {
    const [pairs = 0] = work(low, ['slabEdgeWall'], () => {
      const storeyId = Object.keys(low.model.storeys)[0];
      if (!low.execute('storey.duplicate', { storeyId }).ok) throw new Error('podlaží se nezkopírovalo');
    });
    const edges = Object.values(low.model.elements).reduce(
      (n, x) => n + (x.category === 'slab' ? x.outline.length : 0),
      0,
    );
    expect(pairs).toBeLessThan(6 * edges);
  });
});
