// Příkaz: kaslík na trám (navrh-rovny-podhled.md) kolem vybraných trámů, nebo podle osy, kde trám v modelu není.
import { boxNotes } from '../../beam-box/check.ts';
import { solveBox, solvedBox } from '../../beam-box/solve.ts';
import { BOX_GAP, BOX_WIDTH, type BeamBox, type BeamBoxHost } from '../../beam-box/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { ensureCeilingType } from '../ceiling/shared.ts';
import { defineCommand, fail } from '../types.ts';
import { BOX_SCHEMA, freeBeams, GROUP, putBoxes, withProps, type BoxProps } from './shared.ts';

interface Params extends Omit<BoxProps, 'width'> {
  beamIds?: Id[];
  storeyId?: Id;
  start?: Vec2;
  end?: Vec2;
  width?: number | 'auto';
  depth?: number;
  status?: Status;
}

function placeOf(m: Model, p: Params): { storeyId: Id; status: Status; host: BeamBoxHost } {
  if (p.beamIds?.length) {
    if (p.start || p.end || p.depth !== undefined)
      fail('invalid-params', 'Zadej beamIds, nebo osu start a end, ne obojí');
    const beams = freeBeams(m, p.beamIds);
    const [first] = beams;
    if (!first) return fail('invalid-params', 'Chybí trám');
    return {
      storeyId: p.storeyId ?? first.storeyId,
      status: p.status ?? first.status,
      host: { kind: 'beams', beamIds: beams.map((b) => b.id) },
    };
  }
  const { start, end, width, depth, storeyId } = p;
  if (!start || !end || typeof width !== 'number' || depth === undefined || !storeyId)
    return fail('invalid-params', 'Chybí beamIds, nebo storeyId, start, end, width a depth');
  if (Math.hypot(end.x - start.x, end.y - start.y) < 100) fail('invalid', 'Osa kaslíku je kratší než 100 mm');
  storeyOf(m, storeyId);
  return { storeyId, status: p.status ?? 'new', host: { kind: 'axis', start, end, width, depth } };
}

export const beamBoxCreate = defineCommand<Params>({
  name: 'beamBox.create',
  label: 'Kaslík na trám',
  description:
    'Obloží trámy, které visí pod podhledem, jedním kaslíkem: čelo, dno, čelo. beamIds = vodorovné rovnoběžné trámy ' +
    '(dřevo i ocelové profily po stranách), rozměr se počítá z nich a jde s nimi; bez trámu storeyId, start, end (osa), ' +
    'width (vnější šířka) a depth (hloubka dna pod podhledem). U rovného podhledu vznikne čelo, na klesající šikminu naváže ' +
    'dno rovnou. Skladba se převezme ze sousedního podhledu. Zadat jde mezera, šířka, dno, skladba, desky, parozábrana, čela a konce.',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    { beamIds: ['BEAM_ID'] },
    { beamIds: ['BEAM_ID', 'STEEL_ID'], gap: 10 },
    {
      storeyId: 'STOREY_ID',
      start: { x: 0, y: 2000 },
      end: { x: 4000, y: 2000 },
      width: 250,
      depth: 175,
    },
  ],
  params: S.object(
    {
      beamIds: { type: 'array', items: S.id, minItems: 1, description: 'trámy, které kaslík obejde' },
      storeyId: S.id,
      start: S.point,
      end: S.point,
      depth: { type: 'number', minimum: 20, maximum: 1500, description: 'hloubka dna pod podhledem (mm)' },
      ...BOX_SCHEMA,
      width: {
        ...BOX_SCHEMA.width,
        description: `${BOX_SCHEMA.width.description}; bez trámu povinná (${BOX_WIDTH.min} až ${BOX_WIDTH.max})`,
      },
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový; chybí = podle trámu'),
    },
    [],
  ),
  run(model, p, ctx) {
    const { host, storeyId, status } = placeOf(model, p);
    const bare: BeamBox = {
      ...{ id: ctx.newId(), ifcClass: IFC_CLASS.ceiling, category: 'ceiling', discipline: 'architecture' },
      ...{ status, variant: ctx.variant, storeyId, host },
      gaps: { left: BOX_GAP, right: BOX_GAP, bottom: BOX_GAP },
      faces: { left: 'auto', right: 'auto' },
    };
    const { width, ...props } = p;
    const own = host.kind === 'axis' || width === undefined ? props : { ...props, width };
    let { model: m, box } = withProps(model, bare, own, ctx.newId);
    if (!solveBox(m, box)?.layers.length) {
      const t = ensureCeilingType(m, undefined, ctx.newId);
      [m, box] = [t.model, { ...box, typeId: t.type.id }];
    }
    m = putBoxes(m, [box]);
    const s = solvedBox(m, box.id) ?? fail('invalid', 'Kaslík z těchto trámů nejde spočítat');
    return { model: m, created: [box.id], notes: boxNotes(m, s) };
  },
});
