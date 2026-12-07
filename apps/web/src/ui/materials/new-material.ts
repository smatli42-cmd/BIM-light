// Nový materiál z rozhraní (panel i záložka Materiály): jedinečný název „Nový materiál“, kategorie podle
// vybraného materiálu (Revit New Material bere výchozí vzhled; Archicad Nový = kopie vybraného), šedá barva,
// bez šrafy. Vše jedním příkazem material.create (základ 6).
import { NO_HATCH, uniqueName, type Id, type MaterialCategory } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export const NEW_MATERIAL_COLOR = '#c8c8c8';

export function createMaterial(s: Session, category: MaterialCategory = 'Ostatní'): Id | null {
  const name = uniqueName(
    Object.values(s.model.materials).map((m) => m.name),
    'Nový materiál',
  );
  const r = s.run('material.create', { name, category, color: NEW_MATERIAL_COLOR, hatchId: NO_HATCH });
  return r.ok ? (r.created[0] ?? null) : null;
}
