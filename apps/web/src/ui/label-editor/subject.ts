// Kus, na kterém okno editoru popisek ukazuje typ: nábytek, okno nebo dveře. Výběr kusů, pohled a měřítko,
// předloha s hodnotami polí a popiska na zkoušku – jedno místo pro náhled i pro vlastnosti typu.
import {
  allFurnitureFacts,
  defaultSpotsOf,
  homeSpot,
  LABEL_TARGET_DEFS,
  labelSubject,
  labelTypeUsage,
  labelValues,
  openingLabelSample,
  openingLabelSubject,
  openingLabelView,
  ownerScale,
  sampleLabel,
  SAMPLE_SUBJECT,
  type Id,
  type LabelSample,
  type LabelSubject,
  type LabelTarget,
  type LabelType,
  type Model,
  type OpeningLabelSubject,
  type OpeningSpot,
  type Vec2,
  type View,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { IconName } from '../icons/paths.ts';
import { labelUi } from './state.ts';

export interface PreviewPiece {
  readonly id: Id;
  /** „A01 Šatní skříň · 1800 × 600“, „O01 Okno · 1500 × 1500“. */
  readonly text: string;
  readonly mark: string;
  readonly storeyId: Id;
  readonly roomId: Id | null;
  readonly icon: IconName;
}

const r = Math.round;
export const SAMPLE_TEXT: Readonly<Record<LabelTarget, string>> = {
  furniture: 'Vzorová skříň · 1800 × 600',
  window: 'Vzorové okno · 1500 × 1500',
  door: 'Vzorové dveře · 800 × 1970',
};
export const TARGET_ICON: Readonly<Record<LabelTarget, IconName>> = {
  furniture: 'cabinet',
  window: 'rect',
  door: 'rect',
};
/** Hodnota výběru „vzorový kus“ (pro každý druh zvlášť). */
export const sampleKey = (t: LabelTarget): string => `sample:${t}`;

const furniture = (m: Model): PreviewPiece[] =>
  allFurnitureFacts(m).map((f) => ({
    id: f.id,
    text: `${f.mark} ${f.name} · ${r(f.width)} × ${r(f.depth)}`,
    mark: f.mark,
    storeyId: f.storeyId,
    roomId: f.roomId ?? null,
    icon: f.kind === 'item' ? 'item' : 'cabinet',
  }));

const openings = (m: Model, target: 'window' | 'door'): PreviewPiece[] =>
  Object.values(m.openings).flatMap((o): PreviewPiece[] => {
    const v = labelValues(m, target, o.id);
    if (!v || o.variant.kind !== 'main') return [];
    const mark = String(v['tag'] ?? '');
    const width = target === 'door' ? v['passage'] : v['width'];
    const name = target === 'door' ? 'Dveře' : 'Okno';
    const text = `${mark} ${name} · ${r(Number(width))} × ${r(Number(v['height']))}`;
    return [{ id: o.id, text, mark, storeyId: o.storeyId, roomId: null, icon: TARGET_ICON[target] }];
  });

const allPieces = (m: Model, t: LabelTarget) => (t === 'furniture' ? furniture(m) : openings(m, t));

/** Kusy do výběru: stejné skříně (stejné označení i rozměry) jen jednou. */
export function piecesFor(m: Model, target: LabelTarget): PreviewPiece[] {
  const seen = new Map<string, PreviewPiece>();
  for (const p of allPieces(m, target)) if (!seen.has(p.text)) seen.set(p.text, p);
  return [...seen.values()].sort((a, b) => a.mark.localeCompare(b.mark, 'cs', { numeric: true }));
}

/** Kus v náhledu: vybraný, jinak první podle označení; null = vzorový. */
export function previewPiece(s: Session, target: LabelTarget): PreviewPiece | null {
  const { pieceId } = labelUi(s);
  if (pieceId === sampleKey(target)) return null;
  return allPieces(s.model, target).find((f) => f.id === pieceId) ?? piecesFor(s.model, target)[0] ?? null;
}

const viewOf = (m: Model, storeyId: Id | undefined): View | undefined => {
  const all = Object.values(m.views);
  return all.find((v) => v.storeyId === storeyId) ?? all[0];
};

/** Popiska jen v ose dveří: posunout nejde a odkazovou čáru nemá. */
export function axisOnly(m: Model, t: LabelType): boolean {
  if (t.target !== 'door' || homeSpot(m.display, t) !== 'door.label') return false;
  if (defaultSpotsOf(m.display, t).includes('door.tag')) return false;
  return !labelTypeUsage(m, t.id).openings.some((o) => o.spot === 'door.tag');
}

export interface PreviewOn {
  readonly piece: PreviewPiece | null;
  readonly subject: LabelSubject;
  /** Otvor a místo popisky u něj; null = nábytek. */
  readonly opening: { readonly subject: OpeningLabelSubject; readonly spot: OpeningSpot } | null;
  /** Projekt a pohled s okolím kusu (vzorové okno má vlastní malý projekt). */
  readonly at: { readonly model: Model; readonly view: View } | null;
  readonly view: View | null;
  /** Měřítko výkresu, na kterém se typ ukazuje. */
  readonly scale: number;
  /** „mimo skříň“. */
  readonly noun: string;
}

const NOUN = { window: 'okno', door: 'dveře' } as const;

export function previewOn(s: Session, type: LabelType): PreviewOn {
  const m = s.model;
  const piece = previewPiece(s, type.target);
  const view = viewOf(m, piece?.storeyId) ?? null;
  const scale = view ? ownerScale(m, { kind: 'storey', storeyId: view.storeyId }) : 50;
  const base = { piece, view, scale };
  if (type.target === 'furniture') {
    const subject = (piece && labelSubject(m, piece.id)) ?? SAMPLE_SUBJECT;
    const noun = piece?.icon === 'item' ? 'předmět' : 'skříň';
    return { ...base, subject, opening: null, at: view && { model: m, view }, noun };
  }
  const subject = openingLabelSubject(m, type.target, piece?.id ?? null);
  const spot = homeSpot(m.display, type) as OpeningSpot;
  const at = view && openingLabelView(m, subject, view);
  return { ...base, subject, opening: { subject, spot }, at, noun: NOUN[type.target] };
}

/** Popiska typu na kusu, posunutá o `offset` mm na papíře. */
export function sampleOn(m: Model, on: PreviewOn, type: LabelType, offset: Vec2): LabelSample | null {
  const { view, scale, opening } = on;
  if (!view) return null;
  const o = { type, offset: { x: offset.x * scale, y: offset.y * scale }, scale };
  return opening
    ? openingLabelSample(m, view, { ...o, ...opening })
    : sampleLabel(m, view, { ...o, subject: on.subject });
}

/** Pero obrysu, které dá styl výkresu (nabídka „podle stylu – pero 2“). */
export const stylePen = (s: Session, on: PreviewOn, type: LabelType): number =>
  sampleOn(s.model, on, { ...type, pen: null }, { x: 0, y: 0 })?.pen ?? 2;

/** Označení kusu v náhledu („U O01 je pole prázdné…“). */
export const markOf = (target: LabelTarget, subject: LabelSubject): string =>
  String(subject.values[LABEL_TARGET_DEFS[target].mark] ?? '');
