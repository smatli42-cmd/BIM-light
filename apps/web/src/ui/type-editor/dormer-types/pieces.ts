// Vikýř v Editoru typů: typy dílů, jejich miniatury a krátké názvy (docs/maketa-editor-typu-ostatni.md 2.7).
import {
  hostRoofType,
  roofLayers,
  type DormerType,
  type Id,
  type Model,
  type Roof,
  type WallLayer,
} from '@bim-light/core';
import { miniature } from '../../layer-picture/index.ts';
import { countText, totalText } from '../layer-types/summary.ts';

/** Typ stěny nebo střechy v kartě. */
export interface PieceType {
  readonly id: Id;
  readonly mark: string;
  readonly name: string;
  readonly note: string;
  readonly thumb: string;
}

const wallLayers = (m: Model, id: Id): readonly WallLayer[] => m.wallTypes[id]?.bands.at(-1)?.layers ?? [];

/** „Tepelná izolace EPS“ → „tepelná izolace EPS“, zkratka na začátku („ŽB“) zůstane. */
const lowerFirst = (name: string): string =>
  /^\p{Lu}\p{Ll}/u.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;

export function wallPiece(m: Model, id: Id): PieceType | null {
  const t = m.wallTypes[id];
  if (!t) return null;
  // Vrstvy jdou zevnitř ven, poslední je venku; vnější povrch řekne, jak čelo vypadá.
  const layers = wallLayers(m, id);
  const outer = m.materials[layers.at(-1)?.materialId ?? '']?.name ?? '';
  return {
    ...{ id, mark: t.mark, name: t.name },
    note: `${countText(layers.length)} · ${totalText(layers, false)}${outer ? ` · vně ${lowerFirst(outer)}` : ''}`,
    thumb: miniature([...layers].reverse(), 'v'),
  };
}

export function roofPiece(m: Model, id: Id): PieceType | null {
  const t = m.roofTypes[id];
  if (!t) return null;
  const layers = roofLayers(m, { typeId: id } as Roof);
  return {
    ...{ id, mark: t.mark, name: t.name },
    note: `${countText(layers.length)} · ${totalText(layers, false)}`,
    thumb: miniature([...layers].reverse(), 'h', 12),
  };
}

const byMark = (a: PieceType, b: PieceType) => a.mark.localeCompare(b.mark, 'cs', { numeric: true });
const all = (ids: readonly Id[], of: (id: Id) => PieceType | null) =>
  ids.flatMap((id) => of(id) ?? []).sort(byMark);
export const wallPieces = (m: Model): PieceType[] => all(Object.keys(m.wallTypes), (id) => wallPiece(m, id));
export const roofPieces = (m: Model): PieceType[] => all(Object.keys(m.roofTypes), (id) => roofPiece(m, id));

const mark = (t: { mark: string; name: string } | undefined) => t?.mark || t?.name || '?';

/** Podtitulek řádku seznamu: „čelo S8 · střecha R2“. */
export const dormerRow = (m: Model, t: DormerType): string =>
  `čelo ${mark(m.wallTypes[t.frontWallTypeId])} · střecha ${t.roofTypeId ? mark(m.roofTypes[t.roofTypeId]) : 'jako hlavní'}`;

export function dormerSums(m: Model, t: DormerType) {
  const roof = t.roofTypeId ? m.roofTypes[t.roofTypeId] : undefined;
  return {
    shape: 'pultový',
    walls: `čelo ${mark(m.wallTypes[t.frontWallTypeId])} · bočnice ${mark(m.wallTypes[t.cheekWallTypeId])}`,
    roof: roof ? `${roof.mark} ${roof.name}` : 'jako hlavní střecha',
    props: `${t.mark} · okna podle typu`,
  };
}

/** Typ střechy po přepnutí na „vlastní typ“: jiný než hlavní střecha, když projekt nějaký má. */
export const ownRoofType = (m: Model, t: DormerType): Id | null => {
  const host = hostRoofType(m, t.id);
  const ids = roofPieces(m).map((r) => r.id);
  return ids.find((id) => id !== host) ?? ids[0] ?? null;
};
