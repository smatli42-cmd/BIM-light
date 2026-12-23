// Ohýbané desky skříně (atyp A3d, navrh-atyp-a3d kap. 4, STAV-nabytek-atyp A3d Rozhodl Code 1–3): svislý pás
// po dráze v půdorysu, kusy v tečných bodech (rovné z desky role, oblouky z materiálu ohybu), mez poloměru jen
// hláškou. Přidat, upravit, smazat – každé jeden krok Zpět; smazání vezme i lamely na desce.
import {
  BEND_KINDS,
  BEND_MATERIAL_KEYS,
  BENT_FACES,
  bentPieces,
  nextBentId,
  type BendKind,
  type BentBoard,
  type BentFace,
} from '../../cabinet/bent-board.ts';
import { cabinetBox } from '../../cabinet/frame.ts';
import { roleThickness } from '../../cabinet/roles.ts';
import { withStored } from '../../cabinet/stored-path.ts';
import { BOARD_ROLES, type BoardRole, type Cabinet } from '../../cabinet/types.ts';
import type { IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { BENT_PATH_FIELDS, bentPathOf, type BentPathIn } from './bent-path.ts';
import { cabinetOf, checkMaterial, ensureMaterial, GROUP, putCabinet } from './shared.ts';

const MAT: JsonSchema = { oneOf: [S.id, { type: 'null' }], description: 'materiál, null = podle role' };

const FIELDS: Record<string, JsonSchema> = {
  ...BENT_PATH_FIELDS,
  name: { type: 'string', description: 'název (výchozí „ohýbaná deska“)' },
  role: S.enumOf(BOARD_ROLES, 'role rovných kusů pro materiál a dekor (výchozí panel = obkladová deska)'),
  z: S.number('spodek pásu od spodku skříně (mm), výchozí 0'),
  height: S.number('výška pásu (mm), výchozí do horní hrany skříně', { minimum: 1 }),
  thickness: S.number('tloušťka (mm), výchozí tloušťka role', { minimum: 1 }),
  face: S.enumOf(
    BENT_FACES,
    'líc, na kterém leží dráha: outer = vnější (výchozí, deska vlevo od směru), center, inner',
  ),
  materialId: { ...MAT, description: 'materiál rovných kusů, null = podle role' },
  bend: S.object(
    {
      kind: S.enumOf(
        BEND_KINDS,
        'bendPly = ohýbaná překližka (R 80), flexMdf = flexi MDF (R 100), kerf = nářezy (R 300)',
      ),
      layers: S.number('počet vrstev (výchozí 2)', { minimum: 1, maximum: 6 }),
      materialId: { ...MAT, description: 'materiál ohybu; chybí = podle druhu z knihovny' },
      minRadius: S.number('vlastní nejmenší poloměr (mm) – pod ním hláška', { minimum: 0 }),
    },
    [],
  ),
  split: S.enumOf(['tangent', 'none'], 'tangent = kusy v tečných bodech (výchozí), none = celý pás ohýbaný'),
  maxPiece: S.number('nejdelší kus (mm): delší se rozdělí na stejné díly; 0 = jen hláška nad 2 800', {
    minimum: 0,
  }),
};

interface BentIn extends BentPathIn {
  name?: string;
  role?: BoardRole;
  z?: number;
  height?: number;
  thickness?: number;
  face?: BentFace;
  materialId?: string | null;
  bend?: { kind?: BendKind; layers?: number; materialId?: string | null; minRadius?: number };
  split?: 'tangent' | 'none';
  maxPiece?: number;
}

/** Materiál ohybu: zadaný, ponechaný, nebo z knihovny podle druhu (nářezy = deska role). */
function bendOf(
  model: Model,
  old: BentBoard['bend'] | undefined,
  p: BentIn['bend'],
  newId: IdGenerator,
): { model: Model; bend: BentBoard['bend'] } {
  const kind = p?.kind ?? old?.kind ?? 'flexMdf';
  const layers = Math.round(p?.layers ?? old?.layers ?? 2);
  const minRadius = p?.minRadius ?? old?.minRadius;
  const base = { kind, layers, ...(minRadius ? { minRadius } : {}) };
  if (p?.materialId !== undefined) {
    checkMaterial(model, p.materialId);
    return { model, bend: { ...base, ...(p.materialId && { materialId: p.materialId }) } };
  }
  if (old && kind === old.kind)
    return { model, bend: { ...base, ...(old.materialId && { materialId: old.materialId }) } };
  const key = BEND_MATERIAL_KEYS[kind];
  if (!key) return { model, bend: base };
  const got = ensureMaterial(model, key, newId);
  return { model: got.model, bend: { ...base, ...(got.id && { materialId: got.id }) } };
}

export function checkedBent(c: Cabinet, b: BentBoard): BentBoard {
  if (!(b.height > 0) || !(b.thickness > 0))
    fail('invalid', 'Výška a tloušťka ohýbané desky musí být kladné');
  if (!bentPieces(c, b).length) fail('invalid', 'Dráha ohýbané desky nemá délku (aspoň dva různé body)');
  return b;
}

export const withBent = (c: Cabinet, list: readonly BentBoard[]): Cabinet => {
  const { bentBoards: _b, ...rest } = c;
  return list.length ? { ...rest, bentBoards: list } : rest;
};

export const bentIn = (c: Cabinet, id: string): BentBoard =>
  c.bentBoards?.find((x) => x.id === id) ?? fail('not-found', `Ohýbaná deska ${id} ve skříni není`);

const optional = (p: {
  face?: BentFace | undefined;
  split?: 'tangent' | 'none' | undefined;
  maxPiece?: number | undefined;
}) => ({
  ...(p.face && p.face !== 'outer' && { face: p.face }),
  ...(p.split === 'none' && { split: 'none' as const }),
  ...(p.maxPiece && { maxPiece: p.maxPiece }),
});

export const cabinetAddBentBoard = defineCommand<BentIn & { cabinetId: string }>({
  name: 'cabinet.addBentBoard',
  label: 'Ohýbaná deska',
  description:
    'Nábytek: ohýbaná deska (pult recepce, zaoblené čelo, obklad pultu) po dráze v půdorysu (A3d): svislý pás z..z+height, tloušťka thickness; dráha path + arcs, ' +
    'blockId (Editor 2D), nebo follow = podle obrysu vodorovného dílce s odsazením (sleduje jeho změny; konec ' +
    'uprostřed hrany: fromAt / toAt poměr délky hrany, fromLength / toLength mm). Kusy ' +
    'v tečných bodech: rovné z desky role, oblouky z materiálu ohybu (bend). Poloměr pod mezí materiálu = jen ' +
    'hláška. Výpis: kusy s délkou po líci dráhy, R, úhel, oba líce. Vrátí id (o1…). Dotaz cabinet.bentBoards.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId']),
  examples: [
    { cabinetId: 'cab1', follow: { boardId: 'd2', from: 0, to: 2, offset: 25 }, z: 140, height: 585 },
    {
      cabinetId: 'cab1',
      follow: { boardId: 'd2', from: 0, to: 1, toAt: 0.5, offset: 25 },
      z: 140,
      height: 585,
    },
    {
      cabinetId: 'cab1',
      path: [
        { x: 0, y: 1550, z: 0 },
        { x: 0, y: 1000, z: 0 },
        { x: 1000, y: 0, z: 0 },
        { x: 3000, y: 0, z: 0 },
      ],
      arcs: [null, 0.4142, null],
      height: 585,
      bend: { kind: 'flexMdf', layers: 2 },
    },
  ],
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const path = bentPathOf(model0, c, p) ?? fail('invalid', 'Zadej path, blockId, nebo follow');
    checkMaterial(model0, p.materialId);
    const { model, bend } = bendOf(model0, undefined, p.bend, ctx.newId);
    const role = p.role ?? 'panel';
    const z = p.z ?? 0;
    const b = checkedBent(c, {
      id: nextBentId(c),
      name: p.name?.trim() || 'ohýbaná deska',
      role,
      ...path,
      z,
      height: p.height ?? cabinetBox(c).dz - z,
      thickness: p.thickness ?? roleThickness(c.roles, role),
      ...(p.materialId && { materialId: p.materialId }),
      bend,
      ...optional(p),
    });
    return { model: putCabinet(model, withBent(c, [...(c.bentBoards ?? []), b])), created: [b.id] };
  },
});

export const cabinetSetBentBoard = defineCommand<BentIn & { cabinetId: string; id: string }>({
  name: 'cabinet.setBentBoard',
  label: 'Upravit ohýbanou desku',
  description:
    'Změní dráhu (path + arcs / blockId ruší vazbu na obrys, follow ji nastaví), výšku, tloušťku, líc, druh ' +
    'ohybu a vrstvy, materiály, dělení (split, maxPiece) nebo název ohýbané desky.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, id: { type: 'string' }, ...FIELDS }, ['cabinetId', 'id']),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const old = bentIn(c, p.id);
    const path = bentPathOf(model0, c, p, old);
    checkMaterial(model0, p.materialId);
    const { model, bend } = bendOf(model0, old.bend, p.bend, ctx.newId);
    const { materialId: _m, face: _f, split: _s, maxPiece: _x, ...keep } = path ? withStored(old, path) : old;
    const mat = p.materialId === undefined ? old.materialId : p.materialId;
    const b = checkedBent(c, {
      ...keep,
      ...(p.name?.trim() && { name: p.name.trim() }),
      ...(p.role && { role: p.role }),
      ...(p.z !== undefined && { z: p.z }),
      ...(p.height !== undefined && { height: p.height }),
      ...(p.thickness !== undefined && { thickness: p.thickness }),
      ...(mat && { materialId: mat }),
      bend,
      ...optional({
        face: p.face ?? old.face,
        split: p.split ?? old.split,
        maxPiece: p.maxPiece ?? old.maxPiece,
      }),
    });
    const list = (c.bentBoards ?? []).map((x) => (x.id === old.id ? b : x));
    return { model: putCabinet(model, withBent(c, list)) };
  },
});

export const cabinetDeleteBentBoard = defineCommand<{ cabinetId: string; id: string }>({
  name: 'cabinet.deleteBentBoard',
  label: 'Smazat ohýbanou desku',
  description: 'Smaže ohýbanou desku skříně; lamelové obklady na ní se smažou s ní (hláška).',
  group: GROUP,
  params: S.object({ cabinetId: S.id, id: { type: 'string' } }, ['cabinetId', 'id']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const old = bentIn(c, p.id);
    const on = (c.slatClads ?? []).filter((s) => s.host.kind === 'bent' && s.host.id === old.id);
    const rest = withBent(
      c,
      (c.bentBoards ?? []).filter((x) => x.id !== old.id),
    );
    const { slatClads: _s, ...base } = rest;
    const slats = (c.slatClads ?? []).filter((s) => !on.includes(s));
    const next: Cabinet = slats.length ? { ...base, slatClads: slats } : base;
    return {
      model: putCabinet(model, next),
      ...(on.length && { notes: [`Smazány i lamely na desce: ${on.map((s) => s.name).join(', ')}`] }),
    };
  },
});
