// Popisky půdorysu základů (návrh 3.10, maketa V1) jsou vložené popisky 2D kresby navázané na základ: kde na základu
// začíná odkazová čára a jaký má základ obrys. Kreslí se jen v půdorysu základů.
import type { DraftItem, LabelLink } from '../drafting/types.ts';
import { offsetPath, pointAt, tessellate, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { composeLines } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import type { PieceOutline } from '../label/leader.ts';
import { defaultLabelType } from '../label/registry.ts';
import { paperShape } from '../label/shape.ts';
import { spotTarget, type FootingSpot } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { solvedFooting, type FootingSolved } from './foundation.ts';
import { padExtent, padRect } from './pads.ts';
import { boxAt, type Size } from './plan-notes.ts';
import { stripEdges } from './plan-steps.ts';

export const isFootingLink = (l: Pick<LabelLink, 'spot'> | undefined): boolean =>
  !!l?.spot && spotTarget(l.spot) === 'footing';

/** Popiska základu patří jen do půdorysu základů, ostatní 2D kresba do běžného. */
export const isFootingLabel = (d: DraftItem): boolean =>
  d.shape.kind === 'label' && isFootingLink(d.shape.link);

/** Kde mezi osou a krajem pasu leží tečka popisu – vedle zemnicího pásku, který vede v ose. */
const BESIDE_AXIS = 0.6;

/** Čáry po délce pasu ve vzdálenosti `o` od jeho osy (mm, doleva kladně). */
const along = (s: FootingSolved, o: number): Path => offsetPath(s.axis, o);

/** Místo tečky na základu: popis vedle osy na vnější straně, výšky a pásek na ose, u patky střed. */
export function footingTip(s: FootingSolved, link: Pick<LabelLink, 'spot' | 'along'>): Vec2 {
  if (s.pad) return s.pad.at;
  const [lo, hi] = stripEdges(s);
  const beside = link.spot === 'footing' ? ((s.outward * (hi - lo)) / 2) * BESIDE_AXIS : 0;
  return pointAt(along(s, beside), link.along ?? 0.5);
}

/** Obrys základu a místo odkazové čáry; null = základ neexistuje. */
export function footingLabelOutline(m: Model, link: LabelLink): PieceOutline | null {
  const s = solvedFooting(m, link.elementId);
  if (!s) return null;
  const center = footingTip(s, link);
  if (s.pad) {
    const { width, length } = padExtent(s.pad);
    return { outline: padRect(s.pad.at, s.pad.angle, width, length), center };
  }
  const [lo, hi] = stripEdges(s);
  const half = (hi - lo) / 2;
  return { outline: [...tessellate(along(s, half)), ...tessellate(along(s, -half)).reverse()], center };
}

/** Půl šířky a výšky nové popisky výchozího typu (mm modelu), s malou mezerou kolem. */
export function footingLabelSize(m: Model, link: { elementId: Id; spot: FootingSpot }, scale: number): Size {
  const type = defaultLabelType(m.display, link.spot);
  const lines = composeLines(type, labelValues(m, 'footing', link.elementId) ?? {});
  const pts = paperShape(type, lines).areas.flat();
  const reach = (v: readonly number[]) => (Math.max(1, ...v.map(Math.abs)) + 0.8) * scale;
  return { w: reach(pts.map((p) => p.x)), h: reach(pts.map((p) => p.y)) };
}

export interface PlacedFootingLabel {
  readonly link: LabelLink;
  readonly box: readonly Vec2[];
}

/** Popisky základů, které podlaží už má, a plocha, kterou na výkrese zabírají. */
export const footingLabelsOn = (m: Model, storeyId: Id, scale: number): PlacedFootingLabel[] =>
  Object.values(m.drafts).flatMap((d): PlacedFootingLabel[] => {
    const s = d.shape;
    if (!isFootingLabel(d) || s.kind !== 'label' || !s.link?.spot) return [];
    if (d.owner.kind !== 'storey' || d.owner.storeyId !== storeyId) return [];
    const spot = s.link.spot as FootingSpot;
    return [{ link: s.link, box: boxAt(s.elbow, footingLabelSize(m, { ...s.link, spot }, scale)) }];
  });
