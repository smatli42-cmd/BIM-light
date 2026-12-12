// Zarovnání nové kóty na čáru rovnoběžné kóty poblíž (pravidla-interakce / kóty 3; připomínka uživatele
// 2026-12-12: „kotu jedne casti skrine a pak mezeru a druhou cast skrine … chci aby se koty zarovnavaly na
// sebe“) – v řezu a pohledu stejně jako v půdorysu, pro všechny kóty.
import { describe, expect, it } from 'vitest';
import { snapDimensionLine } from '../dimension/align.ts';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { snapSectionDimLine } from './align.ts';

const P = 'pravidla-interakce / kóty 3 + připomínka uživatele 2026-12-12';

/** Dvě skříně 900 mm s mezerou 600 mm a pohled zepředu. */
function scene() {
  const f = fixture();
  const cab = (x: number) =>
    f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(x, 0),
      width: 900,
      height: 2000,
      depth: 600,
    })[0] as string;
  const [a, b] = [cab(0), cab(1500)];
  const [sid] = f.run('section.create', {
    start: vec(-500, -1000),
    end: vec(3000, -1000),
    direction: 'left',
    kind: 'elevation',
  });
  return { f, a, b, sid: sid as string };
}

const sides = (f: ReturnType<typeof fixture>, id: string) =>
  f.model.cabinets[id]!.boards.filter((x) => x.orientation === 'side').sort((p, q) => p.x - q.x);

describe(P, () => {
  it(`${P}: v pohledu se kóta části B skříně srovná na přímku kóty části A, vodítko přes obě`, () => {
    const { f, a, sid } = scene();
    const ref = (c: string, i: number) => ({
      kind: 'side',
      elementId: c,
      boardId: sides(f, c)[i]!.id,
      side: 'axis',
    });
    const [dimA] = f.run('sectionDim.create', { sectionId: sid, a: ref(a, 0), b: ref(a, 1), offset: 2300 });
    // Řetěz přes skříň B (u ≈ 1500–2400) usazovaný kurzorem 30 mm vedle čáry A, tolerance 50 mm.
    const span: [number, number] = [1600, 2300];
    const snap = snapSectionDimLine(f.model, sid, false, span, 2330, 50);
    expect(snap.offset).toBe(2300);
    expect(snap.alignWith).toBe(dimA);
    expect(snap.guide?.[0].y).toBe(2300);
    expect(Math.abs(snap.guide![1].x - snap.guide![0].x)).toBeGreaterThan(span[1] - span[0]);
    // Dál než tolerance, jiný směr nebo jiný řez → beze změny.
    expect(snapSectionDimLine(f.model, sid, false, span, 2400, 50).alignWith).toBeNull();
    expect(snapSectionDimLine(f.model, sid, true, span, 2330, 50).alignWith).toBeNull();
    expect(snapSectionDimLine(f.model, 'jiný', false, span, 2330, 50).alignWith).toBeNull();
  });

  it(`${P}: hýbající se kóta se nezarovná sama na sebe; kóta daleko (přes 5 m) se nepočítá`, () => {
    const { f, a, sid } = scene();
    const ref = (i: number) => ({ kind: 'side', elementId: a, boardId: sides(f, a)[i]!.id, side: 'axis' });
    const [dimA] = f.run('sectionDim.create', { sectionId: sid, a: ref(0), b: ref(1), offset: 2300 });
    expect(
      snapSectionDimLine(f.model, sid, false, [0, 900], 2320, 50, new Set([dimA as string])).alignWith,
    ).toBe(null);
    expect(snapSectionDimLine(f.model, sid, false, [9000, 9500], 2320, 50).alignWith).toBeNull();
  });

  it(`${P}: AI – sectionDim.create › alignWith dá řetězu B přímku kóty A; jiný směr odmítne`, () => {
    const { f, a, b, sid } = scene();
    const ref = (c: string, i: number) => ({
      kind: 'side',
      elementId: c,
      boardId: sides(f, c)[i]!.id,
      side: 'axis',
    });
    const [dimA] = f.run('sectionDim.create', { sectionId: sid, a: ref(a, 0), b: ref(a, 1), offset: 2300 });
    const [dimB] = f.run('sectionDim.create', {
      sectionId: sid,
      a: ref(b, 0),
      b: ref(b, 1),
      alignWith: dimA,
    });
    expect(f.model.sectionDims[dimB as string]!.offset).toBe(2300);
    const level = { kind: 'storey', storeyId: f.storeyId };
    expect(() => f.run('sectionDim.create', { sectionId: sid, a: level, b: level, alignWith: dimA })).toThrow(
      /rovnoběžnou/,
    );
    // Kóta z jiného řezu, neexistující kóta, ani offset ani alignWith → odmítnuto.
    const [other] = f.run('section.create', { start: vec(0, 3000), end: vec(2000, 3000), direction: 'left' });
    const [dimO] = f.run('sectionDim.create', { sectionId: other, a: level, b: level, offset: 0 });
    const lv = { sectionId: sid, a: level, b: { ...level } };
    expect(() => f.run('sectionDim.create', { ...lv, alignWith: dimO })).toThrow(/rovnoběžnou/);
    expect(() => f.run('sectionDim.create', { ...lv, alignWith: 'nic' })).toThrow(/neexistuje/);
    expect(() => f.run('sectionDim.create', lv)).toThrow(/offset/);
  });

  it(`${P}: v půdorysu se kóta skříně B (osy boků) zarovná na kótu skříně A`, () => {
    const { f, a, b } = scene();
    const ref = (c: string, i: number) => ({
      outline: 'cabinet',
      ownerId: c,
      boardId: sides(f, c)[i]!.id,
      edge: 5,
    });
    const [dimA] = f.run('dimension.create', {
      viewId: f.viewId,
      kind: 'linear',
      refs: [ref(a, 0), ref(a, 1)],
      offset: 0,
    });
    const da = f.model.dimensions[dimA as string]!;
    const draftB = { ...da, id: 'novy', refs: [ref(b, 0), ref(b, 1)] } as typeof da;
    // Čára A leží ve středu hloubky skříně (y = 300); kurzor 20 mm vedle.
    const lineY = 300;
    const snap = snapDimensionLine(f.model, draftB, vec(1800, lineY + 20), [da], 50, new Set());
    expect(snap.alignWith).toBe(dimA);
    expect(snap.point.y).toBeCloseTo(lineY, 3);
  });
});
