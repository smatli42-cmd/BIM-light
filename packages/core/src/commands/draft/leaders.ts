// Další odkazové čáry popisky (připomínka uživatele 2026-12-26, bod 10; Revit Add Leader, AutoCAD MLEADER): jeden text,
// dvě i víc čar ze společného zalomení. Hroty se posouvají úchyty jako první hrot.
import type { Vec2 } from '../../geometry/index.ts';
import { viewScale } from '../../drafting/text.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { draftOf, putDraft } from './shared.ts';

type Label = Extract<DraftShape, { kind: 'label' }>;

function labelOf(m: Model, id: Id): { d: DraftItem; s: Label } {
  const d = draftOf(m, id);
  if (d.shape.kind !== 'label') fail('invalid', 'Odkazovou čáru má jen popiska');
  const s = d.shape as Label;
  if (s.link) fail('invalid', 'Popiska kusu ukazuje na svůj kus; víc čar má jen obyčejná popiska');
  if (d.locked) fail('lock-violation', '2D kresba je zamčená');
  return { d, s };
}

/** Výchozí místo dalšího hrotu: 8 mm papíru pod posledním. */
function nextTip(m: Model, d: DraftItem, s: Label): Vec2 {
  const last = s.tips?.at(-1) ?? s.tip;
  const o = d.owner;
  const view =
    o.kind === 'section'
      ? m.sections[o.sectionId]
      : o.kind === 'storey'
        ? Object.values(m.views).find((v) => v.storeyId === o.storeyId)
        : undefined;
  return { x: last.x, y: last.y - 8 * viewScale(view ?? {}) };
}

export const draftAddLeader = defineCommand<{ draftId: Id; point?: Vec2 }>({
  name: 'draft.addLeader',
  label: 'Přidat odkazovou čáru',
  description:
    'Přidá popisce 2D kresby další odkazovou čáru ze stejného zalomení: point = hrot nové čáry (souřadnice kresby jako ' +
    'tip); chybí = kousek pod posledním hrotem. Posun textu hroty nechá na místě, posun celé popisky je vezme s sebou.',
  group: 'Kresba 2D',
  params: S.object({ draftId: S.id, point: S.point }, ['draftId']),
  examples: [{ draftId: 'DRAFT_ID', point: { x: 1200, y: 400 } }],
  run(model, p) {
    const { d, s } = labelOf(model, p.draftId);
    const tips = [...(s.tips ?? []), p.point ?? nextTip(model, d, s)];
    return { model: putDraft(model, { ...d, shape: { ...s, tips } }) };
  },
});

export const draftRemoveLeader = defineCommand<{ draftId: Id; index?: number }>({
  name: 'draft.removeLeader',
  label: 'Odebrat odkazovou čáru',
  description:
    'Odebere popisce jednu odkazovou čáru: index od 0 (0 = první hrot tip, dál tips); chybí = poslední přidaná. ' +
    'Jediná čára odebrat nejde.',
  group: 'Kresba 2D',
  params: S.object({ draftId: S.id, index: { type: 'integer', minimum: 0 } }, ['draftId']),
  examples: [{ draftId: 'DRAFT_ID' }],
  run(model, p) {
    const { d, s } = labelOf(model, p.draftId);
    const all = [s.tip, ...(s.tips ?? [])];
    const gone = p.index ?? all.length - 1;
    if (all.length < 2) fail('invalid', 'Popiska má jen jednu odkazovou čáru');
    if (gone >= all.length) fail('invalid', `Popiska má ${all.length} odkazové čáry (index od 0)`);
    const [tip = s.tip, ...tips] = all.filter((_, i) => i !== gone);
    const { tips: _old, ...rest } = s;
    return { model: putDraft(model, { ...d, shape: { ...rest, tip, ...(tips.length && { tips }) } }) };
  },
});

export const LEADER_COMMANDS = [draftAddLeader, draftRemoveLeader] as const;
