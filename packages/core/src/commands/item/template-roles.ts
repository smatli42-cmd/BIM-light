// Skupiny materiálu vlastní šablony (role dílů): založit, přejmenovat, zrušit. Materiál samotný patří typu předmětu.
import type { Id } from '../../ids/index.ts';
import { rolesOfPart } from '../../item-template/cushion-types.ts';
import type { CustomTemplateDef } from '../../item-template/custom-types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP } from './shared.ts';
import { editTemplate } from './template-edit.ts';

/** Klíč nové skupiny z názvu (bez diakritiky, volný). */
function roleKey(t: CustomTemplateDef, label: string): string {
  const base =
    label
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-') || 'role';
  let key = base;
  for (let n = 2; t.roles.some((r) => r.key === key); n++) key = `${base}-${n}`;
  return key;
}

export const itemTemplateSetRole = defineCommand<{ id: Id; key?: string; label: string }>({
  name: 'itemTemplate.setRole',
  label: 'Skupina materiálu šablony',
  description:
    'Přidá skupinu materiálu vlastní šablony (bez key), nebo přejmenuje skupinu key na label. Díl do skupiny zařadí ' +
    'itemTemplate.setPart { role }, materiál skupiny určuje typ (itemType.update › materials). Vrací role.',
  group: GROUP,
  params: S.object(
    { id: S.id, key: { type: 'string', description: 'klíč skupiny' }, label: { type: 'string' } },
    ['id', 'label'],
  ),
  run(model, p) {
    const label = p.label.trim();
    if (!label) fail('invalid-params', 'label: skupina potřebuje název');
    let role = p.key ?? '';
    const r = editTemplate(model, p.id, (t) => {
      if (p.key && !t.roles.some((x) => x.key === p.key))
        fail('not-found', `Skupina ${p.key} v šabloně není`);
      role = p.key ?? roleKey(t, label);
      const roles = p.key
        ? t.roles.map((x) => (x.key === p.key ? { ...x, label } : x))
        : [...t.roles, { key: role, label }];
      return { ...t, roles };
    });
    return { ...r, output: { role } };
  },
});

export const itemTemplateRemoveRole = defineCommand<{ id: Id; key: string }>({
  name: 'itemTemplate.removeRole',
  label: 'Odebrat skupinu materiálu',
  description: 'Odebere skupinu materiálu vlastní šablony, ve které už není žádný díl.',
  group: GROUP,
  params: S.object({ id: S.id, key: { type: 'string' } }, ['id', 'key']),
  run: (model, p) =>
    editTemplate(model, p.id, (t) => {
      const used = t.parts.filter((x) => rolesOfPart(x).includes(p.key)).map((x) => x.name);
      if (used.length)
        fail('invalid-params', `Skupinu používají díly ${used.join(', ')} – nejdřív je přeřaď`);
      return { ...t, roles: t.roles.filter((r) => r.key !== p.key) };
    }),
});

export const TEMPLATE_ROLE_COMMANDS = [itemTemplateSetRole, itemTemplateRemoveRole];
