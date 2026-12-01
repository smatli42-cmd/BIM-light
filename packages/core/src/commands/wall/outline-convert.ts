// Příkazy: stěna z obrysu převodem z 2D kresby (výběr uzavřené čáry → „Převést na stěnu“) a kouzelnou
// hůlkou (klik do oblasti ohraničené 2D čarami a stěnami; Archicad Magic Wand). STAV-steny-tvar.
import type { DraftPath, DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { HeightBinding } from '../../model/height.ts';
import type { Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { regionAt } from '../../region/wand.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { draftOf } from '../draft/shared.ts';
import { OUTLINE_BASE, outlineWall } from './outline.ts';

/** Uzavřený obrys tvaru kresby: uzavřená řetězová čára, kružnice, obrys šrafy; jinak null. */
export function closedPathOf(s: DraftShape): DraftPath | null {
  if (s.kind === 'polyline') return s.path.closed ? s.path : null;
  if (s.kind === 'hatch') return s.boundary;
  if (s.kind === 'circle') {
    const a = { x: s.center.x + s.radius, y: s.center.y };
    const b = { x: s.center.x - s.radius, y: s.center.y };
    return { points: [a, b], bulges: [1, 1], closed: true };
  }
  return null;
}

interface FromDraftParams {
  draftId: Id;
  typeId: Id;
  height?: HeightBinding;
  status?: Status;
  deleteDraft?: boolean;
}

export const wallFromDraft = defineCommand<FromDraftParams>({
  name: 'wall.fromDraft',
  label: 'Převést na stěnu',
  description:
    'Převede uzavřenou 2D čáru podlaží (uzavřená řetězová čára, obdélník, kružnice, obrys šrafy) na stěnu ' +
    'z obrysu (jeden materiál). Čára zůstane, deleteDraft: true ji smaže.',
  group: 'Stěna',
  params: S.object(
    {
      draftId: S.id,
      typeId: OUTLINE_BASE.typeId,
      height: OUTLINE_BASE.height,
      status: OUTLINE_BASE.status,
      deleteDraft: { type: 'boolean', description: 'smazat převedenou čáru (výchozí ne)' },
    },
    ['draftId', 'typeId'],
  ),
  run(model, p, ctx) {
    const d = draftOf(model, p.draftId);
    if (d.owner.kind !== 'storey') fail('invalid', 'Na stěnu jde převést jen čáru v půdorysu');
    const path = closedPathOf(d.shape) ?? fail('invalid', 'Na stěnu jde převést jen uzavřenou čáru');
    const w = outlineWall(
      model,
      { ...p, storeyId: d.owner.storeyId, outline: { points: [...path.points], bulges: [...path.bulges] } },
      ctx,
    );
    let m = putElements(model, [w]);
    if (p.deleteDraft) {
      const { [d.id]: _gone, ...rest } = m.drafts;
      m = { ...m, drafts: rest };
    }
    return { model: m, created: [w.id] };
  },
});

interface FromRegionParams {
  storeyId: Id;
  typeId: Id;
  point: Vec2;
  height?: HeightBinding;
  status?: Status;
}

export const wallFromRegion = defineCommand<FromRegionParams>({
  name: 'wall.fromRegion',
  label: 'Stěna kouzelnou hůlkou',
  description:
    'Kouzelná hůlka: najde nejmenší uzavřenou oblast kolem bodu, kterou ohraničují 2D čáry podlaží a obrysy ' +
    'stěn, a vytvoří v ní stěnu z obrysu (oblouky po tětivách do 0,5 mm).',
  group: 'Stěna',
  params: S.object({ ...OUTLINE_BASE, point: S.point }, ['storeyId', 'typeId', 'point']),
  run(model, p, ctx) {
    const region = regionAt(model, p.storeyId, p.point) ?? fail('invalid', 'Kolem bodu není uzavřená oblast');
    const outline = { points: region, bulges: region.map(() => 0) };
    const w = outlineWall(model, { ...p, outline }, ctx);
    return { model: putElements(model, [w]), created: [w.id] };
  },
});
