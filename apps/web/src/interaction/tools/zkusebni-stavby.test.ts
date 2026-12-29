// Nálezy ze zkušebních staveb 2026-12-29 (docs/revize/2026-12-29-zkusebni-stavby.md): nástroje půdorysu.
import { wallGeometry } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { ends, toolBench } from '../../testing/tool-bench.ts';
import { openStorey } from '../../session/sets.ts';
import { toolLabel } from '../../ui/layout/tool-defs.ts';
import { newStairSteps } from './stair-draw.ts';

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

describe('zkušební stavby 1-7: schodiště výstupní čárou', () => {
  const start = () => {
    const b = toolBench();
    b.s.run('storey.insert', { storeyId: b.s.storeyId, where: 'above' });
    b.s.setTool('stair');
    b.click(0, 0);
    b.click(2100, 0);
    const n = newStairSteps(b.s);
    if (!n) throw new Error('stupně nového schodiště');
    return { b, n, first: Math.round(2100 / n.tread) + 1 };
  };
  const stairs = (b: ReturnType<typeof toolBench>) => Object.values(b.s.model.stairs);

  it('konec ramene o jeden stupeň dřív vezme i poslední stupeň – jeden stupeň nejde nakreslit jako rameno', () => {
    const { b, n, first } = start();
    b.click(2100 - (n.risers - first - 2) * n.tread, 1200);
    expect(stairs(b)).toHaveLength(1);
  });

  it('klik do budoucí podesty za ramenem řekne, proč se nic nestalo', () => {
    const { b } = start();
    const toast = vi.spyOn(b.s, 'toast');
    b.click(2400, 0);
    expect(toast.mock.calls[0]?.[0]).toContain('je podesta hloubky');
    expect(stairs(b)).toHaveLength(0);
  });
});

describe('standard-rucni-kresleni 2.10 / zkušební stavby 6-3: vkládané kusy sedí na kroku myši', () => {
  const roof = () => {
    const b = toolBench();
    const outline = [
      { x: 0, y: 0 },
      { x: 9000, y: 0 },
      { x: 9000, y: 7000 },
      { x: 0, y: 7000 },
    ];
    const typeId = Object.keys(b.s.model.slabTypes)[0];
    const r = b.s.run('slab.create', { storeyId: b.s.storeyId, typeId, outline, slabFunction: 'roof' });
    if (!r.ok) throw new Error(r.error.message);
    b.s.setTool('drain');
    return b;
  };
  const drain = (b: ReturnType<typeof toolBench>) => Object.values(b.s.model.drains)[0]?.point;

  it('vpusť kliknutá v 4498,3 × 3510,67 padne na 4500 × 3510', () => {
    const b = roof();
    b.click(4498.3, 3510.67);
    expect(drain(b)).toEqual({ x: 4500, y: 3510 });
  });
});

describe('koncepce rozhraní / zkušební stavby 6-2: info box má český nadpis i mimo palety', () => {
  it('Vložit, Přiblížit oknem a atyp se nejmenují svým vnitřním klíčem', () => {
    const b = toolBench();
    for (const id of ['paste', 'zoomwin', 'atyp'] as const) {
      const s = { ...b.s, tool: { id } } as unknown as typeof b.s;
      expect(toolLabel(s)).not.toBe(id);
    }
  });
});
