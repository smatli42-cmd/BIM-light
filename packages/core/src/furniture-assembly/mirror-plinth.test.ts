// Boční sokly sestavy po zrcadlení (docs/revize/2026-12-24-data-ai.md RD-106).
import { describe, expect, it } from 'vitest';
import { boardBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import type { Model } from '../model/types.ts';
import { vec } from '../geometry/index.ts';
import { CROSS_RULES } from '../rules/cross-rules.ts';
import { allItems } from '../rules/items.ts';
import { buildSample } from '../samples/build.ts';
import { SAMPLES } from '../samples/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';

/** Střed každého dílce soklu (podle id skříně a dílce) v půdorysu. */
function plinths(m: Model, flip = false): string[] {
  return Object.values(m.cabinets)
    .flatMap((c) =>
      c.boards
        .filter((b) => b.gen?.startsWith('shared:plinth'))
        .map((b) => {
          const k = boardBox(b);
          const p = toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy / 2);
          return `${c.id} ${b.id} ${Math.round(flip ? 6000 - p.x : p.x) + 0} ${Math.round(p.y) + 0}`;
        }),
    )
    .sort();
}

describe('revize 2026-12-24 RD-106: zrcadlená sestava', () => {
  it('RD-106: každý sokl zůstane týmž dílcem (materiál a úpravy bočního soklu se neztratí)', () => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === 'nozky-2')!,
      sequentialIds(),
    );
    const e = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const sel: Record<string, string[]> = {};
    for (const it of allItems(m)) {
      const key = CROSS_RULES[it.kind]?.selectionKey;
      if (key) (sel[key] ??= []).push(it.id);
    }
    const r = e.execute('selection.transform', {
      ...sel,
      mirror: { a: vec(3000, 0), b: vec(3000, 1000) },
    });
    expect(r.ok).toBe(true);
    expect(plinths(e.model)).toEqual(plinths(m, true));
  });
});
