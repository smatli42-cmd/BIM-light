// Položky kresby se zakrytými dílci nábytku a jejich stav u jednoho kusu v pohledu (view.setHiddenParts).
import { cabinetFacts } from '../cabinet/draw-view.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';

/** Čárkované zakryté dílce skříně a stolu v půdorysu, v řezu a v pohledu, nohy za lištou a podnož předmětu. */
export const HIDDEN_PART_ITEMS = [
  'cabinet.hidden',
  'cabinet.viewHidden',
  'cabinet.viewLegsHidden',
  'item.hidden',
] as const;

/** Kreslí se v pohledu zakryté dílce kusu? Předmět: jen podle přepisu (jinak ano, výchozí vzhled). */
export function hiddenPartsShown(m: Model, viewId: Id, id: Id): boolean {
  const view = m.views[viewId] ?? m.sections[viewId];
  if (!view) return false;
  const c = m.cabinets[id];
  if (!c) return view.elementOverrides[id]?.items?.['item.hidden']?.visible ?? true;
  const g = resolveGraphics(m.display, view, cabinetFacts(c, m));
  return !!g.item(m.views[viewId] ? 'cabinet.hidden' : 'cabinet.viewHidden');
}
