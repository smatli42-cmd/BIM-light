// Dotazy na vlastní šablony předmětů (navrh-p2b-sablony 6.2, PS2): definice, výpočet pro míry (předem, bez
// zápisu) a kde je šablona použitá. AI s nimi ladí šablonu, než ji uloží (základ 15).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { furnitureMarks } from '../furniture/marks.ts';
import type { CustomTemplate, CustomTemplateDef } from '../item-template/custom-types.ts';
import { evaluateTemplate } from '../item-template/evaluate-template.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const templateIn = (m: Model, id: string): CustomTemplate =>
  m.itemTemplates?.[id] ?? fail('not-found', `Šablona předmětu ${id} neexistuje`);

export const itemTemplateGet = defineQuery<{ id: string }, unknown>({
  name: 'itemTemplate.get',
  label: 'Šablona předmětu',
  description:
    'Celá definice vlastní šablony předmětu (míry, vztahy, kontroly, role, díly) – podklad pro update.',
  group: 'Nábytek',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => templateIn(m, p.id),
});

export const itemTemplateEvaluate = defineQuery<
  { id?: string; definition?: CustomTemplateDef; params?: Record<string, unknown> },
  unknown
>({
  name: 'itemTemplate.evaluate',
  label: 'Výpočet šablony předmětu',
  description:
    'Spočítá vlastní šablonu (uloženou id, nebo neuloženou definition) pro míry params (chybějící = ' +
    'výchozí): values (míry a odvozené hodnoty), parts (díly na čísla: part, name, role, x, y, z, dx, dy, ' +
    'dz, r, cut = výřez), envelope (w × d × h), adjusted (míry upravené na rozsah), issues (chyby s cestou ' +
    'a znakem), failed (nesplněné kontroly). Nic neukládá.',
  group: 'Nábytek',
  params: S.object(
    {
      id: S.id,
      definition: { type: 'object', description: 'neuložená definice (tvar jako itemTemplate.create)' },
      params: { type: 'object', description: 'míry, chybějící = výchozí' },
    },
    [],
  ),
  run: (m, p) => {
    const d = p.definition ?? (p.id ? templateIn(m, p.id) : fail('invalid-params', 'id nebo definition'));
    const e = evaluateTemplate(d, p.params ?? {});
    return {
      values: e.values,
      parts: e.solids,
      envelope: e.envelope,
      adjusted: e.adjusted,
      issues: e.issues,
      failed: e.failed,
    };
  },
});

export const itemTemplateUsage = defineQuery<{ id: string }, unknown>({
  name: 'itemTemplate.usage',
  label: 'Použití šablony předmětu',
  description:
    'Typy podle vlastní šablony (id, mark, name) a jejich kusy (id, označení N…, stale = chyba po změně).',
  group: 'Nábytek',
  params: S.object({ id: S.id }, ['id']),
  run: (m, p) => {
    templateIn(m, p.id);
    const marks = furnitureMarks(m);
    const types = Object.values(m.itemTypes).filter((t) => 'custom' in t.source && t.source.custom === p.id);
    return types.map((t) => ({
      id: t.id,
      mark: t.mark,
      name: t.name,
      items: Object.values(m.items)
        .filter((it) => it.typeId === t.id)
        .map((it) => ({
          id: it.id,
          mark: marks.get(it.id) ?? null,
          ...(it.stale && { stale: it.stale.message }),
        })),
    }));
  },
});
