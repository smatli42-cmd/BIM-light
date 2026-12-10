import { describe, expect, it } from 'vitest';
import { drawView } from '../view/draw-view.ts';
import { sectionContent } from '../section/content.ts';
import { fixture, room } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { findRoof } from '../roof/queries.ts';
import { roofLayerUnderside, roofUndersideOf, zAt } from './underside.ts';

const TAN40 = Math.tan((40 * Math.PI) / 180);

/** Dům 10 × 6 m (vnitřní líc, Zdivo 300 ven), sedlová střecha 40° se štíty na kratších stranách. */
function house(wallHeightMm?: number, refOffset = 3000) {
  const f = fixture();
  const walls = room(f, 10000, 6000);
  if (wallHeightMm)
    f.run('wall.setHeight', {
      wallIds: walls,
      height: { baseOffset: 0, top: { kind: 'height', value: wallHeightMm } },
    });
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
    shape: 'gable',
    slope: 40,
    refOffset,
  });
  const [left, top, right, bottom] = walls;
  return { f, walls, left, top, right, bottom, roofId: roofId as string };
}

/** Spodní líc střechy nad bodem (mm). */
const underside = (f: ReturnType<typeof house>['f'], roofId: string, x: number, y: number) => {
  const faces = roofUndersideOf(f.model, roofId);
  const z = faces.map((p) => zAt(p, { x, y }));
  return Math.min(...z);
};

/**
 * Spodní líc krokví (R1 vrstva 2) – k němu dojde obvodová stěna pod hranou střechy; SDK a parozábrana končí
 * na jejím vnitřním líci (fronta-pripominek PR1209-3, roof-overhang/walls.ts).
 */
const rafterUnderside = (f: ReturnType<typeof house>['f'], roofId: string, x: number, y: number) => {
  const roof = findRoof(f.model, roofId);
  const faces = roof ? roofLayerUnderside(f.model, roof, 2) : [];
  return Math.min(...faces.map((p) => zAt(p, { x, y })));
};

describe('prvky stavby 11 / střechy S3: stěny se dořezávají ke střeše (Revit Připojit vršek, Archicad oříznout)', () => {
  it('prvky stavby 11: štítová zeď připojená ke střeše má vršek ve tvaru štítu (spodní líc střechy)', () => {
    const { f, left, roofId } = house();
    f.run('wall.attachRoof', { wallIds: [left] });
    const h = wallHeight(f.model, f.wall(left));
    expect(h.flatTop).toBe(3000);
    // Vrchol štítu = spodní líc v hřebeni nad osou stěny, kraje nad rohy u okapu.
    expect(h.top).toBeCloseTo(rafterUnderside(f, roofId, -150, 3000), 3);
    expect(h.roofTop?.min).toBeCloseTo(rafterUnderside(f, roofId, -150, 0), 3);
    // Spodní líc stoupá se sklonem 40°: 3000 mm vodorovně = 3000 × tg 40° výš.
    expect(h.top - (h.roofTop?.min ?? 0)).toBeCloseTo(3000 * TAN40, 3);
  });

  it('prvky stavby 11: okapová stěna (nadezdívka) se protáhne ke spodnímu líci – vršek šikmo přes tloušťku', () => {
    const { f, top, roofId } = house(1000, 1000);
    f.run('wall.attachRoof', { wallIds: [top] });
    const h = wallHeight(f.model, f.wall(top));
    // Vnější líc (y = 6300) u referenční čáry, vnitřní líc (y = 6000) o 300 × tg 40° výš.
    expect(h.roofTop?.min).toBeCloseTo(rafterUnderside(f, roofId, 5000, 6300), 3);
    expect(h.roofTop?.max).toBeCloseTo(rafterUnderside(f, roofId, 5000, 6000), 3);
    expect((h.roofTop?.max ?? 0) - (h.roofTop?.min ?? 0)).toBeCloseTo(300 * TAN40, 3);
  });

  it('základ 24 / 16: vazba je uložený vztah – změna sklonu a výšky střechy stěnu přepočítá', () => {
    const { f, left, roofId } = house();
    f.run('wall.attachRoof', { wallIds: [left] });
    const before = wallHeight(f.model, f.wall(left)).top;
    f.run('roof.update', { roofIds: [roofId], slope: 30 });
    const flatter = wallHeight(f.model, f.wall(left)).top;
    expect(flatter).toBeLessThan(before - 500);
    f.run('roof.update', { roofIds: [roofId], refOffset: 3500 });
    expect(wallHeight(f.model, f.wall(left)).top).toBeCloseTo(flatter + 500, 3);
  });

  it('prvky stavby 11: odpojení i smazání střechy vrátí stěnu na její výšku; bez střechy nad stěnou odmítnutí', () => {
    const { f, left, right, roofId } = house();
    f.run('wall.attachRoof', { wallIds: [left, right] });
    f.run('wall.detachRoof', { wallIds: [left] });
    expect(f.wall(left).roofAttach).toBeUndefined();
    expect(wallHeight(f.model, f.wall(left)).top).toBe(3000);
    f.run('selection.delete', { roofIds: [roofId] });
    expect(f.wall(right).roofAttach).toBeUndefined();
    expect(wallHeight(f.model, f.wall(right)).top).toBe(3000);
    const r = f.editor.execute('wall.attachRoof', { wallIds: [left] });
    expect(r.ok ? '' : r.error.message).toMatch(/není žádná střecha/);
  });

  it('prvky stavby 11: část stěny mimo půdorys střechy zůstane ve výšce stěny', () => {
    const { f, roofId } = house();
    // Stěna vybíhá 3 m za štít (mimo přesah 500 mm).
    const id = f.line({ x: 8000, y: 3000 }, { x: 14000, y: 3000 });
    f.run('wall.attachRoof', { wallIds: [id], roofId });
    const h = wallHeight(f.model, f.wall(id));
    expect(h.roofTop?.min).toBe(3000);
    expect(h.top).toBeGreaterThan(5000);
  });

  it('plán stěn Z6 / střechy S3: rovina řezu protne jen část štítu nad sebou, zbytek je stěna pod řezem', () => {
    const { f, left } = house();
    f.run('wall.attachRoof', { wallIds: [left] });
    f.run('view.setCutPlane', { viewId: f.viewId, height: 4500 });
    const prims = drawView(f.model, f.viewId).primitives.filter((p) => p.source?.elementId === left);
    expect(prims.some((p) => p.kind === 'fill')).toBe(true);
    expect(prims.some((p) => p.kind === 'line' && p.source?.role === 'stěna pod řezem')).toBe(true);
    // Proříznutá výplň jen ve střední části (spodní líc nad 4500 mm).
    const fill = prims.find((p) => p.kind === 'fill');
    const ys = fill?.kind === 'fill' ? fill.polygon.map((p) => p.y) : [];
    const half = (4500 - wallHeight(f.model, f.wall(left)).roofTop!.min) / TAN40;
    expect(Math.min(...ys)).toBeCloseTo(half, -1);
    expect(Math.max(...ys)).toBeCloseTo(6000 - half, -1);
  });

  it('rozhodnutí 19 / střechy S3: řez podél štítové zdi má tvar štítu (vrchol pod hřebenem)', () => {
    const { f, left, roofId } = house();
    f.run('wall.attachRoof', { wallIds: [left] });
    const [sid] = f.run('section.create', { start: { x: -150, y: -2000 }, end: { x: -150, y: 8000 } });
    const content = sectionContent(f.model, f.model.sections[sid as string] as never);
    const row = content.cut.find((c) => c.elementId === left);
    expect(row?.top).toBeCloseTo(rafterUnderside(f, roofId, -150, 3000), -1);
  });

  it('plán stěn Z8 / střechy S3: objem volné stěny napříč hřebenem = tloušťka × plocha pod spodním lícem', () => {
    const { f, roofId } = house();
    const id = f.line({ x: 5000, y: 1000 }, { x: 5000, y: 5000 });
    f.run('wall.attachRoof', { wallIds: [id] });
    const q = wallQuantities(f.model, f.wall(id), 4);
    // Vršek z(y) = z hřebene − |y − 3000| × tg 40°, od y = 1000 do 5000, spodek 0.
    const ridge = underside(f, roofId, 4850, 3000);
    const area = 4000 * ridge - 4e6 * TAN40;
    expect(q.volume).toBeCloseTo((0.3 * area) / 1e6, 3);
    expect(q.grossArea).toBeCloseTo(area / 1e6, 2);
    expect(q.height).toBeCloseTo(ridge / 1000, 6);
  });
});
