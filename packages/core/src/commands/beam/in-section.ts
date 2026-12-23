// Trám zadaný v okně řezu (K3, zadání koordinátora 2026-11-29: rovina zadání = okno, ve kterém se kreslí).
// Dva body výkresu (u, z) = osa v rovině řezu (sloupek, pásek, krokev…); jeden bod = průřez – trám kolmo
// k rovině řezu (vaznice, pozednice) dané délky na střed / před / za rovinou. Konce na líci nebo ose jiného
// trámu či desky se připojí (autoJoin, výchozí ano). Kleština tažená mezi dvěma krokvemi = párová dvojice.
import { autoJoinCuts } from '../../beam/auto-join.ts';
import { sectionBeamPoint, sectionToModel } from '../../beam/section-points.ts';
import type { Beam, BeamHAlign, BeamPoint, BeamRole, BeamVAlign } from '../../beam/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model, Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { effectiveFrame } from '../../section/frame.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { collarPairBeams } from './members.ts';
import { newBeam } from './place.ts';
import { H_ALIGN_SCHEMA, ROLE_SCHEMA, ROTATION_SCHEMA, V_ALIGN_SCHEMA } from './shared.ts';

export type CrossPlace = 'center' | 'front' | 'back';
export const CROSS_PLACES: readonly CrossPlace[] = ['center', 'front', 'back'];
const UZ = S.object({ u: S.number('mm po výkrese řezu'), z: S.number('mm nad ±0,000') }, ['u', 'z']);

export interface BeamInSectionParams {
  sectionId: string;
  storeyId: string;
  a: { u: number; z: number };
  b?: { u: number; z: number };
  length?: number;
  crossPlace?: CrossPlace;
  role?: BeamRole;
  typeId?: string;
  rotation?: number;
  vAlign?: BeamVAlign;
  hAlign?: BeamHAlign;
  status?: Status;
  autoJoin?: boolean;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Body osy z bodů výkresu: dva body v rovině řezu, nebo průřez kolmo k řezu. */
export function inSectionAxis(m: Model, p: BeamInSectionParams): [BeamPoint, BeamPoint] {
  const s = sectionOf(m, p.sectionId);
  const uv = (q: { u: number; z: number }): Vec2 => ({ x: q.u, y: q.z });
  if (p.b) return [sectionBeamPoint(m, s, uv(p.a), p.storeyId), sectionBeamPoint(m, s, uv(p.b), p.storeyId)];
  const len = p.length ?? 4200;
  if (!(len >= 100)) fail('invalid', 'Délka průřezem vloženého trámu musí být aspoň 100 mm');
  const f = effectiveFrame(m.sectionPresets, s);
  const c = sectionToModel(m, s, uv(p.a));
  const k = { center: [-0.5, 0.5], front: [-1, 0], back: [0, 1] }[p.crossPlace ?? 'center'];
  const e = m.storeys[p.storeyId]?.elevation ?? 0;
  const at = (t: number): BeamPoint => ({
    x: r1(c.x + f.look.x * len * t),
    y: r1(c.y + f.look.y * len * t),
    z: r1(c.z - e),
  });
  return [at(k[0] as number), at(k[1] as number)];
}

/** Kleština tažená mezi dvěma krokvemi → párová dvojice po stranách krokví (jinak null). */
function collarFromDrag(m: Model, b: Beam, ctx: CommandContext, p: BeamInSectionParams): Beam[] | null {
  if (b.role !== 'collar' || !p.b) return null;
  const cuts = autoJoinCuts(m, b);
  const ids = [cuts.startCut, cuts.endCut].map((c) => (c?.kind === 'element' ? c.elementId : null));
  const rafters = ids.map((id) => (id ? m.elements[id] : undefined));
  const ok = rafters.every((r) => r?.category === 'beam' && ['rafter', 'hip', 'valley'].includes(r.role));
  if (!ok) return null;
  // Výška kleštiny se zadává nad podlažím první krokve, ne nad podlažím, ve kterém se kreslí.
  const level = (id: string) => m.storeys[id]?.elevation ?? 0;
  const first = rafters[0] as Beam;
  const z = (b.start.z + b.end.z) / 2 + level(b.storeyId) - level(first.storeyId);
  return collarPairBeams(m, ctx, first, rafters[1] as Beam, r1(z), p);
}

export const beamInSection = defineCommand<BeamInSectionParams>({
  name: 'beam.inSection',
  label: 'Trám v řezu',
  description:
    'Trám zadaný v řezu / pohledu sectionId: a, b = body výkresu {u, z} (u po výkrese, z nad ±0,000) → osa ' +
    'v rovině řezu; bez b = průřez: trám kolmo k rovině řezu délky length (výchozí 4200) na střed roviny, ' +
    'před ní (crossPlace front) nebo za ní (back) – vaznice, pozednice. Konce na líci / ose jiného trámu nebo ' +
    'desky se připojí (autoJoin, výchozí true). Role collar tažená mezi dvěma krokvemi = párová kleština.',
  group: 'Krov',
  params: S.object(
    {
      sectionId: S.id,
      storeyId: S.id,
      a: UZ,
      b: UZ,
      length: S.number('délka trámu kolmo k řezu (mm)'),
      crossPlace: S.enumOf(CROSS_PLACES, 'průřez na střed / před / za rovinou řezu'),
      role: ROLE_SCHEMA,
      typeId: S.id,
      rotation: ROTATION_SCHEMA,
      vAlign: V_ALIGN_SCHEMA,
      hAlign: H_ALIGN_SCHEMA,
      status: S.enumOf(STATUSES, 'stav'),
      autoJoin: { type: 'boolean', description: 'připojit konce k prvkům (výchozí true)' },
    },
    ['sectionId', 'storeyId', 'a'],
  ),
  run(model, p, ctx) {
    if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const [start, end] = inSectionAxis(model, p);
    const role = p.role ?? 'beam';
    const base = {
      storeyId: p.storeyId,
      role,
      start,
      end,
      ...(p.typeId && { typeId: p.typeId }),
      ...(p.status && { status: p.status }),
    };
    const beam = newBeam(model, ctx, base, {
      rotation: p.rotation ?? 0,
      vAlign: p.vAlign ?? 'center',
      hAlign: p.hAlign ?? 'center',
    });
    const pair = collarFromDrag(model, beam, ctx, p);
    if (pair) return { model: putElements(model, pair), created: pair.map((c) => c.id) };
    const made = { ...beam, ...(p.autoJoin === false ? {} : autoJoinCuts(model, beam)) };
    return { model: putElements(model, [made]), created: [made.id] };
  },
});
