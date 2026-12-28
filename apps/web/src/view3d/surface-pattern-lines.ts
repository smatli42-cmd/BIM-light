// Povrchové šrafy materiálů ve 3D (navrh-povrchove-srafy 5, etapa P4): plochy těles 3D okna (už oříznutá
// kvádrem a řezem) převede na rovinné plochy a jádro (`patternLines3d`) na nich spočítá čáry vzoru – prkna,
// cihly, tašky ve skutečných mm, 2 mm před lícem. Kreslí se jako spáry obkladů (jedna síť úseček na prvek,
// materiál a povrch přetření, režimy Materiály, Bílý model, Skryté hrany). Viditelnost a čára z funkce grafiky (položka
// „Povrchová šrafa“ druhu prvku), volba 3D pohledu ji vypne / zapne.
import { elementPatterns3d, patternLines3d, type Model, type View3d } from '@bim-light/core';
import type { JointLines } from './joint-lines.ts';
import { type Solid, solidFaces } from '@bim-light/core/solids-3d';

/** Čáry povrchových šraf těles 3D okna: jedna síť na prvek, materiál vrstvy a povrch přetření. */
export function surfacePatternLines(model: Model, view: View3d, solids: readonly Solid[]): JointLines[] {
  const byKey = new Map<string, { elementId: string; materialId: string | null; solids: Solid[] }>();
  for (const s of solids) {
    const key = `${s.elementId}|${s.materialId ?? ''}`;
    const g = byKey.get(key) ?? { elementId: s.elementId, materialId: s.materialId, solids: [] };
    g.solids.push(s);
    byKey.set(key, g);
  }
  return [...byKey.entries()].flatMap(([key, g]): JointLines[] => {
    // Nejdřív levná otázka „má prvek a materiál vzor?“, plochy těles až potom (kontrola P1–P4: výkon).
    const style = elementPatterns3d(model, view, g.elementId, g.materialId);
    if (!style) return [];
    const faces = g.solids.flatMap(solidFaces);
    return patternLines3d(faces, style).map(({ stroke, paint, positions }) => ({
      // Přetřená plocha má síť se svým povrchem v id: změna přetření ostatní sítě prvku nepřejmenuje.
      id: `pattern:${key}${paint ? `|${paint}` : ''}`,
      roomId: g.elementId,
      color: stroke.color,
      pen: stroke.pen,
      count: positions.length / 6,
      positions,
    }));
  });
}
