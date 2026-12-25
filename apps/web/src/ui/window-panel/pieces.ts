// Vybraná okna, dveře a střešní okna pro info panel (docs/maketa-editor-typu.md, pravidlo 7): hodnoty kusu, jejich
// společná hodnota a typ, jak ho kus skutečně ukazuje (parapet, zateplení a zrcadlení kusu).
import {
  handOf,
  openingSillHeight,
  openingWarnings,
  tagOf,
  windowTypeInstanceIds,
  type Id,
  type Model,
  type Opening,
  type RevealWrap,
  type SlabOpening,
  type Status,
  type WindowType,
} from '@bim-light/core';
import type { WindowKind } from '@bim-light/core';
import { groupUi, selectedGroups } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import { mm } from '../field-picture/drawing.ts';
import { showsSelection } from '../infobox/InfoContent.tsx';
import { seenOutside } from '../window-picture/parts.ts';

/** Údaje střešního okna z dotazu roofWindow.list. */
export interface RoofData {
  readonly id: Id;
  readonly sill: number;
  readonly head: number;
  readonly slope: number;
  readonly anchor: 'height' | 'plan';
  readonly inRafterBay: boolean;
  readonly warnings: readonly string[];
}

export interface Piece {
  readonly id: Id;
  readonly type: WindowType;
  readonly mirror: boolean;
  /** Parapet (u střešního okna spodní hrana rámu) nad podlahou, mm. */
  readonly sill: number;
  /** Zateplení přes rám jen u tohoto kusu; null = podle typu. */
  readonly overlap: number | null;
  /** Napojení vrstev v ostění a tloušťka zateplení jen u tohoto kusu; null = podle typu. */
  readonly wraps: Readonly<Record<'exterior' | 'interior', RevealWrap | null>>;
  readonly insulationReveal: number | null;
  /** Zateplení nahoře jen u tohoto kusu; null = podle typu. */
  readonly overlapTop: number | null;
  readonly insulationRevealTop: number | null;
  readonly status: Status;
  readonly tag: string;
  readonly warnings: readonly string[];
  readonly opening: Opening | null;
  readonly roof: RoofData | null;
}

const tenth = (v: number) => Math.round(v * 10) / 10;

function wallPiece(m: Model, o: Opening): Piece[] {
  const type = o.fill && m.windowTypes[o.fill.typeId];
  if (!o.fill || !type) return [];
  return [
    {
      id: o.id,
      type,
      mirror: o.fill.mirror,
      sill: tenth(openingSillHeight(m, o)),
      overlap: o.fill.insulationOverlap ?? null,
      wraps: {
        exterior: o.fill.revealWrap?.exterior ?? null,
        interior: o.fill.revealWrap?.interior ?? null,
      },
      insulationReveal: o.fill.insulationReveal ?? null,
      overlapTop: o.fill.insulationOverlapTop ?? null,
      insulationRevealTop: o.fill.insulationRevealTop ?? null,
      status: o.status,
      tag: tagOf(m, o) ?? '',
      warnings: openingWarnings(m, o),
      opening: o,
      roof: null,
    },
  ];
}

function roofPiece(m: Model, o: SlabOpening, rows: readonly RoofData[]): Piece[] {
  const type = o.fill && m.windowTypes[o.fill.typeId];
  const roof = rows.find((r) => r.id === o.id);
  if (!o.fill || !type || !roof) return [];
  return [
    {
      id: o.id,
      type,
      mirror: o.fill.mirror,
      sill: roof.sill,
      overlap: null,
      wraps: { exterior: null, interior: null },
      insulationReveal: null,
      overlapTop: null,
      insulationRevealTop: null,
      status: o.status,
      tag: o.fill.tag ?? '',
      warnings: roof.warnings,
      opening: null,
      roof,
    },
  ];
}

function roofRows(s: Session): readonly RoofData[] {
  const q = s.editor.query('roofWindow.list', {});
  return q.ok ? (q.data as RoofData[]) : [];
}

/** Vybrané kusy, když výběr tvoří jen okna a dveře ve stěně, nebo jen střešní okna; jinak null. */
export function selectedPieces(s: Session): Piece[] | null {
  const { openings, slabOpenings } = s.selection;
  const count = openings.length || slabOpenings.length;
  if (!count || count !== s.selection.ids().length) return null;
  if (groupUi(s).edit || selectedGroups(s).length) return null;
  const m = s.model;
  const found = openings.length
    ? openings.flatMap((id) => (m.openings[id] ? wallPiece(m, m.openings[id]) : []))
    : slabOpenings.flatMap((id) => (m.slabOpenings[id] ? roofPiece(m, m.slabOpenings[id], roofRows(s)) : []));
  return found.length === count ? found : null;
}

export type NewKind = WindowKind | 'roof';

/** Co panel ukáže: vkládaný druh, vybrané kusy, nebo null = společný info box. */
export function windowPanelMode(s: Session): NewKind | Piece[] | null {
  const { id } = s.tool;
  if (id === 'window' || id === 'door') return id;
  if (id === 'roofWindow') return 'roof';
  return showsSelection(s) ? selectedPieces(s) : null;
}

/** Společná hodnota, nebo null (kusy se liší). */
export function common<T>(values: readonly T[]): T | null {
  const [first] = values;
  return first !== undefined && values.every((v) => v === first) ? first : null;
}

export type Hand = 'left' | 'right';

/** Levé / pravé; u typu, kde se strana nedá říct (dvoukřídlé), jen jestli je kus zrcadlený. */
export function handSide(p: Pick<Piece, 'type' | 'mirror'>): Hand {
  const h = handOf(p.type, p);
  return h ? (h === 'L' ? 'left' : 'right') : p.mirror ? 'right' : 'left';
}
export const hasHand = (p: Pick<Piece, 'type'>): boolean => handOf(p.type, { mirror: false }) !== '';

/** Slova dlaždic a souhrnu podle toho, jestli mají všechny kusy stranu. */
export const handNames = (list: readonly Pick<Piece, 'type'>[]): Readonly<Record<Hand, string>> =>
  list.every(hasHand) ? { left: 'levé', right: 'pravé' } : { left: 'jako typ', right: 'zrcadlově' };

/** Typ, jak ho kus ukazuje v obrázku: jeho parapet, zateplení, zrcadlení a rozepsané hodnoty polí. */
export function shownType(
  t: WindowType,
  p: {
    readonly sill: number | null;
    readonly overlap: number | null;
    readonly mirror: boolean;
    readonly insulationReveal?: number | null;
    readonly overlapTop?: number | null;
    readonly insulationRevealTop?: number | null;
    readonly wrapExterior?: RevealWrap | null;
  },
  drafts: Drafts,
): WindowType {
  const seen = p.mirror ? seenOutside(t) : t;
  const sill = drafts['window-sill'] ?? p.sill ?? t.sill;
  const overlap = drafts['window-insulation-overlap'] ?? p.overlap ?? t.insulationOverlap;
  const overlapTop = drafts['window-insulation-overlap-top'] ?? p.overlapTop ?? t.insulationOverlapTop;
  const thickTop = drafts['window-insulation-reveal-top'] ?? p.insulationRevealTop ?? t.insulationRevealTop;
  return {
    ...seen,
    sill: Math.max(0, sill),
    ...(overlap === undefined ? {} : { insulationOverlap: overlap }),
    ...(overlapTop === undefined ? {} : { insulationOverlapTop: overlapTop }),
    ...(thickTop === undefined ? {} : { insulationRevealTop: thickTop }),
    insulationReveal: drafts['window-insulation-reveal'] ?? p.insulationReveal ?? t.insulationReveal ?? 0,
    ...(p.wrapExterior ? { revealWrap: { ...t.revealWrap, exterior: p.wrapExterior } } : {}),
  };
}

/** Rozměr do hlavy: střešní okno rámem (podle kódu), ostatní otvorem. */
export function sizeText(t: WindowType): string {
  const less = t.roof ? 2 * t.joint : 0;
  return `${mm(t.width - less)} × ${mm(t.height - less)}`;
}

/** Podtitulek hlavy: název typu, rozměr a u střešního okna kód velikosti. */
export const typeLine = (t: WindowType): string =>
  [t.name, sizeText(t), t.roof?.code].filter(Boolean).join(' · ');

const FORMS = {
  window: ['Okno', 'okna', 'oken'],
  door: ['Dveře', 'dveře', 'dveří'],
  roof: ['Střešní okno', 'střešní okna', 'střešních oken'],
  mixed: ['Okna a dveře', 'okna a dveře', 'oken a dveří'],
} as const;
export type KindName = keyof typeof FORMS;

export const kindOf = (t: WindowType): NewKind => (t.roof ? 'roof' : t.kind);

/** „Okno O2“, „3 okna“, „5 dveří“. */
export function titleOf(list: readonly Piece[]): string {
  const [first] = list;
  const names = FORMS[common(list.map((p) => kindOf(p.type))) ?? 'mixed'];
  const n = list.length;
  if (n === 1) return `${names[0]} ${first?.type.mark ?? ''}`;
  return `${n} ${n < 5 ? names[1] : names[2]}`;
}

/** Zastoupené typy s počty kusů, nejčastější první. */
export function typeCounts(list: readonly Piece[]): { type: WindowType; count: number }[] {
  const by = new Map<Id, { type: WindowType; count: number }>();
  for (const { type } of list) {
    const row = by.get(type.id) ?? { type, count: 0 };
    row.count += 1;
    by.set(type.id, row);
  }
  return [...by.values()].sort((a, b) => b.count - a.count);
}

export const piecesText = (n: number): string => `${n} ${n === 1 ? 'kus' : n < 5 ? 'kusy' : 'kusů'}`;
export const instanceCount = (m: Model, typeId: Id): number => windowTypeInstanceIds(m, typeId).length;
