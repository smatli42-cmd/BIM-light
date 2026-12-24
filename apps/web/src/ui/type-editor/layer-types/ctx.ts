// Společný základ sekcí stěny, desky a střechy v Editoru typů (docs/maketa-editor-typu-ostatni.md 2.1–2.3): který typ
// a která skladba se upravuje, vybraná vrstva a zápis příkazem jádra (základ 6).
import type { Composition, Id, Model, RoofType, SlabType, WallLayer, WallType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { ROOFS_TAB, SLABS_TAB } from '../type-kinds.ts';

/** Druh typu = předpona jeho příkazů. */
export type LayerKind = 'wallType' | 'slabType' | 'roofType';
export type LayerType = WallType | SlabType | RoofType;

/** Hodnota s.typeEditor, když druh nemá žádný typ (stěna má v projektu vždy aspoň jeden). */
export const EMPTY_TAB: Readonly<Record<LayerKind, string>> = {
  wallType: '',
  slabType: SLABS_TAB,
  roofType: ROOFS_TAB,
};

export interface TypeRef {
  readonly kind: LayerKind;
  readonly id: Id;
  /** Výškový pás typu stěny (0 = spodní); jiné druhy vždy 0. */
  readonly band: number;
}

export interface LayerCtx extends TypeRef {
  readonly s: Session;
  readonly m: Model;
  readonly c: Composition;
  readonly layers: readonly WallLayer[];
  /** Vybraná vrstva (pořadí v datech), její podrobnosti jsou rozbalené. */
  readonly selected: number | null;
  readonly select: (index: number | null) => void;
  readonly setBand: (band: number) => void;
  /** Hodnota právě psaná do kóty v náhledu – pole vpravo se mění zároveň. */
  readonly typed: (id: string) => number | undefined;
  /** Příkaz typu; `false` = jádro ho odmítlo (hlášku ukáže okno). */
  readonly run: (name: string, params?: object) => boolean;
}

export const typesOf = (m: Model, kind: LayerKind): Readonly<Record<Id, LayerType>> =>
  kind === 'wallType' ? m.wallTypes : kind === 'slabType' ? m.slabTypes : m.roofTypes;

/** Skladba typu (u stěny zvoleného pásu). */
export function compositionOf(m: Model, r: TypeRef): Composition | undefined {
  const id =
    r.kind === 'wallType'
      ? m.wallTypes[r.id]?.bands[r.band]?.compositionId
      : (m.slabTypes[r.id] ?? m.roofTypes[r.id])?.compositionId;
  return id === undefined ? undefined : m.compositions[id];
}

const USE = { wallType: 'wall', slabType: 'slab', roofType: 'roof' } as const;

/** Skladby na výběr pro druh typu (i právě použitá). */
export const compositionOptions = (c: LayerCtx, current: Id): (readonly [Id, string])[] =>
  Object.values(c.m.compositions)
    .filter((x) => x.use[USE[c.kind]] || x.id === current)
    .sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true }))
    .map((x) => [x.id, x.name] as const);

/** Parametry příkazu nad vrstvami typu: stěna potřebuje i pás. */
export const layerTarget = (r: TypeRef): object =>
  r.kind === 'wallType' ? { typeId: r.id, bandIndex: r.band } : { typeId: r.id };

/** Příkaz nad vrstvami skladby (updateLayer, addLayer, …). */
export const runLayer = (c: LayerCtx, name: string, params: object): boolean =>
  c.s.run(`${c.kind}.${name}`, { ...layerTarget(c), ...params }).ok;

export const updateLayer = (c: LayerCtx, layerIndex: number, patch: object): boolean =>
  runLayer(c, 'updateLayer', { layerIndex, ...patch });

/** Nosná (nejtlustší) vrstva jádra; −1 = skladba jádro nemá. */
export const coreIndex = (layers: readonly WallLayer[]): number =>
  layers.reduce(
    (best, l, i) =>
      l.function === 'core' && (best < 0 || l.thickness > (layers[best]?.thickness ?? 0)) ? i : best,
    -1,
  );
