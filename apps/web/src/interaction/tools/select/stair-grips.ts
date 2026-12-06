// Úchopy vybraného schodiště: body zadané čáry (stair.update › points, S2) a za nimi osy sloupků pod podestou
// (stair.updateSupport › point, S5a) – stejné příkazy jako AI (základ 6). Schodiště se stopou po zónách body
// čáry nenabízí (tažení by stopu vytvořilo znovu z čáry); úchopy okrajů zón přijdou v K1b.
import type { Id, Model, Stair, Vec2 } from '@bim-light/core';

/** Body čáry, které jdou táhnout (jen stopa z čáry). */
const linePoints = (st: Stair | undefined): readonly Vec2[] =>
  st && st.footprintFrom !== 'zones' ? st.points : [];

/** Body úchopů: nejdřív body čáry, pak sloupky v pořadí `supports`. */
export const stairGripPoints = (m: Model, id: Id): Vec2[] => {
  const st = m.stairs[id];
  return st ? [...linePoints(st), ...st.supports.map((x) => x.point)] : [];
};

/** Příkaz pro tažení úchopu index do bodu point. */
export function stairGripCommand(
  m: Model,
  id: Id,
  index: number,
  point: Vec2,
): [string, Record<string, unknown>] {
  const pts = linePoints(m.stairs[id]);
  if (index >= pts.length) return ['stair.updateSupport', { stairId: id, index: index - pts.length, point }];
  return ['stair.update', { stairId: id, points: pts.map((q, i) => (i === index ? point : q)) }];
}

/**
 * Odkud vede pomocná čára při tažení úchopu (fronta R1204-9): bod čáry od předchozího bodu (čára je otevřená,
 * první bod žádnou), sloupek od své původní polohy.
 */
export function stairGripFrom(m: Model, id: Id, index: number): Vec2 | null {
  const st = m.stairs[id];
  if (!st) return null;
  const pts = linePoints(st);
  if (index >= pts.length) return st.supports[index - pts.length]?.point ?? null;
  return index > 0 ? (pts[index - 1] ?? null) : null;
}
