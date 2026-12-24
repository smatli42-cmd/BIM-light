// Terén ve výkresech: co z něj řez a pohled dostane (kreslí section/draw.ts). Bez terénu vrátí vstup beze změny.
import type { Primitive } from '../../drawing/primitives.ts';
import type { Model } from '../../model/types.ts';
import type { ProjItem } from '../../section/draw-fills.ts';
import type { SectionFrame } from '../../section/frame.ts';
import type { CutItem } from '../../section/items.ts';
import type { Occluder } from '../../section/occlude.ts';
import type { Section } from '../../section/types.ts';
import type { SectionElements } from '../../section/visible.ts';
import { elevationTerrain } from './elevation.ts';
import { sectionTerrain } from './section.ts';

export interface DrawingTerrain {
  /** Řezané kusy, které zakrývají pohledové hrany. */
  readonly cut: readonly CutItem[];
  /** Řezané kusy, které zakrývají výplně, šrafy a spáry ploch. */
  readonly covers: readonly CutItem[];
  readonly occluders: readonly Occluder[];
  /** Pohledové plochy; v pohledu navíc základy, které ze země vyčnívají. */
  readonly proj: readonly ProjItem[];
  readonly primitives: readonly Primitive[];
}

/** `m` = celý model: skrytá stěna domu místo pro dům nezruší. */
export function drawingTerrain(
  m: Model,
  s: Section,
  f: SectionFrame,
  x: { els: SectionElements; cut: readonly CutItem[]; proj: readonly ProjItem[] },
): DrawingTerrain {
  if (s.kind === 'section') {
    const t = sectionTerrain(m, s, f, x.cut);
    const cut = t ? [...x.cut, t.cover] : x.cut;
    return { cut, covers: cut, occluders: [], proj: x.proj, primitives: t?.primitives ?? [] };
  }
  const t = elevationTerrain(m, s, f, x.els, x.proj);
  return {
    cut: x.cut,
    covers: t ? [...x.cut, t.cover] : x.cut,
    occluders: t?.occluders ?? [],
    proj: t?.bases.length ? [...x.proj, ...t.bases] : x.proj,
    primitives: t?.primitives ?? [],
  };
}
