// Popiska nábytku (zadání uživatele 2026-12-22, STAV-interier „Popiska nábytku v kolečku“ a „Editor popisek“): tvar
// 2D kresby `label` s vazbou na kus. Obsah, tvar a velikost má typ popisky (label/), tady je jen spojení: živý obsah
// (label.ts), obrys kusu (piece-outline.ts) a rozvržení v měřítku výkresu.
import type { DraftShape } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { BUILTIN_DEFAULTS, builtinLabelType } from '../label/builtin.ts';
import { storedLines, type LabelLine } from '../label/compose.ts';
import { layoutLabel, type LabelLayout } from '../label/layout.ts';
import type { PieceOutline } from '../label/leader.ts';
import type { LabelType } from '../label/types.ts';
import { pointInPolygon } from '../selection/pick.ts';

export type { PieceOutline } from '../label/leader.ts';

/** Obsah popisky: typ, složené řádky a obrys kusu v souřadnicích výkresu (null = kus tu není). */
export interface TagContent {
  readonly type: LabelType;
  readonly lines: readonly LabelLine[];
  readonly piece: PieceOutline | null;
}

export type LabelShape = Extract<DraftShape, { kind: 'label' }>;
/** Popiska nábytku; `tag` = živý obsah (jen v paměti, do modelu se neukládá – label.ts). */
export type TagShape = LabelShape & { readonly tag?: TagContent };

export const isTagShape = (s: DraftShape): s is TagShape => s.kind === 'label' && !!s.link;

/** Obsah bez modelu: uložený text ve vestavěném typu. */
function storedContent(s: TagShape): TagContent {
  const type = builtinLabelType(BUILTIN_DEFAULTS[s.link?.spot ?? 'furniture']) as LabelType;
  return { type, lines: storedLines(type, s.text), piece: null };
}

export const tagContent = (s: TagShape): TagContent => s.tag ?? storedContent(s);

/** Bod leží mimo obrys kusu (kam patří nová popiska po kliknutí). */
export const tagOutside = (p: Vec2, piece: PieceOutline | null): boolean =>
  !!piece && piece.outline.length > 2 && !pointInPolygon(p, piece.outline);

/** Rozvržení popisky v mm výkresu: `elbow` = střed popisky. */
export const furnitureTagLayout = (s: TagShape, scale: number): LabelLayout =>
  layoutLabel({ ...tagContent(s), at: s.elbow, leader: s.leader }, scale);
