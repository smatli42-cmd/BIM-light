// Detail kastlíku pro obrázek ve Vlastnostech (návrh venkovních žaluzií, Co nastavíš): stejná čísla jako řez, jen
// bez kresby – vrstvy před nosnou stěnou podle druhu, kastlík a rám. Hloubky od vnějšího líce, výšky nad spodkem otvoru.
import { wallDrawProblem } from '../../draw-guard/drawable.ts';
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import { getWall } from '../../wall/queries.ts';
import type { ShadingBox } from './box.ts';

export interface ShadingDetailLayer {
  readonly role: 'core' | 'insulation' | 'gap' | 'finish';
  readonly depth: readonly [number, number];
}
export interface ShadingDetail {
  readonly box: ShadingBox;
  readonly layers: readonly ShadingDetailLayer[];
  /** Rám okna do hloubky a horní hrana otvoru. */
  readonly frame: readonly [number, number];
  readonly head: number;
}

/** Vzduchová mezera nemá ve skladbě vlastní funkci: pozná se podle toho, že do ostění nejde a leží před izolací. */
const isGap = (thickness: number, stops: boolean) => stops && thickness >= 15;

export function shadingDetail(model: Model, o: Opening): ShadingDetail | null {
  const wall = getWall(model, o.hostId);
  // Stěna bez typu (jen ze souboru) nemá skladbu, kastlík nejde spočítat.
  const r = wallDrawProblem(model, wall) === null ? openingReveal(model, o, wall) : null;
  if (!r?.shading) return null;
  const layers = r.layers.map((l, i): ShadingDetailLayer => {
    const depth = r.range(i);
    if (l.core) return { role: 'core', depth };
    if (l.insulation) return { role: 'insulation', depth };
    return { role: isGap(depth[1] - depth[0], l.reveal === 'stop') ? 'gap' : 'finish', depth };
  });
  const { frameDepth, height, type } = r.place;
  return { box: r.shading, layers, frame: [frameDepth, frameDepth + type.frame.depth], head: height };
}
