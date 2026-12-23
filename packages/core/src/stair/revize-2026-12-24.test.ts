// Revize 2026-12-24, schodiště: chyby nalezené čtením kódu (docs/revize/2026-12-24-schodiste-zaklady-situace.md).
import { describe, expect, it } from 'vitest';
import { stairAllSolids } from './solids-all.ts';
import { drawStairs } from './draw-view.ts';
import { stairMarkHandles } from './plan-mark-handles.ts';
import { cantileverWall } from './wall.ts';
import { styleOfView } from '../view/effective.ts';
import { polyLength } from './polyline.ts';
import { house, vec } from './test-house.ts';

interface Part {
  kind: string;
  volume: number;
}
type House = ReturnType<typeof house>;
const partsOf = (e: House, stairId: string) => e.call<{ parts: Part[] }>('stair.parts', { stairId }).parts;
const volumeOf = (e: House, id: string, kind: string) =>
  partsOf(e, id)
    .filter((p) => p.kind === kind)
    .reduce((a, p) => a + p.volume, 0);

describe('revize 2026-12-24 (RS-11): schodnice na U se zabíhavými stupni', () => {
  it.each(['left', 'right'])('desky schodnice jdou jednou po čáře okraje (otočení %s)', (turn) => {
    const e = house();
    const id = e.preset('U-winders', { turn });
    e.call('stair.setAssembly', { stairId: id, from: 'bocnice' });
    const run = e.geo(id).layout.runs[0]!;
    const s = e.model().stairs[id]!;
    const longest = (n: number) =>
      stairAllSolids(e.model(), s)
        .filter((x) => x.key.startsWith(`run:1:stringer:${n}:`))
        .map((x) => {
          const f = x.faces[0]!;
          return Math.max(
            ...f.map((p, i) => Math.hypot(p.x - f[(i + 1) % f.length]!.x, p.y - f[(i + 1) % f.length]!.y)),
          );
        });
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    // Součet délek desek = délka čáry okraje (rezerva na odsazení čáry a krátké desky v rozích).
    expect(sum(longest(1))).toBeLessThan(polyLength(run.left) + 400);
    expect(sum(longest(2))).toBeLessThan(polyLength(run.right) + 400);
  });

  it('středové pásy mají při otočení vlevo a vpravo stejný objem', () => {
    const vol = (turn: string) => {
      const e = house();
      const id = e.preset('U-winders', { turn });
      e.call('stair.setAssembly', { stairId: id, from: 'stredove-pasy' });
      return volumeOf(e, id, 'stringer');
    };
    expect(vol('left')).toBeCloseTo(vol('right'), 3);
  });
});

describe('revize 2026-12-24 (RS-14): otvor ve stropě od schodiště a změna desky', () => {
  it('posun desek nechá otvor nad schodištěm a nezamkne ho', () => {
    const e = house();
    e.slab(vec(-1000, -3000), vec(8000, 3000));
    e.preset('straight');
    const before = Object.values(e.model().slabOpenings)[0]!;
    const ys = (o: typeof before) => o.outline.map((p) => Math.round(p.y)).sort((a, b) => a - b);
    e.call('selection.move', { slabIds: Object.keys(e.model().elements), vector: { x: 0, y: 500 } });
    const after = Object.values(e.model().slabOpenings)[0]!;
    expect(after.generator?.locked).toBe(false);
    expect(ys(after)).toEqual(ys(before));
  });

  it('smazání jedné ze dvou desek otvor nezamkne a nová deska dostane otvor', () => {
    const e = house();
    e.slab(vec(-1000, -3000), vec(3500, 3000));
    const second = e.slab(vec(3500, -3000), vec(8000, 3000));
    e.preset('straight');
    e.call('selection.delete', { slabIds: [second] });
    expect(Object.values(e.model().slabOpenings).every((o) => !o.generator?.locked)).toBe(true);
    const again = e.slab(vec(3500, -3000), vec(8000, 3000));
    expect(Object.values(e.model().slabOpenings).some((o) => o.hostIds.includes(again))).toBe(true);
  });
});

describe('revize 2026-12-24 (RS-22): konzolové schodiště', () => {
  it('mezera ke stěně se měří od jejího líce i u stěny s referenční čárou v líci', () => {
    const e = house();
    const id = e.preset('straight');
    const typeId = Object.values(e.model().wallTypes)[0]!.id;
    const path = { kind: 'line', start: vec(-500, 500), end: vec(6000, 500) };
    e.call('wall.create', { storeyId: e.storeyId, typeId, referenceLine: 'face', path });
    // Okraj ramene y = 500 leží přesně v líci stěny (těleso stěny y 500 a výš).
    const w = cantileverWall(e.model(), e.model().stairs[id]!, e.geo(id));
    expect(Math.round(Math.abs(w?.gap ?? NaN))).toBe(0);
  });
});

describe('revize 2026-12-24 (RS-21): značka v podlaží nad', () => {
  it('úchyt zlomu leží na nakreslené čáře zlomu i při jiné rovině řezu pohledů', () => {
    const e = house();
    const id = e.preset('straight');
    const view = (st: string) =>
      Object.values(e.model().views).find((v) => v.storeyId === st && v.kind !== 'site')!;
    const styleId = styleOfView(e.model().display, view(e.up)).id;
    e.call('display.setItems', { styleId, items: { 'stair.upper': { options: { extent: 'fromBreak' } } } });
    e.call('view.setCutPlane', { viewId: view(e.storeyId).id, height: 1800 });
    const line = drawStairs(e.model(), view(e.up)).find(
      (p) => p.kind === 'line' && (p as { source?: { role?: string } }).source?.role === 'čára řezu',
    ) as unknown as { points: { x: number }[] };
    const h = stairMarkHandles(e.model(), e.model().stairs[id]!, view(e.up));
    const mid = (a: number, b: number) => (a + b) / 2;
    expect(mid(h!.brk!.a.x, h!.brk!.b.x)).toBeCloseTo(mid(line.points[0]!.x, line.points.at(-1)!.x), 0);
  });
});

describe('revize 2026-12-24 (RS-26, RS-27): příkazy a výkaz', () => {
  it('stair.setStep s čárou podstupnice odmítne stupeň, který schodiště nemá', () => {
    const e = house();
    const id = e.preset('straight', { footprintFrom: 'zones' });
    const r = e.raw('stair.setStep', { stairId: id, step: 99, riserLine: [vec(1000, -500), vec(1000, 500)] });
    const saved = Object.keys(e.model().stairs[id]!.steps);
    expect({ ok: r.ok, saved }).toEqual({ ok: false, saved: [] });
  });

  it('výpis dílů ukáže u dílu bez vlastního materiálu materiál typu', () => {
    const e = house();
    const id = e.preset('straight');
    const typeId = e.model().stairs[id]!.typeId;
    e.call('stairType.setAssembly', { typeId, from: 'zb-deska' });
    e.call('stairType.setPart', { typeId, part: 'riser-9', kind: 'riser' });
    const [scheduleId] = e.call<string[]>('schedule.create', { source: 'stair-parts', name: 'Díly' });
    const t = e.call<{ rows: { kind: string; cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId,
    });
    expect(t.rows.filter((r) => r.kind === 'item').map((r) => r.cells['material'])).toEqual([
      'Železobeton',
      'Železobeton',
    ]);
  });
});
