// Výpis podhledů pro rozpočet (podhledy P8): tlačítko ho založí jednou, podruhé otevře tentýž.
import { CEILING_BUDGET, ceilingBudgetOf } from '@bim-light/core';
import { openSchedule } from './section-windows.ts';
import type { Session } from './session.ts';

export function openCeilingBudget(s: Session): void {
  const own = ceilingBudgetOf(s.model);
  if (own) return openSchedule(s, own.id);
  const r = s.run('schedule.create', { ...CEILING_BUDGET, fields: [...CEILING_BUDGET.fields] });
  if (r.ok && r.created[0]) openSchedule(s, r.created[0]);
}
