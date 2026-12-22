// Náhled typu desky: vodorovná skladba (i skladba střechy napříč krokvemi) a plochá střecha od vpusti k atice –
// z generátorů výkresu (section/cut.ts, parapet/).
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { slabTopAt } from '../flat-roof/slab.ts';
import { slabCut, wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { allSlabs } from '../slab/queries.ts';
import type { SlabType } from '../slab/types.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { FLAT, only, sceneWith } from './models.ts';
import { cutPart, shifted, type TypeCut } from './types.ts';

/** Vodorovná skladba délky `length`: x = 0 vlevo, y = 0 na spodním líci. */
export function layerStackCut(project: Model, compositionId: Id, length: number): TypeCut {
  const base = sceneWith('slab', project);
  const slab0 = only(allSlabs(base), 'desku');
  const type = base.slabTypes[slab0.typeId] as SlabType;
  const total = (base.compositions[compositionId]?.layers ?? []).reduce((s, l) => s + l.thickness, 0);
  const { edges: _e, ...rest } = slab0;
  const slab = {
    ...rest,
    slabFunction: 'floor' as const,
    outline: [vec(0, 0), vec(length, 0), vec(length, 1000), vec(0, 1000)],
    topOffset: total,
  };
  const model: Model = {
    ...base,
    slabTypes: { ...base.slabTypes, [type.id]: { ...type, compositionId } },
    elements: { ...base.elements, [slab.id]: slab },
  };
  const f = sectionFrame({ points: [vec(0, 500), vec(length, 500)], direction: 'left', depth: 0 });
  return { own: slabCut(model, slab, f, null).map((p) => cutPart(p)), env: [], materials: model.materials };
}

export interface FlatEdgeCut extends TypeCut {
  /** Vnitřní líc atiky (x); vpust je v x = 0. */
  readonly wall: number;
  /** Povrch střechy u vpusti a u atiky, vršek atiky (y od spodního líce desky). */
  readonly surface: readonly [number, number];
  readonly top: number;
}

/** Atika nad povrchem střechy u ní (mm). */
const PARAPET = 330;
/** Kolik střechy je v řezu za vpustí (mm). */
const BEFORE = 1000;

/** Plochá střecha od vpusti (x = 0) k atice (x = `wall`) a přes ni; y = 0 na spodním líci desky. */
export function flatRoofEdgeCut(project: Model, type: SlabType): FlatEdgeCut {
  const base = sceneWith('flat', project);
  const slab0 = only(allSlabs(base), 'střechu');
  const total = (base.compositions[type.compositionId]?.layers ?? []).reduce((s, l) => s + l.thickness, 0);
  const slab = { ...slab0, topOffset: total };
  const put = (walls: readonly Wall[]): Model => ({
    ...base,
    slabTypes: { ...base.slabTypes, [slab.typeId]: { ...type, id: slab.typeId } },
    elements: Object.fromEntries([slab, ...walls].map((x) => [x.id, x])),
  });
  const wall = FLAT.half;
  const at = (x: number) => slabTopAt(put(allWalls(base)), slab, vec(x, 0));
  const surface = [at(1), at(wall - 1)] as const;
  const top = surface[1] + PARAPET;
  const walls = allWalls(base).map((w) => ({
    ...w,
    height: { ...w.height, top: { kind: 'height' as const, value: top + FLAT.below } },
  }));
  const model = put(walls);
  // Přímka řezu kousek vedle vpusti (plochy spádu se u ní sbíhají v bodě), začíná za ní.
  const f = sectionFrame({ points: [vec(-BEFORE, 1), vec(wall + 800, 1)], direction: 'left', depth: 0 });
  const cut: TypeCut = {
    own: slabCut(model, slab, f, null).map((p) => cutPart(p, p.layer === undefined ? 'upturn' : undefined)),
    env: walls.flatMap((w) =>
      wallCut(model, w, f, null).map((p) => cutPart(p, p.layer === undefined ? 'coping' : undefined)),
    ),
    materials: model.materials,
  };
  return { ...shifted(cut, -BEFORE, 0), wall, surface, top };
}
