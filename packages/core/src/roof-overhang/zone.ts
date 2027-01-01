// Zóna přesahu pro popis skladby (pokyn uživatele 2026-12-01, P4 2026-12-09): bod roviny za hranicí přesahu
// má jen vrstvy, které do přesahu jdou (výchozí od krokví nahoru); vrstva „jen krokve“ je tu dřevem krokví –
// na okapu pás dřeva, u štítu krajní krokev a dutina.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import type { HalfSpace } from '../slab-roof/joint.ts';
import { layerOverhang } from './clips.ts';
import { insideEdge, overhangEdges, overhangOffset } from './edges.ts';
import { hollowEave } from './hollow.ts';
import { rafterMaterial, rafterWidth } from './rafters.ts';
import { overhangStrips } from './strips.ts';
import { soffitEnd, wallFacesAtEaves } from './wall-face.ts';

/** Vrstva „jen krokve“ v místě přesahu: index, materiál a druh (okap / štít). */
export interface OverhangRafter {
  readonly layer: number;
  readonly materialId: Id;
  readonly kind: 'eave' | 'gable';
  /** Šířka krajní krokve (štít, mm). */
  readonly width: number;
}

export interface OverhangZone {
  /** První vrstva v přesahu odspodu. */
  readonly start: number;
  readonly kind: 'eave' | 'gable';
  readonly rafters: readonly OverhangRafter[];
}

/** Zóna přesahu v bodě q roviny `plane`; null = bod je nad stavbou (celá skladba). */
export function overhangZone(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  plane: number,
  q: Vec2,
): OverhangZone | null {
  const offset = overhangOffset(model, roof);
  const { eave, gable } = overhangEdges(geo, plane, roof.joinRoof?.edge);
  const below = (h: HalfSpace) => h.n.x * q.x + h.n.y * q.y < h.k - 0.5;
  const out = (is: readonly number[]) =>
    is.some((i) => {
      const e = geo.edges[i];
      return !!e && below(insideEdge(e, offset));
    });
  const inStrip = () => overhangStrips(geo, plane).some((s) => out([s.edge]) && !below(s.above));
  const kind: OverhangZone['kind'] | null = out(eave) ? 'eave' : out(gable) || inStrip() ? 'gable' : null;
  if (!kind) return null;
  const layers = roofLayers(model, roof);
  const first = layers.findIndex((_, i) => layerOverhang(layers, i, model.materials) !== 'stop');
  // V dutině bedněného okapu krokve nejsou: skladba začíná nad nosnou vrstvou.
  if (kind === 'eave' && hollowEave(model, roof)) {
    const faces = wallFacesAtEaves(model, roof);
    const free = eave.some((i) => {
      const e = geo.edges[i];
      return !!e && below(insideEdge(e, soffitEnd(faces, i, offset)));
    });
    const core = layers.map((l) => l.function).lastIndexOf('core');
    if (free) return { start: Math.max(first, core + 1), kind, rafters: [] };
  }
  const width = rafterWidth(model, roof);
  const rafters = layers.flatMap((l, i) =>
    layerOverhang(layers, i, model.materials) === 'rafters'
      ? [{ layer: i, materialId: rafterMaterial(model, l), kind, width }]
      : [],
  );
  return { start: first < 0 ? 0 : first, kind, rafters };
}

/** První vrstva v přesahu v bodě q roviny `plane`; 0 = bod je nad stavbou (celá skladba). */
export function overhangLayerStart(
  model: Model,
  roof: Roof,
  geo: RoofGeometry,
  plane: number,
  q: Vec2,
): number {
  return overhangZone(model, roof, geo, plane, q)?.start ?? 0;
}
