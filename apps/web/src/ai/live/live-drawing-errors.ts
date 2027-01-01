// Co program právě teď neumí spočítat nebo nakreslit, pro app_state (nález ze skutečného projektu, vydání 5 / 6a):
// místnosti se spadlým výpočtem (celý model) a prvky chybějící v kresbě otevřených oken. Výjimka se cestou
// zachytí, takže by se o ní AI z chyb konzole nedozvěděla.
import { allRooms, roomProblem, type LiveAppError } from '@bim-light/core';
import { drawingProblems, problemText } from '../../session/drawing-problems.ts';
import type { Session } from '../../session/session.ts';

export function drawingErrors(s: Session): LiveAppError[] {
  const rooms = allRooms(s.model).flatMap((r) => {
    const why = roomProblem(s.model, r);
    return why === null ? [] : [`Místnost ${r.number} ${r.name} (${r.id}) nejde spočítat – ${why}`];
  });
  // Místnost už v seznamu je, i když chybí také v kresbě.
  const drawn = drawingProblems(s)
    .filter((p) => p.item?.kind !== 'room')
    .map((p) => problemText(p) + (p.item?.id ? ` [${p.item.id}]` : ''));
  const at = new Date().toISOString();
  return [...new Set([...rooms, ...drawn])].map((message) => ({ at, source: 'drawing' as const, message }));
}
