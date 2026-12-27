// Vestavba spotřebiče s přestavbou skříňky (navrh-linka-spotrebice, přepínač linka-spotrebice): panel řekne jádru, že
// se skříňka smí přizpůsobit, a u myčky do špatné skříňky si pamatuje, co odmítla, aby nabídl opravu tlačítkem.
import {
  arrangeFor,
  bayRefusal,
  templateOf,
  type ApplianceFix,
  type ApplianceProblem,
  type GridPath,
  type Id,
  type ItemTemplateId,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from './session.ts';

export const kitchenFit = (): boolean => flag('linka-spotrebice');

let refused: { readonly cabinetId: Id; readonly template: ItemTemplateId } | null = null;

const typeOf = (template: ItemTemplateId) => {
  const { appliance, name } = templateOf(template);
  return { name, ...(appliance && { appliance }) };
};

/** Přizpůsobí se skříňka spotřebiči sama (nebo aspoň řekne, proč nemůže)? */
export function adapts(s: Session, cabinetId: Id, template: ItemTemplateId, path?: GridPath): boolean {
  if (!kitchenFit()) return false;
  const t = typeOf(template);
  return !!bayRefusal(s.model, t, cabinetId) || !!arrangeFor(s.model, t, cabinetId, path);
}

/** Myčka sem nejde: skříňku nechat, důvod a opravu ukáže panel. true = odmítnuto, příkaz neposílat. */
export function refuse(s: Session, cabinetId: Id, template: ItemTemplateId): boolean {
  refused = null;
  if (!kitchenFit() || !bayRefusal(s.model, typeOf(template), cabinetId)) return false;
  refused = { cabinetId, template };
  s.changed();
  return true;
}

/** Platné odmítnutí skříňky; po změně šířky samo zmizí. */
export function refusalOf(
  s: Session,
  cabinetId: Id,
): (ApplianceProblem & { template: ItemTemplateId }) | null {
  const t = refused?.cabinetId === cabinetId ? refused.template : null;
  const problem = t && bayRefusal(s.model, typeOf(t), cabinetId);
  return t && problem ? { ...problem, template: t } : null;
}

/** Oprava tlačítkem jako jeden krok Zpět; `then` = co má přijít hned po ní (vložit odmítnutou myčku). */
export function applyFix(s: Session, fix: ApplianceFix, then?: () => boolean) {
  const mark = s.editor.mark();
  const ok = fix.commands.every((c) => s.run(c.name, { ...c.params }).ok) && (then?.() ?? true);
  if (ok) s.editor.squash(mark, fix.label);
  else s.editor.rollback(mark);
  s.changed();
}
