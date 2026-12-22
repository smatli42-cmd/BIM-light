// Jemné úpravy vlastní šablony (navrh-p2b-sablony 6.1, PS6): společná kontrola a zápis. Editor i AI mění jednu věc
// na jeden příkaz (míra, vzorec, díl, kontrola) = jeden krok Zpět; celou definici dál mění itemTemplate.update.
import type { Id } from '../../ids/index.ts';
import type { CustomTemplate, CustomTemplateDef } from '../../item-template/custom-types.ts';
import { evaluateDraft, hasBody } from '../../item-template/edit/draft-eval.ts';
import { formulaProblem } from '../../item-template/edit/formula-problem.ts';
import { formulasOf, parsePath } from '../../item-template/edit/paths.ts';
import { formatIssue, type FormulaIssue } from '../../item-template/formula/ast.ts';
import type { Model } from '../../model/types.ts';
import type { JsonSchema } from '../schema.ts';
import { fail, type CommandResult } from '../types.ts';
import { checkMountsKept, refitTemplate, typesUsing } from './template-refit.ts';
import { templateOfModel } from './template.ts';

export const FORMULA: JsonSchema = {
  oneOf: [{ type: 'string' }, { type: 'number' }],
  description: 'číslo (mm), míra nebo vzorec („výška - deska“)',
};
export const PART_ID: JsonSchema = { type: 'string', description: 'id dílu (itemTemplate.get › parts[].id)' };
export const KEY: JsonSchema = { type: 'string', description: 'jméno míry ve vzorcích („šířka“)' };

/** Chyba výpočtu s názvem dílu místo pořadí („Police – parts[2].dx: …“). */
function readable(d: CustomTemplateDef, i: FormulaIssue): string {
  const n = /^parts\[(\d+)\]/.exec(i.path)?.[1];
  const name = n === undefined ? undefined : d.parts[Number(n)]?.name;
  return name ? `${name} – ${formatIssue(i)}` : formatIssue(i);
}

/** Chyby definice: vzorce i skrytých dílů, výpočet a kontroly při výchozích mírách. */
function draftErrors(d: CustomTemplateDef, m: Model): string[] {
  const e = evaluateDraft(d, {}, m.profiles);
  if (e.issues.length) return e.issues.map((i) => readable(d, i));
  const hidden = formulasOf(d).flatMap((f) => {
    const at = parsePath(d, f.path);
    const p = at && formulaProblem(d, f.formula, at);
    return p ? [`${f.path}: ${p.message}`] : [];
  });
  return [...hidden, ...e.failed.map((f) => `Neplatí kontrola: ${f.message}`)];
}

/** Uloží změněnou definici: kontrola, přepočet typů a kusů, hlášky. */
export function saveDraft(model: Model, old: CustomTemplate, next: CustomTemplateDef): CommandResult {
  const errors = draftErrors(next, model);
  if (errors.length) fail('invalid-params', errors.slice(0, 3).join('; '));
  const t: CustomTemplate = { ...next, id: old.id };
  if (typesUsing(model, t.id).length && !hasBody(t, model.profiles))
    fail('invalid-params', 'Šablonu používají kusy – musí v ní zůstat aspoň jeden viditelný díl');
  checkMountsKept(model, t);
  const saved: Model = { ...model, itemTemplates: { ...model.itemTemplates, [t.id]: t } };
  const r = refitTemplate(model, saved, t);
  return { model: r.model, ...(r.notes.length && { notes: r.notes }) };
}

/** Změna šablony `id` funkcí `change` se zápisem. */
export function editTemplate(
  model: Model,
  id: Id,
  change: (t: CustomTemplate) => CustomTemplateDef,
): CommandResult {
  const t = templateOfModel(model, id);
  return saveDraft(model, t, change(t));
}

/** Objekt bez polí s hodnotou null / undefined (null = „zruš“). */
export function withoutNull<T extends object>(o: T): { [K in keyof T]: Exclude<T[K], null> } {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as never;
}
