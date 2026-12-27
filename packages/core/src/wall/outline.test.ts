import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { layersArea, ownerAt, wallAt } from '../testing/junction.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { wallGeometry } from './geometry.ts';
import { outlineAbsolute, outlinePolygon } from './outline.ts';

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)],
  bulges: [0, 0, 0, 0],
});

function outlineWall(type = 'ŽB stěna 200', o = box(0, 0, 3000, 1000)) {
  const f = fixture();
  const [id] = f.run('wall.fromOutline', { storeyId: f.storeyId, typeId: f.type(type), outline: o });
  return { f, id: id as string };
}

describe('STAV-steny-tvar / obrys 1: data a půdorys', () => {
  it('obrys 3 × 1 m: plocha, referenční čára = nejdelší hrana, jeden materiál', () => {
    const { f, id } = outlineWall();
    const g = wallGeometry(f.model, f.wall(id));
    expect(layersArea(g)).toBeCloseTo(3_000_000, 3);
    expect(g.layers).toHaveLength(1);
    expect(f.wall(id).path).toEqual({ kind: 'line', start: vec(0, 0), end: vec(3000, 0) });
    expect(ownerAt(f, vec(1500, 500))).toBe('Železobeton');
  });

  it('obrys po směru hodin se otočí; oblouky (půlkruh) zůstanou obloukem', () => {
    const o = { points: [vec(0, 0), vec(0, 1000), vec(2000, 1000), vec(2000, 0)], bulges: [0, 0, -1, 0] };
    const { f, id } = outlineWall('ŽB stěna 200', o);
    const area = layersArea(wallGeometry(f.model, f.wall(id)));
    // Obdélník 2 × 1 m a půlkruh o poloměru 500 vně pravé hrany.
    expect(area).toBeCloseTo(2_000_000 + (Math.PI * 500 * 500) / 2, -3);
    expect(outlineAbsolute({ ...f.wall(id), outline: f.wall(id).outline! }).bulges.some((b) => b !== 0)).toBe(
      true,
    );
  });

  it('typ s více vrstvami se odmítne, stejně jako otvor a tažení konce', () => {
    const f = fixture();
    const r = f.editor.execute('wall.fromOutline', {
      storeyId: f.storeyId,
      typeId: f.type('Obvodová zateplená 465'),
      outline: box(0, 0, 3000, 1000),
    });
    expect(r.ok).toBe(false);
    const { f: g, id } = outlineWall();
    expect(g.editor.execute('opening.create', { wallId: id, offset: 500, width: 900 }).ok).toBe(false);
    expect(g.editor.execute('wall.moveEndpoint', { wallId: id, end: 'end', point: vec(4000, 0) }).ok).toBe(
      false,
    );
  });

  it('přesun, otočení a zrcadlení nesou obrys s sebou', () => {
    const { f, id } = outlineWall('ŽB stěna 200', {
      points: [vec(0, 0), vec(3000, 0), vec(3000, 1000), vec(1000, 2000)],
      bulges: [0, 0, 0, 0],
    });
    f.run('wall.move', { wallIds: [id], vector: vec(1000, 500) });
    expect(outlinePolygon(f.wall(id))).toContainEqual(vec(2000, 2500));
    f.run('wall.rotate', { wallIds: [id], center: vec(1000, 500), angleDeg: 90 });
    const r = outlinePolygon(f.wall(id));
    expect(r.some((p) => Math.abs(p.x - -1000) < 1e-6 && Math.abs(p.y - 1500) < 1e-6)).toBe(true);
    const [copy] = f.run('wall.copy', {
      wallIds: [id],
      transforms: [{ kind: 'mirror', a: vec(-2000, 0), b: vec(-2000, 1000) }],
    });
    const m = outlinePolygon(f.wall(copy as string));
    expect(m.some((p) => Math.abs(p.x - -3000) < 1e-6 && Math.abs(p.y - 1500) < 1e-6)).toBe(true);
    expect(layersArea(wallGeometry(f.model, f.wall(copy as string)))).toBeCloseTo(4_000_000, 1);
  });
});

describe('STAV-steny-tvar / obrys 2: překryv podle priority materiálu (bez napojení vrstvami)', () => {
  it('ŽB obrys přes zdivo: železobeton má vyšší prioritu, zdivo ustoupí', () => {
    const { f, id } = outlineWall('ŽB stěna 200', box(1000, -500, 2000, 800));
    const w = f.line(vec(0, 0), vec(4000, 0));
    expect(wallAt(f, vec(1500, 150))).toBe(id);
    expect(wallAt(f, vec(500, 150))).toBe(w);
    expect(f.wall(w).outline).toBeUndefined();
  });

  it('zdivo obrysem přes ŽB stěnu: obrys ustoupí; nová stěna se k obrysu nenapojí', () => {
    const { f, id } = outlineWall('Zdivo 300', box(1000, -500, 2000, 800));
    const w = f.line(vec(0, 0), vec(4000, 0), { typeId: f.type('ŽB stěna 200') });
    expect(wallAt(f, vec(1500, 100))).toBe(w);
    expect(wallAt(f, vec(1500, 500))).toBe(id);
    const [t] = f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: f.type('Zdivo 300'),
      path: { kind: 'line', start: vec(1500, 2000), end: vec(1500, 800) },
      autoConnect: true,
    });
    expect(f.model.relations).toSatisfy((r: object) =>
      Object.values(r).every((x: { related?: { wallId: string } }) => x.related?.wallId !== t),
    );
  });
});

describe('STAV-steny-tvar / obrys 3: převod z 2D kresby a kouzelná hůlka', () => {
  it('uzavřená řetězová čára → stěna, čára zůstane; kružnice → kruhová stěna', () => {
    const f = fixture();
    const [d] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'polyline', path: { ...box(0, 0, 2000, 500), closed: true } },
    });
    const [w] = f.run('wall.fromDraft', { draftId: d, typeId: f.type('ŽB stěna 200') });
    expect(layersArea(wallGeometry(f.model, f.wall(w as string)))).toBeCloseTo(1_000_000, 3);
    expect(f.model.drafts[d as string]).toBeDefined();
    const [c] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'circle', center: vec(5000, 0), radius: 400 },
    });
    const [k] = f.run('wall.fromDraft', { draftId: c, typeId: f.type('ŽB stěna 200'), deleteDraft: true });
    expect(layersArea(wallGeometry(f.model, f.wall(k as string)))).toBeCloseTo(Math.PI * 400 * 400, -3);
    expect(f.model.drafts[c as string]).toBeUndefined();
  });

  it('otevřenou čáru převést nejde', () => {
    const f = fixture();
    const [d] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'line', a: vec(0, 0), b: vec(1, 1) },
    });
    expect(f.editor.execute('wall.fromDraft', { draftId: d, typeId: f.type('ŽB stěna 200') }).ok).toBe(false);
  });

  it('kouzelná hůlka: oblast mezi stěnou a dvěma 2D čarami', () => {
    const f = fixture();
    f.line(vec(0, 0), vec(4000, 0));
    const line = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      f.run('draft.create', { storeyId: f.storeyId, shape: { kind: 'line', a, b } });
    line(vec(1000, -100), vec(1000, 1500));
    line(vec(3000, -100), vec(3000, 1500));
    line(vec(500, 1200), vec(3500, 1200));
    const [w] = f.run('wall.fromRegion', {
      storeyId: f.storeyId,
      typeId: f.type('ŽB stěna 200'),
      point: vec(2000, 800),
    });
    // Zdivo 300 má líc v y = 300 → oblast 2000 × 900.
    expect(layersArea(wallGeometry(f.model, f.wall(w as string)))).toBeCloseTo(2000 * 900, 0);
    expect(
      f.editor.execute('wall.fromRegion', {
        storeyId: f.storeyId,
        typeId: f.type('ŽB stěna 200'),
        point: vec(9000, 9000),
      }).ok,
    ).toBe(false);
  });

  it('fronta I1-1: odkazová čára popisky ani kóta 2D oblast hůlky nerozdělí', () => {
    const f = fixture();
    const draft = (shape: unknown) => f.run('draft.create', { storeyId: f.storeyId, shape });
    const c = [vec(0, 0), vec(4000, 0), vec(4000, 2000), vec(0, 2000)];
    c.forEach((a, i) => draft({ kind: 'line', a, b: c[(i + 1) % 4] }));
    draft({
      kind: 'label',
      tip: vec(2000, -500),
      elbow: vec(2000, 2500),

      text: 'A',
      height: 2.5,
    });
    draft({ kind: 'dim', dim: 'aligned', points: [vec(1000, -300), vec(1000, 2300), vec(1000, 1000)] });
    const [w] = f.run('wall.fromRegion', {
      ...{ storeyId: f.storeyId, typeId: f.type('ŽB stěna 200'), point: vec(3000, 1000) },
    });
    expect(layersArea(wallGeometry(f.model, f.wall(w as string)))).toBeCloseTo(8_000_000, 0);
  });

  it('fronta 09-4: deleteDraft zamčenou čáru odmítne a s čárou uklidí i kóty na ni', () => {
    const f = fixture();
    const [d = ''] = f.run('draft.create', {
      storeyId: f.storeyId,
      shape: { kind: 'polyline', path: { ...box(0, 0, 2000, 500), closed: true } },
    });
    const ref = { outline: 'draft', ownerId: d, edge: 0 };
    f.run('dimension.create', { kind: 'length', ref, viewId: f.viewId });
    const params = { draftId: d, typeId: f.type('ŽB stěna 200'), deleteDraft: true };
    f.run('draft.update', { draftIds: [d], locked: true });
    const r = f.editor.execute('wall.fromDraft', params);
    expect(r.ok ? '' : r.error.code).toBe('lock-violation');
    f.run('draft.update', { draftIds: [d], locked: false });
    f.run('wall.fromDraft', params);
    expect(f.model.drafts[d]).toBeUndefined();
    expect(Object.keys(f.model.dimensions)).toEqual([]);
    expect(checkIntegrity(f.model)).toEqual([]);
  });
});
