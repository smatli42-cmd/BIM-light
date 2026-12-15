// Značka otevírání zásuvky v půdorysu (připomínka uživatele k A2 2026-12-15, obrázek): čárkovaný obdélník
// vysunutí před čelem v šířce čela (hloubka ~¼ korpusu, volba stylu) a šipka ze středu čela ven.
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele k A2 (2026-12-15, značka zásuvky)';

/** Skříň 600 × 800 × 500 bez soklu, v přihrádce tři zásuvky; půdorys v bodě 0,0, čelo směrem −y. */
function scene() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 600, height: 800, depth: 500, plinth: 0, shelves: 0, doors: 1 },
  });
  const cid = id as string;
  f.run('cabinet.setSpace', { cabinetId: cid, path: [], front: 'drawers', drawers: 3 });
  const lines = (role: string) =>
    drawView(f.model, f.viewId).primitives.filter(
      (p) => p.kind === 'line' && p.source.elementId === cid && p.source.role.startsWith(role),
    ) as unknown as { points: Vec2[]; closed: boolean; stroke: { lineType: string } }[];
  return { f, id: cid, c: () => f.model.cabinets[cid] as Cabinet, lines };
}

const ys = (ps: readonly Vec2[]) => ps.map((p) => p.y);

describe(`${P}`, () => {
  it(`${P}: zásuvky mají čárkovaný obdélník před čelem v šířce čela a šipku, oblouk dvířek ne`, () => {
    const { c, lines } = scene();
    const front = c().boards.find((b) => b.role === 'drawerFront')!;
    expect(lines('otevírání')).toHaveLength(0);
    const rects = lines('vysunutí');
    expect(rects).toHaveLength(1);
    const r = rects[0]!;
    expect(r.closed).toBe(true);
    expect(r.stroke.lineType).toBe('dashed-fine');
    const xs = r.points.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(front.length, 6);
    // Hloubka ¼ hloubky korpusu (500 → 125), celý před čelem.
    expect(Math.max(...ys(r.points)) - Math.min(...ys(r.points))).toBeCloseTo(125, 6);
    const arrow = lines('šipka');
    expect(arrow.length).toBeGreaterThan(0);
    const all = arrow.flatMap((a) => a.points);
    const cx = front.x + front.length / 2;
    expect(all.some((p) => Math.abs(p.x - cx) < 1e-6)).toBe(true);
    // Šipka končí kousek za obdélníkem (dál od čela než obdélník).
    const far = (ps: readonly Vec2[]) => Math.min(...ys(ps));
    expect(far(all)).toBeLessThan(far(r.points));
  });

  it(`${P}: hloubka obdélníku je volba stylu (cabinet.drawerOpening › share), skrytá se nekreslí`, () => {
    const { f, lines } = scene();
    f.run('display.setItems', {
      viewId: f.viewId,
      items: { 'cabinet.drawerOpening': { options: { share: 50 } } },
    });
    const r = lines('vysunutí')[0]!;
    expect(Math.max(...ys(r.points)) - Math.min(...ys(r.points))).toBeCloseTo(250, 6);
    f.run('display.setItems', { viewId: f.viewId, items: { 'cabinet.drawerOpening': { visible: false } } });
    expect(lines('vysunutí')).toHaveLength(0);
  });

  it(`${P}: nezávislá čela – zásuvky v poli čel mají značku také`, () => {
    const { f, id, lines } = scene();
    f.run('cabinet.setFrontsIndependent', { cabinetId: id, on: true });
    expect(lines('vysunutí')).toHaveLength(1);
    expect(lines('otevírání')).toHaveLength(0);
  });
});
