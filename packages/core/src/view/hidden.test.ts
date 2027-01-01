import { describe, expect, it } from 'vitest';
import { allRoofs } from '../roof/queries.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { drawView, isSelectable } from './draw-view.ts';
import { viewShows } from './hidden.ts';

const ids = (prims: readonly { source: { elementId?: string } }[]) =>
  new Set(prims.map((p) => p.source.elementId).filter((x): x is string => !!x));

const pathLength = (pts: readonly Vec2[], closed: boolean) =>
  (closed ? [...pts, pts[0]!] : pts).reduce(
    (n, p, i, a) => (i ? n + Math.hypot(p.x - a[i - 1]!.x, p.y - a[i - 1]!.y) : 0),
    0,
  );

function krov() {
  const s = findSample('skryti-pohled');
  if (!s) throw new Error('Chybí ukázka skryti-pohled');
  const newId = sequentialIds(7);
  return new Editor(buildSample(s, newId), { registry: createCoreRegistry(), newId });
}

describe('úkol Skrýt v pohledu (Revit Skrýt v pohledu – prvky, Odkrýt prvek): trvalé skrytí', () => {
  it('Revit Skrýt v pohledu: skrytá stěna zmizí z půdorysu i s otvorem a nejde vybrat; jiný pohled ji má', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    const [o] = f.run('opening.create', { wallId: a, offset: 1000, width: 900, height: 2100, sill: 0 });
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [a] });
    const shown = ids(drawView(f.model, f.viewId).primitives);
    expect([shown.has(a), shown.has(o!), shown.has(b)]).toEqual([false, false, true]);
    expect(isSelectable(f.model, f.model.views[f.viewId]!, a)).toBe(false);
    expect(f.model.elements[a]).toBeDefined();
    const v3 = Object.values(f.model.views3d)[0]!;
    expect(viewShows(f.model, v3, a)).toBe(true);
  });

  it('Revit Odkrýt prvek: unhideElements jen vybrané, bez seznamu vše; dotaz view.hidden; Undo', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [a, b, a] });
    expect(f.model.views[f.viewId]!.hiddenElements).toEqual([a, b]);
    expect(f.editor.query('view.hidden', { viewId: f.viewId })).toMatchObject({
      ok: true,
      data: {
        elements: [
          { id: a, category: 'wall' },
          { id: b, category: 'wall' },
        ],
      },
    });
    f.run('view.unhideElements', { viewId: f.viewId, elementIds: [a] });
    expect(f.model.views[f.viewId]!.hiddenElements).toEqual([b]);
    f.run('view.unhideElements', { viewId: f.viewId });
    expect(f.model.views[f.viewId]!.hiddenElements).toBeUndefined();
    f.editor.undo();
    expect(f.model.views[f.viewId]!.hiddenElements).toEqual([b]);
  });

  it('základ 6: neznámý prvek, neskrytý prvek a neznámý pohled příkaz odmítne', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    expect(f.editor.execute('view.hideElements', { viewId: f.viewId, elementIds: ['x'] }).ok).toBe(false);
    expect(f.editor.execute('view.unhideElements', { viewId: f.viewId, elementIds: [a] }).ok).toBe(false);
    expect(f.editor.execute('view.hideElements', { viewId: 'nic', elementIds: [a] }).ok).toBe(false);
  });

  it('trvalé a dočasné skrytí platí vedle sebe: Zobrazit vše (resetTemporary) trvale skryté neodkryje', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    f.run('view.hideElements', { viewId: f.viewId, elementIds: [a] });
    f.run('view.isolateTemporary', { viewId: f.viewId, elementIds: [a, b] });
    expect(ids(drawView(f.model, f.viewId).primitives).has(a)).toBe(false);
    f.run('view.resetTemporary', { viewId: f.viewId });
    const v = f.model.views[f.viewId]!;
    expect([viewShows(f.model, v, a), viewShows(f.model, v, b)]).toEqual([false, true]);
  });

  it('nález 2027-01-01: skrytá stěna (v pohledu i dočasně) nevezme obrys ostatním stěnám', () => {
    const pts = [vec(0, 0), vec(0, 4000), vec(5000, 4000), vec(5000, 0)];
    for (const hide of ['view.hideElements', 'view.hideTemporary']) {
      const f = fixture();
      const walls = pts.map((p, i) => f.line(p, pts[(i + 1) % 4]!));
      const lines = () =>
        drawView(f.model, f.viewId).primitives.filter(
          (p) => p.kind === 'line' && walls.includes(p.source.elementId ?? ''),
        );
      for (const w of walls) {
        f.run(hide, { viewId: f.viewId, elementIds: [w] });
        // Zbylé tři stěny tvoří jedno U; jeho obrys má rohy na všech třech.
        const length = lines().reduce(
          (sum, p) => sum + (p.kind === 'line' ? pathLength(p.points, p.closed) : 0),
          0,
        );
        expect(length, `${hide} ${walls.indexOf(w)}`).toBeGreaterThan(20000);
        f.editor.undo();
      }
    }
  });

  it('úkol bod 3: trvale skrytá střecha v řezu nemění ořez stěn; 3D pohled si skrytí drží (views3d.list)', () => {
    const e = krov();
    const sec = Object.values(e.model.sections).find((x) => x.kind === 'section')!;
    const roofId = allRoofs(e.model)[0]!.id;
    const walls = (prims: ReturnType<typeof drawSection>['primitives']) =>
      JSON.stringify(
        prims.filter(
          (p) => p.kind === 'hatch' && e.model.elements[p.source.elementId ?? '']?.category === 'wall',
        ),
      );
    const before = drawSection(e.model, sec.id).primitives;
    expect(e.execute('view.hideElements', { viewId: sec.id, elementIds: [roofId] }).ok).toBe(true);
    const after = drawSection(e.model, sec.id).primitives;
    expect(ids(after).has(roofId)).toBe(false);
    expect(walls(after)).toBe(walls(before));
    const v3 = Object.keys(e.model.views3d)[0]!;
    e.execute('view.hideElements', { viewId: v3, elementIds: [roofId] });
    const r = e.query('view3d.list', {});
    expect(r.ok && JSON.stringify(r.data)).toContain(`"hiddenElements":["${roofId}"]`);
  });
});
