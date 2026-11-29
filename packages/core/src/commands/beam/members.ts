// Příkazy: pásek mezi sloupkem a vaznicí a párová kleština (požadavek uživatele 2026-11-28; tesařská praxe
// – pásek ve svislé rovině vaznice na střed sloupku pod daným úhlem, kleštiny po obou stranách krokví).
// Konce jsou zakončené k lícům prvků (uložený vztah – sledují posun sloupku, vaznice i krokví).
import { beamAxis, beamSection, beamSolid } from '../../beam/geometry.ts';
import type { Beam, BeamPoint } from '../../beam/types.ts';
import type { Model, Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { newBeam } from './place.ts';
import { DEFAULT_BEAM_TYPE } from '../../beam/library.ts';
import { beamOf } from './shared.ts';

const STATUS = S.enumOf(STATUSES, 'stav: stávající / bourání / nový');
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Spodní líc trámu (absolutní z) – nejnižší bod tělesa. */
const bottomZ = (m: Model, b: Beam) =>
  Math.min(
    ...beamSolid(m, b)
      .faces.flat()
      .map((p) => p.z),
  );

export const beamBrace = defineCommand<{
  postId: string;
  purlinId: string;
  side?: number;
  angle?: number;
  arm?: number;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.brace',
  label: 'Pásek mezi sloupkem a vaznicí',
  description:
    'Pásek ve svislé rovině vaznice na střed sloupku: od líce sloupku k spodnímu líci vaznice pod úhlem angle ' +
    '(° od vodorovné, výchozí 45) s ramenem arm na vaznici (vodorovně od osy sloupku, mm, výchozí 800); side ' +
    '+1 / −1 = na kterou stranu vaznice od sloupku. Konce zakončené k lícům sloupku a vaznice (vztah).',
  group: 'Krov',
  params: S.object(
    {
      postId: S.id,
      purlinId: S.id,
      side: S.number('+1 = ve směru vaznice (začátek → konec), −1 = opačně'),
      angle: S.number('úhel pásku od vodorovné (°, 20–70)'),
      arm: S.number('vodorovná vzdálenost od osy sloupku k místu na vaznici (mm)'),
      typeId: S.id,
      status: STATUS,
    },
    ['postId', 'purlinId'],
  ),
  run(model, p, ctx) {
    const [post, purlin] = [beamOf(model, p.postId), beamOf(model, p.purlinId)];
    const angle = p.angle ?? 45;
    if (!(angle >= 20 && angle <= 70)) fail('invalid', 'Úhel pásku musí být 20–70°');
    const pa = beamAxis(model, purlin);
    const len = Math.hypot(pa.b.x - pa.a.x, pa.b.y - pa.a.y);
    if (len < 1) fail('invalid', 'Vaznice je svislá – pásek k ní nejde');
    const side = (p.side ?? 1) >= 0 ? 1 : -1;
    const d = { x: ((pa.b.x - pa.a.x) / len) * side, y: ((pa.b.y - pa.a.y) / len) * side };
    const half = beamSection(model, post).width / 2;
    const arm = p.arm ?? 800;
    if (!(arm > half + 50)) fail('invalid', 'Rameno pásku musí být delší než půl šířky sloupku');
    const e = model.storeys[post.storeyId]?.elevation ?? 0;
    const zTop = bottomZ(model, purlin) - e;
    const zLow = zTop - (arm - half) * Math.tan((angle * Math.PI) / 180);
    const at = (k: number, z: number): BeamPoint => ({
      x: r1(post.start.x + d.x * k),
      y: r1(post.start.y + d.y * k),
      z: r1(z),
    });
    const brace = newBeam(
      model,
      ctx,
      {
        storeyId: post.storeyId,
        role: 'brace',
        start: at(half, zLow),
        end: at(arm, zTop),
        ...(p.typeId && { typeId: p.typeId }),
        ...(p.status && { status: p.status }),
      },
      {
        startCut: { kind: 'element', elementId: post.id },
        endCut: { kind: 'element', elementId: purlin.id },
      },
    );
    return { model: putElements(model, [brace]), created: [brace.id] };
  },
});

/** Bod osy krokve ve výšce z (absolutně), nebo null, když tam krokev není. */
function atHeight(m: Model, b: Beam, z: number): { x: number; y: number } | null {
  const ax = beamAxis(m, b);
  const dz = ax.b.z - ax.a.z;
  if (Math.abs(dz) < 1) return null;
  const t = (z - ax.a.z) / dz;
  if (t < -0.05 || t > 1.05) return null;
  return { x: ax.a.x + (ax.b.x - ax.a.x) * t, y: ax.a.y + (ax.b.y - ax.a.y) * t };
}

export const beamCollarPair = defineCommand<{
  rafterIds: string[];
  z: number;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.collarPair',
  label: 'Párová kleština',
  description:
    'Párová kleština mezi dvěma protilehlými krokvemi rafterIds ve výšce z (osa kleštin nad podlažím první ' +
    'krokve, mm): dvě fošny po obou stranách krokví, konce zakončené k hornímu líci krokví (vztah). Vrací id obou.',
  group: 'Krov',
  params: S.object(
    {
      rafterIds: { type: 'array', items: S.id, minItems: 2, maxItems: 2 },
      z: S.number('výška osy kleštin nad podlažím (mm)'),
      typeId: S.id,
      status: STATUS,
    },
    ['rafterIds', 'z'],
  ),
  run(model, p, ctx) {
    const [a, b] = p.rafterIds.map((id) => beamOf(model, id)) as [Beam, Beam];
    const pair = collarPairBeams(model, ctx, a, b, p.z, p);
    return { model: putElements(model, pair), created: pair.map((c) => c.id) };
  },
});

/**
 * Dvě fošny kleštiny po obou stranách krokví a, b ve výšce osy z (nad podlažím krokve a), konce zakončené
 * k vzdálenějšímu líci krokví (vztah). Společné pro klik v půdorysu i tažení v řezu.
 */
export function collarPairBeams(
  model: Model,
  ctx: CommandContext,
  a: Beam,
  b: Beam,
  z: number,
  o: { typeId?: string; status?: Status } = {},
): Beam[] {
  const e = model.storeys[a.storeyId]?.elevation ?? 0;
  const [pa, pb] = [atHeight(model, a, z + e), atHeight(model, b, z + e)];
  if (!pa || !pb) fail('invalid', 'Ve výšce kleštiny nejsou obě krokve');
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  if (len < 100) fail('invalid', 'Krokve jsou v této výšce u sebe');
  const n = { x: -(pb.y - pa.y) / len, y: (pb.x - pa.x) / len };
  const base = {
    storeyId: a.storeyId,
    role: 'collar' as const,
    ...(o.typeId && { typeId: o.typeId }),
    ...(o.status && { status: o.status }),
  };
  const ct = model.beamTypes[o.typeId ?? DEFAULT_BEAM_TYPE.collar];
  const off = beamSection(model, a).width / 2 + (ct?.width ?? 60) / 2;
  return [1, -1].map((k) => {
    const q = (v: { x: number; y: number }): BeamPoint => ({
      x: r1(v.x + n.x * off * k),
      y: r1(v.y + n.y * off * k),
      z,
    });
    return newBeam(
      model,
      ctx,
      { ...base, start: q(pa), end: q(pb) },
      {
        startCut: { kind: 'element', elementId: a.id, side: 'far' },
        endCut: { kind: 'element', elementId: b.id, side: 'far' },
      },
    );
  });
}
