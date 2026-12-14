// Nástroje okna výkresu obkladu (návrh ovládání výkresu obkladu VO1): jeden aktivní nástroj, výchozí Výběr.
// Stav se skládá z polí `ElevationEdit` (kreslení, výběr bodu počátku, štětec); tady je jediné místo, které
// ho čte a přepíná. Po akci se nástroj vrátí na Výběr, když není zamčený (Revit Modify, Rozhodl Code 1).
import type { ElevationEdit } from './elevation-edit.ts';
import { flag } from '../flags.ts';

/** Díly a čáry podlahy a stropu jdou vybírat a dělit myší (D3b, přepínač `d3b`). */
export const flatsOn = (): boolean => flag('d3b');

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

/** Směry čáry nástroje Dělit v pořadí přepínání (mezerník dokola, tlačítka ve štítku nástroje). */
export const DIVIDE_DIRS = ['v', 'h', 'free'] as const;
export type DivideDir = (typeof DIVIDE_DIRS)[number];

/**
 * Tlačítko panelu nástrojů okna: Dělit má tři samostatné nástroje podle směru (připomínka uživatele k D2:
 * bez dvojího klikání ikona + směr); ostatní tlačítka = nástroj.
 */
export type ElevationButton = Exclude<ElevationTool, 'divide'> | `divide-${DivideDir}`;

/** Zvýrazněné tlačítko podle stavu (Dělit podle směru – mezerník přepne i ikonu). */
export function activeButton(e: ElevationEdit): ElevationButton {
  const t = activeTool(e);
  return t === 'divide' ? `divide-${e.divideDir ?? 'v'}` : t;
}

/** Směr tlačítka Dělit (null = jiný nástroj). */
export const buttonDir = (b: ElevationButton): DivideDir | null =>
  b.startsWith('divide-') ? (b.slice(7) as DivideDir) : null;

/**
 * Zapne Dělit v daném směru (tlačítko Svisle / Vodorovně / Šikmo ve štítku nebo v panelu dílu);
 * `freeOk` = false (oblouková stěna) šikmo nezapne. Vrátí, zda se směr nastavil.
 */
export function setDivideDir(e: ElevationEdit, dir: DivideDir, freeOk = true): boolean {
  if (dir === 'free' && !freeOk) return false;
  if (activeTool(e) !== 'divide') setTool(e, 'divide');
  e.divideDir = dir;
  return true;
}

/** Mezerník: další směr dokola (svisle → vodorovně → šikmo → svisle); bez šikma na oblouku. */
export function nextDivideDir(e: ElevationEdit, freeOk = true): DivideDir {
  const dirs = DIVIDE_DIRS.filter((d) => freeOk || d !== 'free');
  const i = dirs.indexOf(e.divideDir ?? 'v');
  return dirs[(i + 1) % dirs.length] ?? 'v';
}
