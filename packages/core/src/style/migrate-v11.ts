// Migrace zobrazení 11 → 12 (písmo výkresu, pokyn uživatele 2026-11-30): každý styl dostane písmo výkresu
// ISOCPEUR a nastavení kót písmo čísla null (= písmo výkresu) – vzhled se nezmění.
import { DEFAULT_DRAWING_FONT } from './drawing-font.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function styleV12(s: Obj): Obj {
  const dim = isObj(s['dimension']) ? { dimension: { fontFamily: null, ...s['dimension'] } } : {};
  return { drawingFont: DEFAULT_DRAWING_FONT, ...s, ...dim };
}

export function displayV11toV12(data: Obj): Obj {
  const styles = data['styles'];
  if (!isObj(styles)) return data;
  const next = Object.fromEntries(Object.entries(styles).map(([id, s]) => [id, isObj(s) ? styleV12(s) : s]));
  return { ...data, styles: next };
}

/** Projekt 56 → 57: totéž v nastavení zobrazení projektu. */
export function projectV56toV57(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display)) return data;
  return { ...data, display: { ...displayV11toV12(display), schemaVersion: 12 } };
}
