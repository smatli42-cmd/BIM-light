// Příkazy: pásek mezi sloupkem a vaznicí a párová kleština (požadavek uživatele 2026-11-28; tesařská praxe
// – pásek ve svislé rovině vaznice na střed sloupku pod daným úhlem, kleštiny po obou stranách krokví).
// Konce jsou zakončené k lícům prvků a osa má uložené umístění (Beam.place, 2026-11-29) – pásek i kleštiny
// sledují posun sloupku, vaznice i krokví a jejich parametry jdou změnit (member-edit.ts).
import { defaultBeamType } from '../../beam/type-defaults.ts';
import { BRACE_DEFAULTS, braceAxis } from '../../beam/brace.ts';
import { collarAxis, type MemberAxis } from '../../beam/members.ts';
import type { Beam } from '../../beam/types.ts';
import type { Model, Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { newBeam } from './place.ts';
import { beamOf } from './shared.ts';

const STATUS = S.enumOf(STATUSES, 'stav: stávající / bourání / nový');

/** Osa, nebo chyba příkazu. */
export const axisOrFail = (ax: MemberAxis) => (typeof ax === 'string' ? fail('invalid', ax) : ax);

export const FOOT_TEXT =
  'výška spodní hrany pásku v místě napojení na sloupek (kde protne líc sloupku) od podlahy – nad podlažím ' +
  'sloupku (mm); horní konec se dopočítá k vaznici';
export const ANGLE_TEXT = 'úhel pásku od vodorovné (°, 20–70)';

/** Výška průřezu pásku (typ z parametru nebo výchozí typ pásku). */
export const braceTypeHeight = (m: Model, typeId?: string) =>
  (typeId ? m.beamTypes[typeId] : defaultBeamType(m, 'brace'))?.height ?? 100;

export const beamBrace = defineCommand<{
  postId: string;
  purlinId: string;
  side?: number;
  angle?: number;
  footHeight?: number;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.brace',
  label: 'Pásek mezi sloupkem a vaznicí',
  description:
    'Pásek ve svislé rovině vaznice na střed sloupku: footHeight = výška spodní hrany pásku na líci sloupku ' +
    `od podlahy (nad podlažím sloupku, mm, výchozí ${BRACE_DEFAULTS.footHeight}), angle = úhel od vodorovné ` +
    `(°, výchozí ${BRACE_DEFAULTS.angle}); horní konec se dopočítá ke spodnímu líci vaznice (vzdálenost spoje ` +
    'a délka jsou výsledek, beam.list). side +1 / −1 = na kterou stranu vaznice od sloupku. Když pásek vaznici ' +
    'nezasáhne (příliš vysoko, mimo konec vaznice), vrátí chybu. Konce zakončené k lícům; umístění se uloží ' +
    '(posun sloupku / vaznice pásek přepočítá, parametry mění beam.setBrace).',
  group: 'Krov',
  params: S.object(
    {
      postId: S.id,
      purlinId: S.id,
      side: S.number('+1 = ve směru vaznice (začátek → konec), −1 = opačně'),
      angle: S.number(ANGLE_TEXT),
      footHeight: S.number(FOOT_TEXT),
      typeId: S.id,
      status: STATUS,
    },
    ['postId', 'purlinId'],
  ),
  run(model, p, ctx) {
    const [post, purlin] = [beamOf(model, p.postId), beamOf(model, p.purlinId)];
    const side = (p.side ?? 1) >= 0 ? 1 : -1;
    const place = {
      kind: 'brace' as const,
      postId: post.id,
      purlinId: purlin.id,
      side: side as 1 | -1,
      angle: p.angle ?? BRACE_DEFAULTS.angle,
      footHeight: p.footHeight ?? BRACE_DEFAULTS.footHeight,
    };
    const ax = axisOrFail(braceAxis(model, post, purlin, place, braceTypeHeight(model, p.typeId)));
    const brace = newBeam(
      model,
      ctx,
      {
        storeyId: post.storeyId,
        role: 'brace',
        ...ax,
        ...(p.typeId && { typeId: p.typeId }),
        ...(p.status && { status: p.status }),
      },
      {
        startCut: { kind: 'element', elementId: post.id },
        endCut: { kind: 'element', elementId: purlin.id },
        place,
      },
    );
    return { model: putElements(model, [brace]), created: [brace.id] };
  },
});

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
    'krokve, mm): dvě fošny po obou stranách krokví, konce zakončené k hornímu líci krokví; umístění se uloží ' +
    '(posun krokví kleštiny přepočítá, výšku mění beam.setCollar). Vrací id obou.',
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
 * k vzdálenějšímu líci krokví (vztah). Společné pro klik v půdorysu, ve 3D i tažení v řezu.
 */
export function collarPairBeams(
  model: Model,
  ctx: CommandContext,
  a: Beam,
  b: Beam,
  z: number,
  o: { typeId?: string; status?: Status } = {},
): Beam[] {
  const base = {
    storeyId: a.storeyId,
    role: 'collar' as const,
    ...(o.typeId && { typeId: o.typeId }),
    ...(o.status && { status: o.status }),
  };
  const width = (o.typeId ? model.beamTypes[o.typeId] : defaultBeamType(model, 'collar'))?.width ?? 60;
  return ([1, -1] as const).map((side) =>
    newBeam(
      model,
      ctx,
      { ...base, ...axisOrFail(collarAxis(model, a, b, z, side, width)) },
      {
        startCut: { kind: 'element', elementId: a.id, side: 'far' },
        endCut: { kind: 'element', elementId: b.id, side: 'far' },
        place: { kind: 'collar', rafterIds: [a.id, b.id], z, side },
      },
    ),
  );
}
