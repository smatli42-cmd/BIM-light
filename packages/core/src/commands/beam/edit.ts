// Příkazy: úprava trámů (S4a) – vlastnosti vybraných trámů, konec osy (úchopy v půdorysu i řezu), posun
// a kopie o 3D vektor. Ruční úprava trámu z generátoru ho zamkne (základ 16).
import {
  BEAM_IFC,
  type Beam,
  type BeamHAlign,
  type BeamPoint,
  type BeamRole,
  type BeamVAlign,
} from '../../beam/types.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  BEAM_IDS,
  beamOf,
  beamTypeOf,
  checkAxis,
  H_ALIGN_SCHEMA,
  lockIfGenerated,
  point3,
  POINT3_SCHEMA,
  ROLE_SCHEMA,
  ROTATION_SCHEMA,
  V_ALIGN_SCHEMA,
  VECTOR3_SCHEMA,
} from './shared.ts';

export interface BeamUpdateParams {
  beamIds: string[];
  typeId?: string;
  role?: BeamRole;
  start?: BeamPoint;
  end?: BeamPoint;
  rotation?: number;
  vAlign?: BeamVAlign;
  hAlign?: BeamHAlign;
  status?: Status;
}

function updated(b: Beam, p: BeamUpdateParams): Beam {
  const role = p.role ?? b.role;
  const next: Beam = {
    ...b,
    ...(p.typeId !== undefined && { typeId: p.typeId }),
    role,
    ifcClass: BEAM_IFC[role].ifcClass,
    ...(p.start && { start: point3(p.start) }),
    ...(p.end && { end: point3(p.end) }),
    ...(p.rotation !== undefined && { rotation: p.rotation }),
    ...(p.vAlign && { vAlign: p.vAlign }),
    ...(p.hAlign && { hAlign: p.hAlign }),
    ...(p.status && { status: p.status }),
  };
  checkAxis(next.start, next.end);
  return lockIfGenerated(next);
}

export const beamUpdate = defineCommand<BeamUpdateParams>({
  name: 'beam.update',
  label: 'Upravit trám',
  description:
    'Změní vybrané trámy: typ (průřez), roli, body osy start / end {x, y, z} (z nad podlažím; jen u jednoho ' +
    'trámu), natočení, zarovnání osy v průřezu, stav. Ručně upravený trám z generátoru se zamkne.',
  group: 'Krov',
  params: S.object(
    {
      beamIds: BEAM_IDS,
      typeId: S.id,
      role: ROLE_SCHEMA,
      start: POINT3_SCHEMA,
      end: POINT3_SCHEMA,
      rotation: ROTATION_SCHEMA,
      vAlign: V_ALIGN_SCHEMA,
      hAlign: H_ALIGN_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový'),
    },
    ['beamIds'],
  ),
  run(model, p) {
    if ((p.start || p.end) && p.beamIds.length > 1) fail('invalid', 'Body osy jde měnit jen u jednoho trámu');
    if (p.typeId) beamTypeOf(model, p.typeId);
    return {
      model: putElements(
        model,
        p.beamIds.map((id) => updated(beamOf(model, id), p)),
      ),
    };
  },
});

const shift = (q: BeamPoint, v: { x: number; y: number; z?: number }): BeamPoint => ({
  x: q.x + v.x,
  y: q.y + v.y,
  z: q.z + (v.z ?? 0),
});

/** Posunuté trámy (kopie = nové id, bez vazby na generátor). Používá i kopie s polem. */
export function movedBeams(
  beams: readonly Beam[],
  v: { x: number; y: number; z?: number },
  copyId?: () => string,
): Beam[] {
  return beams.map((b) => {
    const moved = { ...b, start: shift(b.start, v), end: shift(b.end, v) };
    if (!copyId) return lockIfGenerated(moved);
    const { generator: _g, ...copy } = moved;
    return { ...copy, id: copyId() };
  });
}

export const beamMove = defineCommand<{
  beamIds: string[];
  vector: { x: number; y: number; z?: number };
  copy?: boolean;
}>({
  name: 'beam.move',
  label: 'Posunout trám',
  description:
    'Posune trámy o vektor {x, y, z} (mm; z = svisle, nepovinné). copy = ponechat původní a vytvořit ' +
    'posunuté kopie (vrací id kopií; kopie je ruční prvek bez vazby na generátor).',
  group: 'Krov',
  params: S.object({ beamIds: BEAM_IDS, vector: VECTOR3_SCHEMA, copy: { type: 'boolean' } }, [
    'beamIds',
    'vector',
  ]),
  run(model, p, ctx) {
    const beams = p.beamIds.map((id) => beamOf(model, id));
    const out = movedBeams(beams, p.vector, p.copy ? ctx.newId : undefined);
    return { model: putElements(model, out), created: p.copy ? out.map((b) => b.id) : [] };
  },
});

export const beamMoveEnd = defineCommand<{
  beamId: string;
  end: 'start' | 'end';
  point: { x: number; y: number; z?: number };
}>({
  name: 'beam.moveEnd',
  label: 'Posunout konec trámu',
  description:
    'Posune jeden konec osy trámu (úchop): end = start / end, point = nový bod {x, y, z?} v mm (bez z ' +
    'zůstane výška konce; z nad podlažím). Druhý konec stojí (pravidla interakce: pohne se uchopený konec).',
  group: 'Krov',
  params: S.object(
    { beamId: S.id, end: S.enumOf(['start', 'end'], 'který konec osy'), point: VECTOR3_SCHEMA },
    ['beamId', 'end', 'point'],
  ),
  run(model, p) {
    const b = beamOf(model, p.beamId);
    const q = point3({ ...p.point, z: p.point.z ?? b[p.end].z });
    const next = { ...b, [p.end]: q };
    checkAxis(next.start, next.end);
    return { model: putElements(model, [lockIfGenerated(next)]) };
  },
});
