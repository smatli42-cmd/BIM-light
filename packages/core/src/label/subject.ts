// Koho popiska popisuje a dá se v ní přepsat označení? (docs/navrh-editor-popisek.md 4: dvojklik na označení přepíše
// označení prvku; vypočtený údaj se nepřepisuje.) Jedno pravidlo pro všechny výkresy.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { LABEL_TARGET_DEFS, labelValues } from './fields.ts';
import type { LabelLayout, LabelText } from './layout.ts';
import type { LabelTarget, LabelType } from './types.ts';

/** Prvek popisky podle jejího id (popiska nábytku, značka stěny); null = popiska prvku to není. */
export function labeledElement(m: Model, labelId: Id): Id | null {
  const d = m.drafts[labelId];
  if (d) return d.shape.kind === 'label' ? (d.shape.link?.elementId ?? null) : null;
  return m.wallTags[labelId]?.wallId ?? null;
}

/** Označení k přepsání a místo jeho řádku na výkrese. */
export interface MarkEdit {
  readonly elementId: Id;
  readonly value: string;
  readonly at: Vec2;
}

/** Vzdálenost bodu od řádku napříč směrem čtení. */
const across = (t: LabelText, p: Vec2) =>
  Math.abs(-(p.x - t.at.x) * Math.sin(t.angle) + (p.y - t.at.y) * Math.cos(t.angle));

/** Popiska, do které se kliklo. */
export interface LabelHit {
  readonly target: LabelTarget;
  readonly elementId: Id;
  readonly type: LabelType;
  readonly layout: LabelLayout;
}

/** Řádek popisky pod bodem, když v něm stojí označení; null = vypočtený údaj, nebo prvek není. */
export function markUnder(m: Model, l: LabelHit, p: Vec2): MarkEdit | null {
  const line = [...l.layout.texts].sort((a, b) => across(a, p) - across(b, p))[0];
  const values = labelValues(m, l.target, l.elementId);
  if (!line || !values) return null;
  const { mark } = LABEL_TARGET_DEFS[l.target];
  const parts = l.type.rows[line.row]?.parts ?? [];
  if (!parts.some((x) => 'field' in x && x.field === mark)) return null;
  return { elementId: l.elementId, value: String(values[mark] ?? ''), at: line.at };
}
