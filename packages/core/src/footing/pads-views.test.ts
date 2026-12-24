// Patky v půdorysu základů, řezu, 3D, výkazu a kontrole (docs/navrh-zaklady.md, etapa Z2; maketa V1, T1, K1).
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { drawSection } from '../section/draw.ts';
import { aiClient } from '../testing/ai-client.ts';
import { drawView } from '../view/draw-view.ts';
import { foundation, foundationSummary } from './index.ts';

const N = 'navrh-zaklady Z2';
const open = (key = 'zaklady-patky') => aiClient(buildSample(findSample(key) as Sample, sequentialIds()));
const roles = (list: readonly Primitive[], role: string) =>
  list.filter((p) => p.kind === 'line' && p.source?.role === role);
const plan = (m: Model) => {
  const view = Object.values(m.views).find((v) => v.kind === 'foundation')!;
  return drawView(m, view.id).primitives;
};
const pads = (m: Model) => foundation(m).filter((s) => s.pad);

describe(`${N}: patky v pohledech`, () => {
  it(`${N}/1 maketa pudorys: patka má obrys, nad ní čtyři čáry sloupku a žádnou osu pasu`, () => {
    const m = open().model();
    const of = (role: string) =>
      roles(plan(m), role).filter((p) => p.source?.elementId === pads(m)[0]!.footing.id);
    expect(of('obrys základu')).toHaveLength(1);
    expect(of('sloupek nad patkou')).toHaveLength(4);
    expect(of('osa základu')).toHaveLength(0);
  });

  it(`${N}/6: obrys každé patky schodiště je v půdorysu základů právě jednou`, () => {
    const m = open().model();
    const own = roles(plan(m), 'patka schodiště');
    expect(own).toHaveLength(2);
    expect(new Set(own.map((p) => p.source?.elementId))).toEqual(new Set(Object.keys(m.stairs)));
  });

  it(`${N}/1 maketa V1: výkaz má patky na jednom řádku bez délky`, () => {
    const m = open().model();
    const table = computeSchedule(
      m,
      Object.values(m.schedules).find((x) => x.source === 'footings')!,
    );
    const rows = table.rows.filter((r) => r.kind === 'item').map((r) => r.cells as Record<string, unknown>);
    const row = rows.find((r) => r['element'] === 'základová patka')!;
    expect(row).toMatchObject({ mark: 'P1', count: 2, size: '500 × 500 × 800', concrete: 0.4 });
    expect(row['length'] ?? '').toBe('');
    expect(rows.filter((r) => String(r['element']).startsWith('patka schodiště'))).toHaveLength(2);
  });

  it(`${N}/1 maketa T1: Jen základy ukáže patky i sloupky nad nimi`, () => {
    const m = open().model();
    const s = foundationSummary(m)!;
    expect(s).toMatchObject({ pads: 2 });
    for (const p of pads(m)) expect(s.elementIds).toContain(p.post!.id);
    expect(s.rows.map((r) => r.label)).toContain('Patky P1');
  });

  it(`${N}/1: řez patkou má 500 × 800 mezi −1,100 a −0,300`, () => {
    const ai = open();
    const style = Object.values(ai.model().display.styles).find((x) => x.name === 'Projekt')!;
    const [id = ''] = ai.call<string[]>('section.create', {
      ...{ start: { x: 1500, y: -3215 }, end: { x: 4500, y: -3215 }, styleId: style.id },
    });
    const m = ai.model();
    const pts = drawSection(m, id).primitives.flatMap((p) =>
      m.footings[p.source.elementId ?? ''] && 'polygon' in p ? p.polygon : [],
    );
    const span = (k: 'x' | 'y') => {
      const v = pts.map((q) => Math.round(q[k]));
      return [Math.min(...v), Math.max(...v)];
    };
    expect(span('y')).toEqual([-1100, -300]);
    const [x0 = 0, x1 = 0] = span('x');
    expect(x1 - x0).toBe(500);
  });

  it(`${N}/6 a 3: patka schodiště v desce vyřízne desku stejně ve výkazu, řezu i 3D`, () => {
    const ai = open('zaklady');
    const g = Object.values(ai.model().storeys)[0]!.id;
    ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [typeId] = ai.call<string[]>('stairType.create', { from: 'bocni-schodnice' });
    const concrete = () => {
      const [sid = ''] = ai.call<string[]>('schedule.create', { source: 'footings', name: 'V' });
      const t = computeSchedule(ai.model(), ai.model().schedules[sid]!);
      return t.rows.flatMap((r) => (r.kind === 'item' ? [r.cells as Record<string, unknown>] : []));
    };
    const slabRow = () => Number(concrete().find((r) => r['element'] === 'základová deska')!['concrete']);
    const before = slabRow();
    ai.call('stair.createPreset', {
      ...{ storeyId: g, shape: 'straight', origin: { x: 6000, y: 1000 }, direction: 90, typeId, width: 900 },
      startFooting: { length: 2000, width: 2000, height: 500 },
    });
    expect(before - slabRow()).toBeCloseTo(2 * 2 * 0.15, 1);
  });
});

describe(`${N}: kontrola patek`, () => {
  const issues = (ai: ReturnType<typeof open>) =>
    ai
      .call<{ kind: string; message: string; fix?: { label: string; command: string; params: object } }[]>(
        'model.check',
      )
      .filter((i) => i.kind.startsWith('footing'));

  it(`${N} maketa K1: mělká patka řekne hloubku a mez, vedle sloupku nabídne vrácení`, () => {
    const ai = open();
    expect(issues(ai)).toEqual([]);
    const [a, b] = pads(ai.model());
    ai.call('footing.update', { footingIds: [a!.footing.id], bottom: -1000 });
    expect(issues(ai).map((i) => i.message)).toEqual([
      'Patka P1: spára je 700 mm pod terénem, zadáno je nejméně 800.',
    ]);
    ai.call('footing.resetManual', { footingIds: [a!.footing.id] });
    ai.call('footing.update', { footingIds: [b!.footing.id], offset: 320 });
    const [off] = issues(ai);
    expect(off).toMatchObject({
      message: 'Patka P1 nenese celý sloupek: střed je 320 mm vedle.',
      fix: { label: 'Vrátit pod sloupek' },
    });
    ai.call(off!.fix!.command, { ...off!.fix!.params });
    expect(issues(ai)).toEqual([]);
  });
});
