// Fronta připomínek PR1209-3 (hlášení uživatele 2026-12-10): v řezu SDK střechy nekončí u stěny a běží přes
// celou zeď ven. Uživatel upřesnil: „napojení je určené v nastavení, ale minimálně by měl sádrokarton skončit
// u stěny a dále nepokračovat.“ a pak: „místo něj je tam mezera… nosná část stěny ani izolace nenavazují
// přímo na nosnou část střechy.“ Vrstvy „končí u stěny“ končí na vnitřním líci stěny připojené ke střeše a
// vršek stěny dojde ke spodnímu líci první vrstvy nad zdí (Archicad oříznutí střechou, Revit Attach Top).
import { describe, expect, it } from 'vitest';
import { sectionContent } from '../section/content.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { wallFootprint, wallLayerPrisms } from '../wall-roof/attach.ts';
import { roofUnderside, zAt } from '../wall-roof/underside.ts';
import { wallTop } from '../wall-height/base-slab.ts';
import type { Vec2 } from '../geometry/index.ts';
import { roofWallJunction } from './walls.ts';

const P = 'fronta-pripominek PR1209-3 / SDK končí u stěny';
/** Krokve s TI (R1: SDK 13, parozábrana 1, krokve, …) – první vrstva, která jde do přesahu. */
const RAFTERS = 2;
/** Svisle od spodního líce střechy ke spodnímu líci krokví při 40° (SDK + parozábrana kolmo 14 mm). */
const TO_RAFTERS = 14 / Math.cos((40 * Math.PI) / 180);

/** Dům 10 × 6 m (vnitřní líc), stěny S3 (omítka 15, zdivo 300, EPS 150) ven, R1 na vnějším líci, štíty na x. */
function house() {
  const f = fixture();
  const walls = room(f, 10000, 6000);
  f.run('wall.setType', { wallIds: walls, typeId: f.type('Obvodová zateplená 465') });
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: -465, y: -465 }, b: { x: 10465, y: 6465 } },
    shape: 'gable',
    slope: 40,
    refOffset: 3000,
    overhang: 500,
  });
  f.run('wall.attachRoof', { wallIds: walls });
  const roof = () => f.model.elements[roofId as string] as Roof;
  return { f, walls, roof, roofId: roofId as string };
}

const span = (pts: readonly { x: number; y: number }[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});

const of = (solids: ReturnType<typeof roofSolidsCut>, layer: number) =>
  span(solids.filter((s) => s.layer === layer && !s.rafter).flatMap((s) => [...s.bottom, ...s.top]));

describe(P, () => {
  it(`${P}: SDK a parozábrana končí na vnitřním líci stěn (okap i štít), krokve až na hranici přesahu`, () => {
    const { f, roof } = house();
    const solids = roofSolidsCut(f.model, roof());
    for (const layer of [0, 1]) {
      const s = of(solids, layer);
      expect(s.x0).toBeGreaterThanOrEqual(-0.5);
      expect(s.x1).toBeLessThanOrEqual(10000.5);
      expect(s.y0).toBeGreaterThanOrEqual(-0.5);
      expect(s.y1).toBeLessThanOrEqual(6000.5);
    }
    expect(of(solids, RAFTERS).y0).toBeCloseTo(-465, 0);
    expect(of(solids, RAFTERS).x0).toBeCloseTo(-465, 0);
  });

  it(`${P}: řez napříč okapem – SDK nepokračuje přes zeď (vnitřní líc y = 0)`, () => {
    const { f, roof } = house();
    const [sid] = f.run('section.create', { start: { x: 5000, y: -2000 }, end: { x: 5000, y: 8000 } });
    const content = sectionContent(f.model, f.model.sections[sid as string] as never);
    const sdkId = roofLayers(f.model, roof())[0]?.materialId;
    const sdk = content.cut.flatMap((c) => c.pieces).filter((p) => p.materialId === sdkId);
    expect(sdk.length).toBeGreaterThan(0);
    // u = y + 2000: vnitřní líc okapových stěn u = 2000 a 8000.
    for (const p of sdk) {
      expect(p.u0).toBeGreaterThanOrEqual(1999.5);
      expect(p.u1).toBeLessThanOrEqual(8000.5);
    }
  });

  it(`${P}: vršek stěny dojde sám ke spodnímu líci krokví (bez mezery po SDK), odsazení je přídavek`, () => {
    const { f, walls, roof, roofId } = house();
    const top = (q: Vec2) => Math.min(...roofUnderside(f.model, roof()).map((x) => zAt(x, q)));
    const check = (lift: number) => {
      for (const id of walls) {
        const w = f.wall(id);
        const prisms = wallLayerPrisms(f.model, w, [wallFootprint(f.model, w)], 0, wallTop(f.model, w)) ?? [];
        expect(prisms.length).toBeGreaterThan(0);
        for (const p of prisms)
          for (const q of p.polygon) expect(zAt(p.top, q)).toBeCloseTo(top(q) + lift, 0);
      }
    };
    check(TO_RAFTERS);
    f.run('wall.attachRoof', { wallIds: walls, roofId, offset: -100 });
    check(TO_RAFTERS - 100);
  });

  it(`${P}: řez napříč okapem – omítka i EPS sahají ke krokvím, EPS se potká s izolací krokví`, () => {
    const { f, roof } = house();
    const [sid] = f.run('section.create', { start: { x: 5000, y: -2000 }, end: { x: 5000, y: 8000 } });
    const content = sectionContent(f.model, f.model.sections[sid as string] as never);
    const under = (y: number) =>
      Math.min(...roofUnderside(f.model, roof()).map((x) => zAt(x, { x: 5000, y }))) + TO_RAFTERS;
    // u = y + 2000: okapová stěna y −465 … 0 (EPS −465 … −315, omítka −15 … 0).
    const wall = content.cut.find((c) => c.category === 'wall' && c.u0 < 2000);
    const eps = wall?.pieces.find((p) => p.u0 < 1600);
    const plaster = wall?.pieces.find((p) => p.u1 > 1990);
    expect(eps?.top).toBeCloseTo(under(-315), -1);
    expect(plaster?.top).toBeCloseTo(under(0), -1);
  });

  it(`${P}: střecha podle obrysu budovy (hranice na líci zdiva) – SDK končí na vnitřním líci, krokve beze změny`, () => {
    const f = fixture();
    const walls = room(f, 10000, 6000);
    f.run('wall.setType', { wallIds: walls, typeId: f.type('Obvodová zateplená 465') });
    const [roofId] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId: 'roof-type-tiles-240',
      fromWalls: { point: { x: 5000, y: 3000 } },
      shape: 'gable',
      slope: 40,
      overhang: 600,
    });
    f.run('wall.attachRoof', { wallIds: walls, roofId });
    const solids = roofSolidsCut(f.model, f.model.elements[roofId as string] as Roof);
    expect(of(solids, 0).y0).toBeGreaterThanOrEqual(-0.5);
    // Líc zdiva (ref. čára) y = −315: izolace krokví končí tam jako dřív (P4).
    expect(of(solids, RAFTERS).y0).toBeCloseTo(-315, 0);
  });

  it(`${P}: stěna odpojená od střechy – vrstvy končí jako dřív v hranici přesahu`, () => {
    const { f, walls, roof } = house();
    expect(roofWallJunction(f.model, roof())?.inner.size).toBe(4);
    f.run('wall.detachRoof', { wallIds: walls });
    expect(roofWallJunction(f.model, roof())).toBeNull();
    expect(of(roofSolidsCut(f.model, roof()), 0).y0).toBeCloseTo(-465, 0);
  });
});
