// Dvojklik na označení v popisce (docs/navrh-editor-popisek.md 4, etapa P5): otevře nad popiskou pole a Enter přepíše
// označení PRVKU (label.setMark), ne text popisky. Řádek s vypočteným údajem pole nenabídne. Stejné v půdorysu,
// řezu i pohledu; kde popiska leží, najde plocha.
import {
  annotationState,
  furnitureTagLayout,
  isTagShape,
  liveDraft,
  markUnder,
  openingLabel,
  openingSpots,
  partVisible,
  sectionLabelAt,
  shownTagGraphics,
  spotTarget,
  tagContent,
  viewScale,
  wallLabel,
  type Id,
  type LabelHit,
  type MarkEdit,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import type { SectionDrafts } from './section/drafts.ts';
import type { SectionSpace } from './section/space.ts';
import { draftUnder } from './tools/select/draft-modes.ts';
import { onLabel } from './tools/select/window-tag-mode.ts';
import type { PointerInfo } from './types.ts';

const NEAR_PX = 3;

/** Popiska nábytku (vložená do výkresu) jako zásah; jiná 2D kresba = null. */
function pieceHit(s: Session, id: Id | null, scale: number): LabelHit | null {
  const d = id ? s.model.drafts[id] : undefined;
  if (!d || !isTagShape(d.shape)) return null;
  const { shape } = liveDraft(s.model, d);
  if (!isTagShape(shape) || !shape.link) return null;
  return {
    target: 'furniture',
    elementId: shape.link.elementId,
    type: tagContent(shape).type,
    layout: furnitureTagLayout(shape, scale),
  };
}

/** Popiska okna nebo dveří v půdorysu: u dveří i text v ose. */
function openingHit(s: Session, p: PointerInfo): LabelHit | null {
  const { model: m, view: v } = s;
  for (const o of Object.values(m.openings)) {
    if (o.storeyId !== v.storeyId || o.variant.kind !== 'main') continue;
    for (const spot of openingSpots(m, o)) {
      if (!partVisible(m.display, v, spot)) continue;
      const l = openingLabel(m, o, spot, v.scale);
      if (l && onLabel(l, p.world, s.viewport.px(NEAR_PX)))
        return { target: spotTarget(spot), elementId: o.id, type: l.type, layout: l.layout };
    }
  }
  return null;
}

/** Značka typu stěny v půdorysu. */
function wallHit(s: Session, p: PointerInfo): LabelHit | null {
  const { model: m, view: v } = s;
  for (const t of Object.values(m.wallTags)) {
    if (t.storeyId !== v.storeyId || !shownTagGraphics(m, v, t)) continue;
    if (annotationState(m.display, v, { kind: 'tag' }, t.annotationLayerId).locked) continue;
    const l = wallLabel(m, t, v.scale);
    if (l && onLabel(l, p.world, s.viewport.px(NEAR_PX)))
      return { target: 'wall', elementId: t.wallId, type: l.type, layout: l.layout };
  }
  return null;
}

/** Označení pod kurzorem v půdorysu. */
export function planMarkUnder(s: Session, p: PointerInfo): MarkEdit | null {
  const hit = pieceHit(s, draftUnder(s, p, true), s.view.scale) ?? openingHit(s, p) ?? wallHit(s, p);
  return hit && markUnder(s.model, hit, p.world);
}

/** Označení pod kurzorem v okně řezu nebo pohledu. */
export function sectionMarkUnder(sp: SectionSpace, drafts: SectionDrafts, p: Vec2): MarkEdit | null {
  const { s, sec } = sp;
  if (!sec) return null;
  const own = () => {
    const l = sectionLabelAt(s.model, sp.sectionId, p, sp.px(NEAR_PX));
    return l && !l.locked && { ...l, target: spotTarget(l.spot) };
  };
  const hit = pieceHit(s, drafts.pickAt(p), viewScale(sec)) ?? (own() || null);
  return hit && markUnder(s.model, hit, p);
}

/** Otevře pole s označením; true = dvojklik je vyřízený. */
export function openMarkEdit(
  s: Session,
  e: MarkEdit | null,
  toScreen: (p: Vec2) => Vec2,
  surface?: string,
): boolean {
  if (!e || !flag('popisky-rezy')) return false;
  s.valueEdit = {
    ...(surface && { surface }),
    at: toScreen(e.at),
    value: e.value,
    commit: (text) => {
      const mark = text.trim();
      if (mark !== e.value) s.run('label.setMark', { elementId: e.elementId, mark });
    },
  };
  s.changed();
  return true;
}
