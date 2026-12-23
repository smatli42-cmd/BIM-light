// Popisky nábytku vložené do výkresu (2D kresba s vazbou na kus): výběr z parametrů příkazu a jejich úprava.
import type { DraftItem, DraftShape, LabelLink } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putDraft } from '../draft/shared.ts';
import { fail, type CommandResult } from '../types.ts';

export type LinkedLabel = DraftItem & { shape: DraftShape & { kind: 'label'; link: LabelLink } };
export const isLinked = (d: DraftItem): d is LinkedLabel => d.shape.kind === 'label' && !!d.shape.link;

/** Vybrané popisky (id popisek, nebo prvků). */
export function linkedLabels(m: Model, p: { labelIds?: Id[]; elementIds?: Id[] }): LinkedLabel[] {
  if (!p.labelIds === !p.elementIds) fail('invalid-params', 'Zadej labelIds, nebo elementIds');
  const all = p.labelIds
    ? p.labelIds.map((id) => {
        const d = m.drafts[id];
        return d && isLinked(d) ? d : fail('not-found', `Popiska prvku ${id} neexistuje`);
      })
    : Object.values(m.drafts)
        .filter(isLinked)
        .filter((d) => p.elementIds?.includes(d.shape.link.elementId));
  if (!all.length) fail('not-found', 'Prvky nemají popisku (label.add)');
  return all;
}

/** Popisky, které se mají pohnout nebo změnit čáru: zamčená ne. Se `sectionId` jen ty v tomto řezu / pohledu. */
export function targets(
  m: Model,
  p: { labelIds?: Id[]; elementIds?: Id[]; sectionId?: Id | undefined },
): LinkedLabel[] {
  const { sectionId, ...pick } = p;
  const all = linkedLabels(m, pick).filter(
    ({ owner }) => !sectionId || (owner.kind === 'section' && owner.sectionId === sectionId),
  );
  if (!all.length) fail('not-found', 'Prvky v tom výkresu popisku nemají (label.add)');
  if (all.some((d) => d.locked)) fail('lock-violation', 'Popiska je zamčená');
  return all;
}

export const change = (
  m: Model,
  list: readonly LinkedLabel[],
  edit: (d: LinkedLabel) => DraftItem,
): CommandResult => ({
  model: list.reduce((x, d) => putDraft(x, edit(d)), m),
});
