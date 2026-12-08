// Nástroje okna výkresu obkladu (návrh ovládání výkresu obkladu VO1): jeden aktivní nástroj, výchozí Výběr.
// Stav se skládá z polí `ElevationEdit` (kreslení, výběr bodu počátku, štětec); tady je jediné místo, které
// ho čte a přepíná. Po akci se nástroj vrátí na Výběr, když není zamčený (Revit Modify, Rozhodl Code 1).
import type { ElevationEdit } from './elevation-edit.ts';

export type ElevationTool = 'select' | 'divide' | 'rect' | 'origin' | 'brush';

/** Aktivní nástroj okna. */
export function activeTool(e: ElevationEdit): ElevationTool {
  if (e.pickOrigin) return 'origin';
  if (e.draw) return e.draw;
  if (e.brush !== undefined) return 'brush';
  return 'select';
}

/** Zapne nástroj (jiné vypne); štětec bez typu vezme `brush` (null = bez úpravy). */
export function setTool(e: ElevationEdit, tool: ElevationTool, brush: string | null = null): void {
  delete e.draw;
  delete e.pickOrigin;
  delete e.menu;
  if (tool !== 'brush') delete e.brush;
  if (tool === 'divide' || tool === 'rect') e.draw = tool;
  else if (tool === 'origin') e.pickOrigin = true;
  else if (tool === 'brush' && e.brush === undefined) e.brush = brush;
}

/** Po dokončené akci (dělení, obdélník, počátek): zpět na Výběr, pokud nástroj není zamčený. */
export function actionDone(e: ElevationEdit): void {
  if (!e.lock) setTool(e, 'select');
}

/** Zámek nástroje (L / tlačítko): po akci nástroj zůstane. */
export function toggleLock(e: ElevationEdit) {
  e.lock = !e.lock;
}
