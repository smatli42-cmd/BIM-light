// Kresba značky stěny (plán stěn Z8, od P4 editoru popisek z typu popisky): obsah, tvar a velikost má typ (label/),
// místo u stěny label.ts, pero a barvu funkce grafiky (základy 11, 32).
import type { Primitive } from '../drawing/primitives.ts';
import { drawLabel } from '../label/draw.ts';
import { leaderMarks } from '../label/marks.ts';
import { labelTypeFor } from '../label/registry.ts';
import type { LabelType } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';
import { resolveGraphics, type GraphicsResult } from '../style/graphics.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { annotationState } from '../view/effective.ts';
import type { View } from '../view/types.ts';
import type { WallLabel } from './label.ts';
import type { WallTag } from './types.ts';

/** Fakta o značce pro funkci grafiky (anotace kategorie „label“); vlastní pero jí dá typ popisky. */
export function tagFacts(m: Model, t: WallTag, trial?: LabelType): ElementFacts {
  const type = trial ?? labelTypeFor(m.display, 'wall', t.typeId).type;
  return {
    id: t.id,
    category: 'label',
    discipline: '',
    status: '',
    variant: 'main',
    typeId: '',
    materialIds: [],
    layer: { kind: 'tag' },
    annotationLayerId: t.annotationLayerId,
    ...(type.pen !== null && {
      ownDefault: { projectionPen: type.pen },
      ownDefaultSource: `typ popisky ${type.name}`,
    }),
  };
}

/** Čára a barva značky z položky kresby `tag.wall`; null = skrytá. */
export function tagEffect(g: GraphicsResult): ResolvedEffect | null {
  const st = g.item('tag.wall')?.stroke;
  return st ? { ...g.effect, projectionPen: st.pen, lineColor: st.color, lineType: st.lineType } : null;
}

/** Vzhled značky v pohledu; null = skrytá (skupina anotací, styl nebo přepis). Platí pro kresbu i klik. */
export function shownTagGraphics(m: Model, view: View, t: WallTag): ResolvedEffect | null {
  if (!annotationState(m.display, view, { kind: 'tag' }, t.annotationLayerId).visible) return null;
  return tagEffect(resolveGraphics(m.display, view, tagFacts(m, t)));
}

const ROLES: Readonly<Record<string, string>> = { 'kolečko popisky': 'kroužek značky', text: 'značka typu' };

/** Role značky; zarovnání na střed je výchozí a v kresbě se neuvádí. */
function asTag(p: Primitive): Primitive {
  const named = { ...p, source: { ...p.source, role: ROLES[p.source.role] ?? p.source.role } };
  if (named.kind !== 'text' || named.align !== 'center') return named;
  const { align: _default, ...rest } = named;
  return rest;
}

export function wallLabelPrims(id: string, l: WallLabel, scale: number, g: ResolvedEffect): Primitive[] {
  const source = { elementId: id, role: 'značka typu' };
  const prims = drawLabel(l.type, l.layout, {
    stroke: { pen: g.projectionPen, color: g.lineColor, lineType: g.lineType },
    source,
    text: TEXT_DEFAULTS,
    marks: leaderMarks(scale),
  });
  // Typ bez výplně: tvar smí vyplnit styl (grafika kategorie Popisky).
  const ring = l.layout.outline;
  const styled: Primitive[] =
    l.type.shape.fill === null && g.fillColor && ring
      ? [
          {
            kind: 'fill',
            polygon: [...ring],
            color: g.fillColor,
            transparency: 0,
            source: { ...source, role: 'výplň značky' },
          },
        ]
      : [];
  return [...styled, ...prims.map(asTag)];
}
