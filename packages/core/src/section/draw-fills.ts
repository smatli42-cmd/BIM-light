// Okna a dveře v řezu a pohledu (katalog okna-dveře 18, 20; pokyn uživatele 2026-11-30): pohledové plochy
// rámu, křídel a skla a značky otevírání a kování podle položek kresby stylu (style/items/).
import { openingLayerState } from '../opening/layer.ts';
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { CabinetPartItem } from '../cabinet/section-shapes.ts';
import type { GraphicEffect } from '../style/types.ts';
import { fillPrefix, type FillPrefix } from '../window/fill-items.ts';
import { fillElevation, fillViewOptions } from '../window/section-proj.ts';
import type { SectionFrame } from './frame.ts';
import { visibleParts, type Occluder } from './occlude.ts';
import type { Projected } from './projection.ts';
import { shadingViewItems } from './shading-view.ts';
import type { Section } from './types.ts';

type ElementEdge =
  | 'wall.view'
  | 'slab.view'
  | 'roof.view'
  | 'beam.view'
  | 'footing.view'
  | 'ceiling.view'
  | 'stair.view'
  | 'railing.view'
  | `${FillPrefix}.shading${'Box' | 'Blind' | 'Rails'}`;

export interface ProjItem extends Projected {
  /** Položka kresby hran (stěna, deska, střecha, trám, díl nábytku); chybí = pero pohledu z efektu. */
  readonly edge?: ElementEdge | CabinetPartItem;
  /** Grafika prvku: efekt (pera, barvy) a položky kresby (zakrytá hrana, otevírání na odvrácené straně). */
  readonly g: ElementGraphics;
  /** Položky kresby okna nebo dveří (window.* / door.*); chybí = okno. */
  readonly prefix?: FillPrefix;
}

/** Okna a dveře ve zobrazených stěnách jako pohledové plochy (rám, křídla, sklo). */
export function fillItems(
  m: Model,
  s: Section,
  walls: readonly { wall: { id: Id } }[],
  f: SectionFrame,
  log?: SkipLog,
  /** Grafika vzdálené oblasti pro okno ve stěně, která do ní patří (okno se kreslí jako jeho stěna). */
  farEffect: (wallId: Id) => GraphicEffect | null = () => null,
): ProjItem[] {
  const ids = new Set(walls.map((w) => w.wall.id));
  return Object.values(m.openings).flatMap(
    each(log, 'opening', (o): ProjItem[] => {
      if (!o.fill || !ids.has(o.hostId) || !openingLayerState(m, s, o).visible) return [];
      const far = farEffect(o.hostId);
      const g = resolveGraphics(m.display, s, { ...openingFacts(m, o), ...(far && { zoneEffect: far }) });
      const prefix = fillPrefix(m.windowTypes[o.fill.typeId]?.kind ?? 'window');
      const e = g.effect.visible ? fillElevation(m, o, f, fillViewOptions(g, prefix)) : null;
      if (!e) return [];
      // Pohled na fasádu: sklo je neprůhledné, interiér se nekreslí (Archicad výchozí, česká praxe).
      const cover = s.kind === 'elevation' ? { cover: e.cover } : {};
      const { cover: _, ...drawn } = e;
      return [{ elementId: o.id, ...drawn, g, prefix, ...cover }, ...shadingViewItems(m, o, f, g, prefix)];
    }),
  );
}

/** Značky okna (otevírání plně / čárkovaně, kování) perem pohledu se zakrytím bližšími plochami. */
export function drawMarks(p: ProjItem, occ: readonly Occluder[], stroke: Stroke): Primitive[] {
  const out: Primitive[] = [];
  for (const k of p.marks ?? []) {
    // Otevírání je položka kresby (k pozorovateli / od něj, obě drobně čárkovaně); vypnutá se nekreslí.
    const pre = p.prefix ?? 'window';
    const key = k.dashed ? (`${pre}.viewOpeningBack` as const) : (`${pre}.viewOpening` as const);
    const own = k.edge ? p.g.item(k.edge)?.stroke : stroke;
    const st = k.role === 'otvírání' ? p.g.item(key)?.stroke : own;
    if (!st) continue;
    const pts = k.closed ? [...k.points, k.points[0] as (typeof k.points)[number]] : k.points;
    for (let i = 0; i + 1 < pts.length; i++)
      for (const [a, b] of visibleParts(pts[i] as Vec2, pts[i + 1] as Vec2, p, occ))
        out.push({
          kind: 'line',
          points: [a, b],
          closed: false,
          stroke: st,
          source: { elementId: p.elementId, role: k.role },
        });
  }
  return out;
}
