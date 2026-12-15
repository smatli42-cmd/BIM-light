// Společné části příkazů úprav 2D kresby (ED1): položka, kterou jde měnit (zámek, základ 28), nahrazení
// položky několika tvary (první si nechá id, další jsou nové se stejnými vlastnostmi) a schéma „položka +
// místo kliknutí“ pro AI.
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { omitIds } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail, type CommandContext } from '../types.ts';
import { pruneDraftDims } from './prune.ts';
import { draftOf, putDraft } from './shared.ts';

export interface DraftPickParam {
  id: Id;
  /** Místo kliknutí na položce (mm vlastníka). */
  point: Vec2;
}

export const PICK_SCHEMA: JsonSchema = S.object(
  { id: S.id, point: { ...S.point, description: 'místo kliknutí na položce (mm), určí úsek a stranu' } },
  ['id', 'point'],
);

/** Položka, kterou smí úprava změnit. */
export function editableDraft(m: Model, id: Id): DraftItem {
  const d = draftOf(m, id);
  if (d.locked) fail('lock-violation', '2D kresba je zamčená');
  return d;
}

/** Úprava dvou a více položek jen v rámci jednoho vlastníka (půdorys, řez, výkres, razítko; základ 28). */
export function sameOwner(items: readonly DraftItem[]): void {
  const key = (d: DraftItem) => JSON.stringify(d.owner);
  if (items.some((d) => key(d) !== key(items[0] as DraftItem)))
    fail('invalid', 'Položky patří různým výkresům nebo pohledům (půdorys, řez, výkres, razítko)');
}

/** Nová položka se stejnými vlastnostmi jako `like` (odemčená). */
export function addLike(m: Model, like: DraftItem, shape: DraftShape, ctx: CommandContext) {
  const id = ctx.newId();
  return { model: putDraft(m, { ...like, id, shape, locked: false }), id };
}

/** Položka nahrazená tvary: první zůstane pod svým id, další přibudou. */
export function replaceDraft(m: Model, d: DraftItem, shapes: readonly DraftShape[], ctx: CommandContext) {
  const [first, ...rest] = shapes;
  let model = first ? putDraft(m, { ...d, shape: first }) : { ...m, drafts: omitIds(m.drafts, [d.id]) };
  const created: Id[] = [];
  for (const s of rest) {
    const r = addLike(model, d, s, ctx);
    model = r.model;
    created.push(r.id);
  }
  return { model: pruneDraftDims(model), created };
}

/** Položky smazané (spojené do jiné). */
export const dropDrafts = (m: Model, ids: readonly Id[]): Model =>
  pruneDraftDims({ ...m, drafts: omitIds(m.drafts, [...ids]) });
