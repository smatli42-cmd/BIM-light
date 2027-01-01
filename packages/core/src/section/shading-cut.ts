// Venkovní žaluzie proříznuté rovinou řezu – kresba (návrh venkovních žaluzií): kastlík, svazek s lamelami a vodicí
// lišta. Pera a typ čáry jen z položek kresby okna (základ 11); výřez ve vrstvách stěny dělá reveal/section.ts.
import { each, type SkipLog } from '../draw-guard/skip-log.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { openingLayerState } from '../opening/layer.ts';
import { openingReveal } from '../reveal/build.ts';
import { cutGraphics, resolveGraphics, type ElementGraphics } from '../style/graphics.ts';
import type { Wall } from '../wall/types.ts';
import { fillPrefix, type FillPrefix } from '../window/fill-items.ts';
import { shadingSection, type ShadingRole, type ShadingSection } from '../window/shading/section.ts';
import { cropRing } from '../window/view-clip.ts';
import type { SectionFrame } from './frame.ts';
import { occluder, type Occluder } from './occlude.ts';
import type { Section } from './types.ts';

export interface ShadingCutItem {
  readonly elementId: Id;
  readonly g: ElementGraphics;
  readonly prefix: FillPrefix;
  readonly cut: ShadingSection;
}

/** Stínění oken ve zobrazených stěnách, kterým rovina řezu prochází (pohled nic neřeže). */
export function shadingCutItems(
  m: Model,
  s: Section,
  walls: readonly { wall: Wall }[],
  f: SectionFrame,
  log?: SkipLog,
): ShadingCutItem[] {
  if (s.kind !== 'section') return [];
  const byId = new Map(walls.map((w) => [w.wall.id, w.wall]));
  return Object.values(m.openings).flatMap(
    each(log, 'opening', (o): ShadingCutItem[] => {
      const wall = byId.get(o.hostId);
      if (!o.fill || !wall || !openingLayerState(m, s, o).visible) return [];
      const r = openingReveal(m, o, wall);
      const cut = r?.shading ? shadingSection(r.place, r.shading, wall, o, f) : null;
      if (!cut) return [];
      const g = cutGraphics(resolveGraphics(m.display, s, openingFacts(m, o)));
      return g.effect.visible
        ? [{ elementId: o.id, g, prefix: fillPrefix(r?.place.type.kind ?? ''), cut }]
        : [];
    }),
  );
}

/** Kastlík zakryje, co je za ním. */
export const shadingOccluders = (items: readonly ShadingCutItem[]): Occluder[] =>
  items.map((it) => occluder(`stínění:${it.elementId}`, -1, it.cut.cover));

const KEYS = { box: 'shadingBox', blind: 'shadingBlind', rail: 'shadingRails' } as const;
const NAMES: Record<ShadingRole, string> = {
  box: 'kastlík stínění v řezu',
  blind: 'žaluzie v řezu',
  rail: 'vodicí lišta stínění',
};

/** Kresba stínění v řezu, zkrácená na rozsah výšky výkresu. */
export const drawShadingCuts = (items: readonly ShadingCutItem[], f: SectionFrame): Primitive[] =>
  items.flatMap((it) =>
    it.cut.shapes.flatMap((x): Primitive[] => {
      const stroke = it.g.item(`${it.prefix}.${KEYS[x.role]}`)?.stroke;
      const points = stroke && cropRing(x.points, f);
      if (!points) return [];
      const source = { elementId: it.elementId, role: NAMES[x.role] };
      return [{ kind: 'line', points: [...points], closed: x.closed, stroke, source }];
    }),
  );
