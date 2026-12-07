// Úchopy vybraného schodiště: u stopy z čáry body zadané čáry (stair.update › points, S2), u stopy po zónách
// hranice zón – konec, začátek, levý a pravý okraj ramene a body obrysu podesty (stair.setFootprint, K1b,
// navrh-schodiste-2 2.3, U6 bod 4) – a za nimi osy sloupků pod podestou (stair.updateSupport, S5a). Stejné
// příkazy jako AI (základ 6), tažení jednoho úchopu = jeden krok Zpět; výpočet tažení je v jádře.
import {
  dragFootprintGrip,
  footprintGrips,
  type FootprintGrip,
  type Id,
  type Model,
  type Stair,
  type Vec2,
} from '@bim-light/core';

/** Body čáry, které jdou táhnout (jen stopa z čáry). */
const linePoints = (st: Stair | undefined): readonly Vec2[] =>
  st && st.footprintFrom !== 'zones' ? st.points : [];

/** Úchopy hranic zón (jen stopa po zónách). */
const zoneGrips = (st: Stair | undefined): readonly FootprintGrip[] =>
  st && st.footprintFrom === 'zones' ? footprintGrips(st.footprint) : [];

/** Body úchopů: body čáry nebo hranice zón, pak sloupky v pořadí `supports`. */
export const stairGripPoints = (m: Model, id: Id): Vec2[] => {
  const st = m.stairs[id];
  if (!st) return [];
  return [...linePoints(st), ...zoneGrips(st).map((g) => g.point), ...st.supports.map((x) => x.point)];
};

/** Příkaz pro tažení úchopu index do bodu point. */
export function stairGripCommand(
  m: Model,
  id: Id,
  index: number,
  point: Vec2,
): [string, Record<string, unknown>] | null {
  const st = m.stairs[id];
  if (!st) return null;
  const pts = linePoints(st);
  const zones = zoneGrips(st);
  if (index < pts.length)
    return ['stair.update', { stairId: id, points: pts.map((q, i) => (i === index ? point : q)) }];
  const g = zones[index - pts.length];
  if (g) {
    const r = dragFootprintGrip(st.footprint, g, point);
    // Tažení, které nejde (text), nic neprovede – žádný prázdný krok Zpět (fronta R1207-2).
    return typeof r === 'string' ? null : ['stair.setFootprint', { stairId: id, zones: r }];
  }
  return ['stair.updateSupport', { stairId: id, index: index - pts.length - zones.length, point }];
}

/**
 * Odkud vede pomocná čára při tažení úchopu (fronta R1204-9): bod čáry od předchozího bodu (čára je otevřená,
 * první bod žádnou), hranice zóny a sloupek od své původní polohy.
 */
export function stairGripFrom(m: Model, id: Id, index: number): Vec2 | null {
  const st = m.stairs[id];
  if (!st) return null;
  const pts = linePoints(st);
  const zones = zoneGrips(st);
  if (index < pts.length) return index > 0 ? (pts[index - 1] ?? null) : null;
  const g = zones[index - pts.length];
  if (g) return g.point;
  return st.supports[index - pts.length - zones.length]?.point ?? null;
}
