// Strop napojený na střechu s malým sklonem bez společných vrstev (nálezy ze skutečného projektu 30. 12. 2026):
// rovina střechy protne vrstvu stropu šikmo po celé délce. Strop se jí přesně ořízne ve 3D, v řezu i v pohledu –
// žádný roh nad krytinou, žádná šikmá čárka uvnitř izolace ani hrana mimo dům.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import type { Roof } from '../roof/types.ts';
import type { Slab } from '../slab/types.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { ceilingMeasures, ceilingSolids } from './solids.ts';

/** Pultová střecha 3° (prkna + krytina) nad 6 × 5 m, strop deska 13 + vata 350 od výšky 2 641. */
function scene() {
  const f = fixture();
  const layersOf = (typeId: string, kind: 'slabTypes' | 'roofTypes') =>
    f.model.compositions[f.model[kind][typeId]!.compositionId]!.layers;
  const [board, , wool] = layersOf('slab-type-ceiling-attic', 'slabTypes');
  const tiles = layersOf('roof-type-tiles-240', 'roofTypes').slice(-2);
  const [slabTypeId = ''] = f.run('slabType.create', {
    slabFunction: 'ceiling',
    layers: [
      { materialId: board!.materialId, thickness: 13, function: 'finish' },
      { materialId: wool!.materialId, thickness: 350, function: 'core' },
    ],
  });
  const [roofTypeId = ''] = f.run('roofType.create', {
    layers: tiles.map((l, i) => ({
      materialId: l.materialId,
      thickness: 30,
      function: i ? 'finish' : 'core',
    })),
  });
  const rect = { a: vec(0, 0), b: vec(6000, 5000) };
  const [roofId = ''] = f.run('roof.create', {
    ...{
      storeyId: f.storeyId,
      typeId: roofTypeId,
      shape: 'shed',
      slope: 3,
      refOffset: 2700,
      overhang: 0,
      rect,
    },
  });
  const [id = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: slabTypeId, topOffset: 3004, slabFunction: 'ceiling', rect },
  });
  f.run('slab.joinRoof', { slabId: id, roofId });
  return { f, slab: f.model.elements[id] as Slab, roof: f.model.elements[roofId] as Roof };
}

/** Spodní líc střechy ve vzdálenosti y od okapu. */
const under = (y: number) => 2700 + y * Math.tan((3 * Math.PI) / 180);

describe('nálezy z praxe 30. 12. 2026 / slab.joinRoof: malý sklon bez společných vrstev', () => {
  it('žádný roh stropu není nad spodním lícem střechy ani mimo půdorys', () => {
    const { f, slab } = scene();
    const pts = ceilingSolids(f.model, slab).flatMap((s) => [...s.bottom, ...s.top]);
    const mesh = slabSolids(f.model, slab, []).flatMap((s) => {
      const m = s.mesh ?? [];
      return Array.from({ length: m.length / 3 }, (_, i) => ({
        x: m[3 * i]!,
        y: m[3 * i + 1]!,
        z: m[3 * i + 2]!,
      }));
    });
    for (const p of [...pts, ...mesh]) {
      expect(p.z).toBeLessThan(under(p.y) + 0.5);
      expect(p.y).toBeGreaterThan(-0.5);
      expect(p.y).toBeLessThan(5000.5);
    }
  });

  it('objem vaty odpovídá klínu pod střechou', () => {
    const { f, slab } = scene();
    // Deska 13 mm celá, vata od 2 654 pod střechu 2 700 + y · tg 3°, nejvýš 3 004.
    const want = 6000 * 5000 * 13 + 6000 * (5000 * 46 + (5000 ** 2 / 2) * Math.tan((3 * Math.PI) / 180));
    expect(ceilingMeasures(f.model, slab)!.volume / 1e9).toBeCloseTo(want / 1e9, 2);
  });

  it('v řezu není uvnitř izolace pohledová hrana a mimo dům nic netrčí', () => {
    const { f, slab } = scene();
    const [id = ''] = f.run('section.create', { start: vec(3000, -1000), end: vec(3000, 6000) });
    const own = drawSection(f.model, id).primitives.flatMap((p) =>
      p.kind === 'line' && p.source?.role === 'pohledová hrana' ? p.points : [],
    );
    expect(own.length).toBeGreaterThan(0);
    for (const p of own) {
      expect(p.x).toBeGreaterThan(999.5);
      expect(p.x).toBeLessThan(6000.5);
      expect(p.y).toBeLessThan(under(p.x - 1000) + 60.5 / Math.cos((3 * Math.PI) / 180));
    }
    // Na styku se střechou žádná tenká šikmá čára: hranici materiálů kreslí řez podle podrobnosti.
    const slanted = drawSection(f.model, id).primitives.filter(
      (p) =>
        p.kind === 'line' &&
        p.source?.elementId === slab.id &&
        p.source.role === 'pohledová hrana' &&
        p.points.some((q, i) => i && Math.abs(q.y - p.points[i - 1]!.y) > 1 && q.x !== p.points[i - 1]!.x),
    );
    expect(slanted).toHaveLength(0);
  });
});
