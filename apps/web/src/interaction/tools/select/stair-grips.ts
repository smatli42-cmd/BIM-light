// Úchopy vybraného schodiště: body zadané čáry (stair.update › points, S2) a za nimi osy sloupků pod podestou
// (stair.updateSupport › point, S5a) – stejné příkazy jako AI (základ 6).
import type { Id, Model, Vec2 } from '@bim-light/core';

/** Body úchopů: nejdřív body čáry, pak sloupky v pořadí `supports`. */
export const stairGripPoints = (m: Model, id: Id): Vec2[] => {
  const st = m.stairs[id];
  return st ? [...st.points, ...st.supports.map((x) => x.point)] : [];
};

/** Příkaz pro tažení úchopu index do bodu point. */
export function stairGripCommand(
  m: Model,
  id: Id,
  index: number,
  point: Vec2,
): [string, Record<string, unknown>] {
  const pts = m.stairs[id]?.points ?? [];
  if (index >= pts.length) return ['stair.updateSupport', { stairId: id, index: index - pts.length, point }];
  return ['stair.update', { stairId: id, points: pts.map((q, i) => (i === index ? point : q)) }];
}
