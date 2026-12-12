// Recept ploché střechy s atikou (STAV-plocha-strecha P2) – jen z příkazů, pro ukázku ?ukazka=atika a testy:
// dům 12 × 8 m (Zdivo 300, vnitřní líc na obdélníku), podlaží Střecha, atika po obvodu, střecha založená na
// atice (hrany navázané na vnitřní líc), skladba s hydroizolací, dvě vpusti a oplechování koruny.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { flatRoofType } from '../flat-roof/recipe.ts';

interface Runner {
  run(name: string, params: Record<string, unknown>): readonly string[];
  readonly model: Model;
  readonly storeyId: Id;
  type(name: string): Id;
}

const material = (m: Model, name: string) =>
  Object.values(m.materials).find((x) => x.name === name)?.id ?? '';

/** Typ „Plochá střecha S1“ s hydroizolací 10 mm pod štěrkem (vrstvy odspodu). */
export function membraneRoofType(c: Runner): Id {
  const id = flatRoofType(c);
  if (!material(c.model, 'Hydroizolace asfaltová')) c.run('material.load', { keys: ['bitumen-membrane'] });
  const layers = c.model.compositions[c.model.slabTypes[id]?.compositionId ?? '']?.layers ?? [];
  c.run('slabType.addLayer', {
    typeId: id,
    index: layers.length - 1,
    layer: { materialId: material(c.model, 'Hydroizolace asfaltová'), thickness: 10, function: 'finish' },
  });
  return id;
}

export interface ParapetRoof {
  readonly roofStoreyId: Id;
  readonly slabId: Id;
  readonly typeId: Id;
  /** Atika: jih, východ, sever, západ (pořadí wall.rectangle). */
  readonly wallIds: readonly Id[];
}

/** Dům s plochou střechou a atikou výšky `parapet` nad podlažím Střecha (+3,300). */
export function parapetRoof(c: Runner, parapet = 1000): ParapetRoof {
  const [a, b] = [vec(0, 0), vec(12000, 8000)];
  c.run('wall.rectangle', { storeyId: c.storeyId, typeId: c.type('Zdivo 300'), a, b });
  const typeId = membraneRoofType(c);
  const [roofStoreyId = ''] = c.run('storey.create', { name: 'Střecha', elevation: 3300, height: 1000 });
  const wallIds = c.run('wall.rectangle', {
    storeyId: roofStoreyId,
    typeId: c.type('Zdivo 300'),
    a,
    b,
    height: { baseStoreyId: roofStoreyId, baseOffset: 0, top: { kind: 'height', value: parapet } },
  });
  // Spodek desky (omítka 10 + ŽB 250 + EPS 100 + hydroizolace 10 + štěrk 50) na +3,300.
  const [slabId = ''] = c.run('slab.create', {
    storeyId: roofStoreyId,
    typeId,
    walls: { wallIds },
    topOffset: 420,
  });
  c.run('drain.place', { slabId, points: [vec(3000, 4000), vec(9000, 4000)] });
  return { roofStoreyId, slabId, typeId, wallIds };
}
