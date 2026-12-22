// Štít nad stropem napojeným na střechu (ukázka domu s podkrovím, fronta-nalezu-2 DP-4).
import { describe, expect, it } from 'vitest';
import { roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { vec } from '../geometry/index.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from './attach.ts';
import { signedArea } from '../slab/geometry.ts';
import { roofUndersideOf, zAt } from './underside.ts';

/** Střecha 45° nad 10 × 8 m, štít v líci, strop podkroví ve výšce 2 000 nad podlažím. */
function attic(join: boolean) {
  const f = fixture();
  const gable = f.line(vec(0, 0), vec(0, 8000));
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 45, refOffset: 1000 },
    rect: { a: vec(-300, 0), b: vec(10000, 8000) },
  });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id;
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId, topOffset: 3200 },
    rect: { a: vec(0, 2500), b: vec(10000, 5500) },
  });
  if (join) f.run('slab.joinRoof', { slabId, roofId });
  f.run('wall.attachRoof', { wallIds: [gable], roofId });
  return { f, gable, roof: f.model.elements[roofId] as Roof };
}

/** Rozměry půdorysu ploch. */
function facesBox(faces: readonly { readonly polygon: readonly { x: number; y: number }[] }[]) {
  const pts = faces.flatMap((p) => p.polygon);
  const size = (v: number[]) => Math.max(...v) - Math.min(...v);
  return { x: size(pts.map((p) => p.x)), y: size(pts.map((p) => p.y)) };
}

describe('fronta-nalezu-2 / DP-4: štít po napojení stropu na střechu', () => {
  it('štít dojde nad stropem k nejnižší vrstvě, která tam zůstala (ne vodorovně u podhledu)', () => {
    const plain = attic(false);
    const { f, gable, roof } = attic(true);
    const top = wallHeight(f.model, f.wall(gable)).top;
    const before = wallHeight(plain.f.model, plain.f.wall(plain.gable)).top;
    // Společné vrstvy nad stropem zmizely: vrchol štítu je o jejich tloušťku (svisle) výš, ne níž.
    const D = roofLayerOffsets(roofLayers(f.model, roof));
    expect(top).toBeGreaterThan(before);
    expect(top - before).toBeLessThan((D.at(-1) ?? 0) * Math.SQRT2);
  });

  it('vršek štítu nemá díru ani plochý kus: nikde neklesne pod střechu bez napojení', () => {
    const plain = attic(false);
    const { f, gable } = attic(true);
    const at = (h: ReturnType<typeof attic>, y: number) => {
      const w = h.f.wall(h.gable);
      const ring = [vec(-300, 0), vec(0, 0), vec(0, 8000), vec(-300, 8000)];
      const hits = (wallLayerPrisms(h.f.model, w, [ring], 0, 3000) ?? []).filter((p) => {
        const ys = p.polygon.map((q) => q.y);
        return y >= Math.min(...ys) && y <= Math.max(...ys);
      });
      return Math.max(...hits.map((p) => zAt(p.top, vec(-150, y))));
    };
    for (let y = 105; y < 8000; y += 200)
      expect(at({ f, gable } as never, y)).toBeGreaterThan(at(plain, y) - 1);
  });

  it('valbová střecha s napojeným stropem: spodní líc pokryje celý půdorys, bez děr a bez pádu', () => {
    const f = fixture();
    const [roofId = ''] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'hip', slope: 35, refOffset: 1000 },
      rect: { a: vec(0, 0), b: vec(12000, 9000) },
      overhang: 965,
    });
    const typeId = Object.values(f.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id;
    const [slabId = ''] = f.run('slab.create', {
      ...{ storeyId: f.storeyId, typeId, topOffset: 2600 },
      rect: { a: vec(0, 0), b: vec(12000, 9000) },
    });
    f.run('slab.joinRoof', { slabId, roofId });
    // Líc bez děr pokryje celý půdorys střechy právě jednou (skříň pod ním nedostane falešné zaklopení).
    const faces = roofUndersideOf(f.model, roofId);
    const area = faces.reduce((s, p) => s + Math.abs(signedArea(p.polygon)), 0) / 1e6;
    const box = facesBox(faces);
    expect(area).toBeCloseTo((box.x * box.y) / 1e6, 1);
    expect(faces.length).toBe(8);
  });
});
