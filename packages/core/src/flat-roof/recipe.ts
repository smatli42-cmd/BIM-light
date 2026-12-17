// Recept typu jednoplášťové ploché střechy se spádovými klíny (plocha-strecha P1) – jen z příkazů, pro ukázku
// a testy. Vzory skladeb plochých střech do knihovny přijdou v P4.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

interface Runner {
  run(name: string, params: unknown): readonly string[];
  readonly model: Model;
}

const material = (m: Model, name: string) =>
  Object.values(m.materials).find((x) => x.name === name)?.id ?? '';

/**
 * Typ „Plochá střecha S1“: ŽB 250 + spádové klíny EPS (nejmenší 100, spádová vrstva) + štěrk 50, funkce
 * Střecha. Vrstvy odspodu.
 */
export function flatRoofType(c: Runner): Id {
  const base = Object.values(c.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id ?? '';
  const [id = ''] = c.run('slabType.duplicate', {
    typeId: base,
    name: 'Plochá střecha S1',
    ownComposition: true,
  });
  c.run('slabType.update', { typeId: id, mark: 'S1', slabFunction: 'roof' });
  const add = (name: string, thickness: number, fn: string) =>
    c.run('slabType.addLayer', {
      typeId: id,
      layer: { materialId: material(c.model, name), thickness, function: fn },
    });
  add('Tepelná izolace EPS', 100, 'insulation');
  add('Štěrk', 50, 'finish');
  const layers = c.model.compositions[c.model.slabTypes[id]?.compositionId ?? '']?.layers ?? [];
  const eps = layers.findIndex((l) => l.thickness === 100);
  c.run('slabType.updateLayer', { typeId: id, layerIndex: eps, variable: 'slope' });
  return id;
}
