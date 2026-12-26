// Zakryté dílce jednoho kusu nábytku v jednom pohledu (připomínka uživatele 2026-12-26, bod 8): přepis položek kresby
// prvku v pohledu (patro 6), ne nový mechanismus. Styl a ostatní kusy zůstávají, jak jsou.
import { assemblyMembers } from '../../furniture-assembly/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { omitIds, putView } from '../../model/update.ts';
import type { ItemValues } from '../../style/items/types.ts';
import type { GraphicEffect } from '../../style/types.ts';
import { HIDDEN_PART_ITEMS } from '../../view/hidden-parts.ts';
import { putSection } from '../section/section.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

type Overrides = Readonly<Record<Id, GraphicEffect>>;

/** Přepis prvku s přepnutými zakrytými čarami; prázdný přepis = undefined. */
function withLines(old: GraphicEffect | undefined, shown: boolean | null): GraphicEffect | undefined {
  const { items: was, ...rest } = old ?? {};
  const lines = HIDDEN_PART_ITEMS.map((key): [string, ItemValues[string]] => {
    const { visible: _v, ...own } = was?.[key] ?? {};
    return [key, shown === null ? own : { ...own, visible: shown }];
  });
  const items: ItemValues = {
    ...omitIds(was ?? {}, [...HIDDEN_PART_ITEMS]),
    ...Object.fromEntries(lines.filter(([, own]) => Object.keys(own).length)),
  };
  const next = { ...rest, ...(Object.keys(items).length && { items }) };
  return Object.keys(next).length ? next : undefined;
}

/** Kusy, kterých se přepis týká: sestava = její členové. */
const piecesOf = (m: Model, id: Id): readonly Id[] => {
  const assembly = m.furnitureAssemblies[id];
  if (assembly) return assemblyMembers(m, assembly).map((c) => c.id);
  return m.cabinets[id] || m.items[id] ? [id] : fail('not-found', `Kus nábytku ${id} neexistuje`);
};

export const viewSetHiddenParts = defineCommand<{ viewId: Id; elementIds: Id[]; shown: boolean | null }>({
  name: 'view.setHiddenParts',
  label: 'Zakryté dílce kusu v pohledu',
  description:
    'Vypne nebo zapne čárkované zakryté dílce (police za dvířky, nohy a sokl pod deskou) jen u vybraných kusů nábytku ' +
    'a jen v tomto pohledu (půdorys nebo řez / pohled). shown: false = nekreslit, true = kreslit, null = podle stylu. ' +
    'Ostatní kusy ani jiné pohledy se nezmění.',
  group: 'Zobrazení',
  params: S.object(
    {
      viewId: { ...S.id, description: 'id půdorysu, řezu nebo pohledu' },
      elementIds: {
        type: 'array',
        items: S.id,
        minItems: 1,
        description: 'skříně, stoly, předměty, sestavy',
      },
      shown: { oneOf: [{ type: 'boolean' }, { type: 'null' }] },
    },
    ['viewId', 'elementIds', 'shown'],
  ),
  examples: [{ viewId: 'VIEW_ID', elementIds: ['CABINET_ID'], shown: false }],
  run(m, p) {
    const [view, section] = [m.views[p.viewId], m.sections[p.viewId]];
    const old: Overrides =
      (view ?? section)?.elementOverrides ?? fail('not-found', `Půdorys ani řez ${p.viewId} neexistuje`);
    const ids = p.elementIds.flatMap((id) => piecesOf(m, id));
    const elementOverrides = ids.reduce((all: Overrides, id) => {
      const next = withLines(all[id], p.shown);
      return next ? { ...all, [id]: next } : omitIds(all, [id]);
    }, old);
    if (view) return { model: putView(m, { ...view, elementOverrides }) };
    return section ? { model: putSection(m, { ...section, elementOverrides }) } : { model: m };
  },
});
