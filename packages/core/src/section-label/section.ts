// Popisky přidané k hotové kresbě řezu a pohledu: nábytek (vložené popisky 2D kresby) až navrch, aby jejich podklad
// zakryl i značky otevírání, a jen u kusu, který je vidět; pak popisky, které kreslí okno, dveře a stěna sama.
import type { Primitive } from '../drawing/primitives.ts';
import { pieceOutline } from '../furniture/piece-outline.ts';
import { isTagShape } from '../furniture/tag.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Section } from '../section/types.ts';
import { drawSectionLabel } from './draw.ts';
import { placeSectionLabels, type LabelScene } from './labels.ts';
import { Sight, type SightInput } from './seen.ts';
import type { SectionLabel } from './types.ts';

export interface LabeledSection {
  readonly primitives: Primitive[];
  readonly labels: readonly SectionLabel[];
  /** Vložené popisky nábytku, které výkres kreslí (kus je vidět). */
  readonly tagIds: ReadonlySet<Id>;
  /** Co je na výkrese vidět. */
  readonly sight: Sight;
}

/** Je kus nábytku na výkrese vidět? Kus, který v projektu není, nejde posoudit – jeho popiska zůstává. */
export function pieceSeen(m: Model, s: Section, id: Id, sight: Sight): boolean {
  if (!m.cabinets?.[id] && !m.items?.[id]) return true;
  const piece = pieceOutline(m, id, { kind: 'section', sectionId: s.id });
  return !!piece && !!sight.part(id, piece.outline);
}

/** Kresba bez popisek nábytku a popisky viditelných kusů. */
function splitTags(m: Model, s: Section, prims: readonly Primitive[], sight: Sight) {
  const shown = new Map<Id, boolean>();
  const rest: Primitive[] = [];
  const tags: Primitive[] = [];
  for (const p of prims) {
    const d = p.source.elementId ? m.drafts[p.source.elementId] : undefined;
    if (!d || !isTagShape(d.shape)) {
      rest.push(p);
      continue;
    }
    const id = d.shape.link?.elementId as Id;
    const show = shown.get(id) ?? pieceSeen(m, s, id, sight);
    shown.set(id, show);
    if (show) tags.push(p);
  }
  return { rest, tags };
}

export function withSectionLabels(
  m: Model,
  s: Section,
  c: Pick<LabelScene, 'els' | 'frame'> & Omit<SightInput, 'prims'>,
  prims: readonly Primitive[],
): LabeledSection {
  const { els, frame, ...input } = c;
  const sight = new Sight({ ...input, prims });
  const { rest, tags } = splitTags(m, s, prims, sight);
  const drawn = [...rest, ...tags];
  const tagIds = new Set(tags.flatMap((p) => p.source.elementId ?? []));
  const labels = placeSectionLabels(m, s, { els, frame, prims: drawn, sight });
  return {
    primitives: [...drawn, ...labels.flatMap((l) => drawSectionLabel(m, s, l))],
    labels,
    tagIds,
    sight,
  };
}
