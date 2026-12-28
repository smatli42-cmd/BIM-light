// Popisky, které v řezu a pohledu kreslí sám prvek (docs/navrh-editor-popisek.md, etapa P5): okno, dveře a řezaná
// stěna. Obsah, tvar a velikost má stejný typ popisky jako v půdorysu, tady je jen místo na výkrese (u, z).
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { LabelLine } from '../label/compose.ts';
import type { LabelLayout } from '../label/layout.ts';
import type { PieceOutline } from '../label/leader.ts';
import type { FootingSpot, LabelSpot, LabelType } from '../label/types.ts';

/** Místa popisek, které umí nakreslit řez a pohled; nábytek, zařizovací předmět a základ ji mají vloženou (2D kresba). */
export type SectionSpot = Exclude<LabelSpot, 'furniture' | 'fixture' | FootingSpot>;

/** Položka kresby stylu, která popisku v řezu a pohledu zapíná (výchozí vypnuté). */
export const SECTION_SPOT_ITEM = {
  'window.tag': 'window.viewTag',
  'door.label': 'door.viewLabel',
  'door.tag': 'door.viewTag',
  wall: 'wall.sectionTag',
} as const satisfies Readonly<Record<SectionSpot, string>>;

/** Posunuté popisky jednoho výkresu: prvek → místo → posun od středu prvku (mm výkresu). */
export type LabelOffsets = Readonly<Record<Id, Readonly<Partial<Record<SectionSpot, Vec2>>>>>;

export interface SectionLabel {
  /** Okno, dveře, nebo stěna. */
  readonly elementId: Id;
  readonly spot: SectionSpot;
  readonly type: LabelType;
  /** Odkud typ je: vlastní prvku, nebo výchozí projektu. */
  readonly from: 'own' | 'default';
  readonly lines: readonly LabelLine[];
  /** Střed popisky na výkrese. */
  readonly at: Vec2;
  /** Střed celého prvku na výkrese; od něj se měří posun. */
  readonly anchor: Vec2;
  /** Popisku někdo posunul (label.move). */
  readonly moved: boolean;
  /** Značka stěny v zamčené skupině anotací: kreslí se, myší ji chytit nejde (jako v půdorysu). */
  readonly locked: boolean;
  /** Odkazová čára po odtažení: vlastní volba prvku; chybí = podle typu. */
  readonly leader?: boolean | undefined;
  readonly layout: LabelLayout;
  readonly piece: PieceOutline;
}
