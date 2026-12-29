// Nálezy ze zkušebních staveb 2026-12-29 (docs/revize/2026-12-29-zkusebni-stavby.md): nástroje půdorysu.
import { wallGeometry } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { ends, toolBench } from '../../testing/tool-bench.ts';
import { openStorey } from '../../session/sets.ts';

describe('zkušební stavby 1-1: obdélník stěn drží zvolenou referenční čáru', () => {
  it('„Ref. čára vně“: napsaných 10 000 × 8 000 jsou vnější míry domu', () => {
    const b = toolBench();
    b.s.wallRefLine = 'opp-face';
    b.s.setTool('rect');
    b.click(0, 0);
    b.move(3000, 2000);
    b.type('10000');
    b.key('Tab');
    b.type('8000');
    b.key('Enter');
    const pts = b.walls().flatMap((w) => wallGeometry(b.s.model, w).outline);
    const span = (v: number[]) => Math.round(Math.max(...v) - Math.min(...v));
    expect([span(pts.map((p) => p.x)), span(pts.map((p) => p.y))]).toEqual([10_000, 8000]);
  });
});

describe('zkušební stavby 1-5: Vložit na jiné podlaží', () => {
  it('kousek vedle středu originálu se kurzor chytí a kopie padne přesně nad originál', () => {
    const b = toolBench();
    const id = b.wall({ x: 0, y: 0 }, { x: 4000, y: 0 });
    b.s.selection.only('wallIds', [id]);
    b.key('c', { ctrl: true });
    const r = b.s.run('storey.insert', { storeyId: b.s.storeyId, where: 'above' });
    if (!r.ok) throw new Error(r.error.message);
    openStorey(b.s, r.created[0] as string);
    b.s.setTool('paste');
    b.move(2030, 40);
    expect(b.s.tool.id).toBe('paste');
    b.click(2030, 40);
    const copy = b.walls().find((w) => w.id !== id);
    expect(copy?.storeyId).toBe(r.created[0]);
    expect(ends(copy)).toEqual([0, 0, 4000, 0]);
  });
});
