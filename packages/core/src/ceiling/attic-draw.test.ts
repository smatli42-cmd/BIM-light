// Podkroví (P10) ve výkresech, výpisu, kontrole, dotazu, 3D a u zařízení.
import { describe, expect, it } from 'vitest';
import { surfaceOver } from '../ceiling-fixture/place.ts';
import { vec } from '../geometry/index.ts';
import { CEILING_QUERIES } from '../queries/ceilings.ts';
import { drawSection } from '../section/draw.ts';
import { ceilingSolids3d, shownCeilingBodies } from '../solids-3d/ceiling-solids.ts';
import { drawView } from '../view/draw-view.ts';
import { ceilingEdges } from './edges.ts';
import { ceilingIssues } from './check.ts';
import { ceilingEdgesAt } from './pick.ts';
import { ceilingQuantities } from './quantities.ts';
import { atticRoom } from './testing-attic.ts';

const X1 = 1600 / Math.tan((40 * Math.PI) / 180);

function made(path = 'collar') {
  const t = atticRoom();
  const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500, attic: path });
  return { ...t, id };
}

describe('navrh-podhledy P10 / výkresy a výpis podkroví', () => {
  it('navrh-podhledy P10 / 7: řez má šikminy, hranici 1300, úhel a čtyři kroužky ve zlomech', () => {
    const t = made();
    const [sid = ''] = t.f.run('section.create', {
      start: vec(-1000, 3000),
      end: vec(6200, 3000),
      scale: 20,
    });
    t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
    const own = drawSection(t.f.model, sid).primitives.filter((p) => p.source.elementId === t.id);
    const of = (role: string) => own.filter((p) => p.source.role === role);
    expect(of('zlom podhledu')).toHaveLength(4);
    expect(of('sklon podhledu').map((p) => p.kind === 'text' && p.text)).toEqual(['40°']);
    const [line] = of('hranice započítané plochy');
    expect(line?.kind === 'line' && line.points.map((p) => p.y)).toEqual([1300, 1300]);
    expect(own.some((p) => p.kind === 'text' && p.text === '+2,500')).toBe(true);
    // Míry z makety: 0, x1, L − x1, L a kolínko; bez ručního kótování.
    const dims = of('míry podkroví').flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(dims).toEqual(['1 906,8', '1 386,4', '1 906,8', '900']);
    expect(of('závěs podhledu').length).toBeGreaterThan(0);
  });

  it('navrh-podhledy P10 / 7: mezi šikminou a vodorovnou částí není čelo a pohled na strop kreslí zlom', () => {
    const t = made();
    expect(ceilingEdges(t.f.model, t.solved(t.id))).toHaveLength(0);
    const plan = Object.values(t.f.model.views).find((v) => v.kind === 'ceiling');
    const own = drawView(t.f.model, plan?.id ?? '').primitives.filter((p) => p.source.elementId === t.id);
    const folds = own.filter((p) => p.source.role === 'zlom podhledu');
    expect(folds).toHaveLength(2);
    expect(own.filter((p) => p.kind === 'text').map((p) => p.kind === 'text' && p.text)).toEqual(
      expect.arrayContaining(['+2,500', '40°']),
    );
    // Za čáru zlomu jde podhled vybrat i v půdorysu.
    const view = t.f.model.views[t.f.viewId]!;
    expect(ceilingEdgesAt(t.f.model, view, vec(X1, 3000), 20)).toEqual([t.id]);
  });

  it('navrh-podhledy P10 / 2: výpis má šikminu, kolínko a zlomy podle provedení v metrech', () => {
    const t = made();
    t.f.run('ceiling.setAttic', { ceilingId: t.id, kneeJoint: 'shadow' });
    const rows = ceilingQuantities(t.f.model, [t.solved(t.id)]);
    const row = (text: string) => rows.find((r) => r.text.includes(text));
    expect((row('šikmina 40°')?.area ?? 0) / 1e6).toBeCloseTo(29.87, 1);
    expect((row(', kolínko')?.area ?? 0) / 1e6).toBeCloseTo(10.8, 1);
    expect(row('Zlom šikmina a strop, pružný roh')?.length).toBeCloseTo(12000, -1);
    expect(row('Zlom šikmina a kolínko, stínová spára')?.length).toBeCloseTo(12000, -1);
    expect((row('Podhled celkem')?.area ?? 0) / 1e6).toBeCloseTo(48.99, 1);
  });

  it('navrh-podhledy P10: střešní okno do 2 m² výpis pro rozpočet neodečte', () => {
    const t = made();
    const before = t.sizes(t.id).slope;
    const [hole] = t.f.run('roofWindow.place', {
      point: vec(1000, 3000),
      atPoint: true,
      template: 'stresni-kyvne-78x118',
    });
    expect(hole).toBeTruthy();
    expect(t.sizes(t.id).slope).toBeLessThan(before - 1e5);
    const rows = ceilingQuantities(t.f.model, [t.solved(t.id)]);
    expect(rows.find((r) => r.text.includes('šikmina'))?.area).toBeCloseTo(before, -4);
  });

  it('navrh-podhledy P10: kontrola nehlásí střechu níž, místo ní hlídá 2300 nad polovinou plochy', () => {
    const t = made();
    expect(ceilingIssues(t.f.model, t.solved(t.id)).map((i) => i.kind)).toEqual(['low']);
    const high = atticRoom(45, 1300);
    const [id = ''] = high.f.run('ceiling.create', {
      roomId: high.roomId,
      clearHeight: 2600,
      attic: 'collar',
    });
    expect(ceilingIssues(high.f.model, high.solved(id))).toEqual([]);
  });

  it('navrh-podhledy P10: bodovka na šikmině visí ve výšce šikminy', () => {
    const t = made();
    const of = { storeyId: t.f.storeyId, status: 'new' as const, variant: { kind: 'main' as const } };
    const at = surfaceOver(t.f.model, of, vec(1000, 3000));
    expect(at.on).toBe('board');
    expect(at.level).toBeCloseTo(900 + 1000 * Math.tan((40 * Math.PI) / 180), 0);
  });

  it('navrh-podhledy P10: 3D má desky šikmin jako síť a dotaz vrací míry ze střechy', () => {
    const t = made('front');
    const [body] = shownCeilingBodies(t.f.model, t.f.model.views[t.f.viewId]!);
    const solids = body ? ceilingSolids3d(t.f.model, body) : [];
    expect(solids.filter((s) => s.mesh?.length)).toHaveLength(2);
    const get = CEILING_QUERIES.find((q) => q.name === 'ceiling.get')!;
    const r = get.run(t.f.model, { ceilingId: t.id } as never);
    expect(r).toMatchObject({
      attic: { path: 'front', depth: 600, angles: [40], kneeHeights: [1403.5, 1403.5], frontArea: 16.84 },
    });
  });
});
