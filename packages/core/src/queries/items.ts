// Dotazy na předměty – volný nábytek (návrh volného nábytku 5): šablony s parametry a rozsahy, seznam typů
// a kusů. AI vidí totéž co info box (základ 15).
import { S } from '../commands/schema.ts';
import { itemShape } from '../item/frame.ts';
import { TEMPLATES } from '../item/templates/index.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const matName = (m: Model, id: string | null) => (id ? (m.materials[id]?.name ?? null) : null);

export const itemTemplates = defineQuery<Record<string, never>, unknown>({
  name: 'item.templates',
  label: 'Šablony předmětů',
  description:
    'Šablony volného nábytku: id (pro itemType.create / item.place template), název, předpona označení, ' +
    'parametry (key, label, default, min, max, options, unit) a role materiálů.',
  group: 'Nábytek',
  params: S.object({}, []),
  run: () =>
    Object.values(TEMPLATES).map((t) => ({
      id: t.id,
      name: t.name,
      markPrefix: t.markPrefix,
      ifc: `IfcFurniture.${t.ifcPredefined}`,
      params: t.params,
      roles: t.roles.map((r) => ({ key: r.key, label: r.label })),
    })),
});

export const itemList = defineQuery<{ storeyId?: string; itemId?: string }, unknown>({
  name: 'item.list',
  label: 'Předměty',
  description:
    'Typy předmětů (id, name, mark, template, params = výchozí pro nové kusy, materials role → materiál) a ' +
    'kusy (id, typeId, storeyId, point = střed zadní hrany, rotation, mirrored, elevation, params kusu, ' +
    'size = šířka × hloubka × výška podle šablony).',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, itemId: S.id }, []),
  run: (m: Model, p) => ({
    types: Object.values(m.itemTypes).map((t) => ({
      id: t.id,
      name: t.name,
      mark: t.mark,
      template: t.source.template,
      params: t.params,
      materials: Object.fromEntries(
        Object.entries(t.materials).map(([r, id]) => [r, { id, name: matName(m, id) }]),
      ),
    })),
    items: Object.values(m.items)
      .filter((it) => (!p.storeyId || it.storeyId === p.storeyId) && (!p.itemId || it.id === p.itemId))
      .map((it) => {
        const s = itemShape(m, it);
        return {
          ...it,
          size: s && { width: s.width, depth: s.depth, height: s.height },
        };
      }),
  }),
});
