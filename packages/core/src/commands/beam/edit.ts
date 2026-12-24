// Příkazy: úprava trámů (S4a) – vlastnosti vybraných trámů, konec osy (úchopy v půdorysu i řezu), posun
// a kopie o 3D vektor. Ruční úprava trámu z generátoru ho zamkne (základ 16).
import {
  BEAM_IFC,
  type Beam,
  type BeamHAlign,
  type BeamPoint,
  type BeamRole,
  type BeamEndCut,
  type BeamVAlign,
} from '../../beam/types.ts';
import type { Model } from '../../model/types.ts';
import { dropPlace } from '../../beam/follow.ts';
import { realign } from '../../beam/realign.ts';
import { checkCut, END_CUT_SCHEMA, notCutAway } from './align.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { relinked } from '../../transform/movers-beam.ts';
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

/** Zakončení, která jsou vztahem k jinému prvku (posun konce rukou je zruší). */
const RELATIONAL: readonly string[] = ['element', 'roof', 'roofPlane', 'miter'];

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
  startCut?: BeamEndCut;
  endCut?: BeamEndCut;
  /** Změna zarovnání: true = osa stojí a těleso se posune; výchozí = těleso stojí, posune se osa. */
  keepAxis?: boolean;
}

function updated(m: Model, old: Beam, p: BeamUpdateParams): Beam {
  const role = p.role ?? old.role;
  const aligned = (p.vAlign || p.hAlign) && !p.keepAxis && !p.start && !p.end;
  const b = aligned ? realign(m, old, p.vAlign ?? old.vAlign, p.hAlign ?? old.hAlign) : old;
  const next: Beam = {
    ...b,
    ...(p.startCut && { startCut: checkCut(m, b, p.startCut) }),
    ...(p.endCut && { endCut: checkCut(m, b, p.endCut) }),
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
  // Osa zadaná rukou nebo těleso posunuté zarovnáním (keepAxis) už neleží podle zdi, střechy ani krokví.
  const free = p.start || p.end || ((p.vAlign || p.hAlign) && p.keepAxis);
  if (p.startCut || p.endCut) notCutAway(m, next);
  return lockIfGenerated(free ? dropPlace(next) : next);
}

export const beamUpdate = defineCommand<BeamUpdateParams>({
  name: 'beam.update',
  label: 'Upravit trám',
  description:
    'Změní vybrané trámy: typ (průřez), roli, body osy start / end {x, y, z} (z nad podlažím; jen u jednoho ' +
    'trámu), natočení, zarovnání osy v průřezu (těleso zůstane, posune se osa; keepAxis = naopak), stav, ' +
    'zakončení konců startCut / endCut ({kind: square | vertical | horizontal | angle + angle | element + ' +
    'elementId trámu nebo desky}). Ručně upravený trám z generátoru se zamkne.',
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
      startCut: END_CUT_SCHEMA,
      endCut: END_CUT_SCHEMA,
      keepAxis: { type: 'boolean', description: 'změna zarovnání: osa stojí, těleso se posune' },
    },
    ['beamIds'],
  ),
  run(model, p) {
    if ((p.start || p.end) && p.beamIds.length > 1) fail('invalid', 'Body osy jde měnit jen u jednoho trámu');
    if (p.typeId) beamTypeOf(model, p.typeId);
    return {
      model: putElements(
        model,
        p.beamIds.map((id) => updated(model, beamOf(model, id), p)),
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
    const moved = dropPlace({ ...b, start: shift(b.start, v), end: shift(b.end, v) });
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
    if (!p.copy) return { model: putElements(model, movedBeams(beams, p.vector)), created: [] };
    // Zakončení a umístění kopie se v cíli přepojí, nebo uvolní (pravidla-interakce, přesun a kopie 7).
    const copies = movedBeams(beams, p.vector, ctx.newId);
    const map = new Map(copies.map((c, i) => [p.beamIds[i] as string, c.id]));
    const r = { m: putElements(model, copies), map, copied: new Set(p.beamIds) };
    const out = beams.map((b, i) => relinked(b, copies[i] as Beam, r));
    return { model: putElements(model, out), created: out.map((b) => b.id) };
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
    'zůstane výška konce; z nad podlažím). Druhý konec stojí (pravidla interakce: pohne se uchopený konec). ' +
    'Zakončení konce k prvku / ke střeše / pokos se tím zruší.',
  group: 'Krov',
  params: S.object(
    { beamId: S.id, end: S.enumOf(['start', 'end'], 'který konec osy'), point: VECTOR3_SCHEMA },
    ['beamId', 'end', 'point'],
  ),
  run(model, p) {
    const b = beamOf(model, p.beamId);
    const q = point3({ ...p.point, z: p.point.z ?? b[p.end].z });
    // Ruční posun konce zruší vazbu konce (k prvku, ke střeše, pokos) – konec je pak tam, kam ho uživatel dal.
    const cutKey = p.end === 'start' ? 'startCut' : 'endCut';
    const { [cutKey]: _old, ...rest } = b;
    const keep = !_old || !RELATIONAL.includes(_old.kind);
    const next = dropPlace({ ...(keep ? b : rest), [p.end]: q } as Beam);
    checkAxis(next.start, next.end);
    return { model: putElements(model, [lockIfGenerated(next)]) };
  },
});
