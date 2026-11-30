// Migrace zobrazení 9 → 10 (pokyn uživatele 2026-11-30: „písmo 1 mm nad kótou“): mezera mezi kótovací
// čarou a číslem se z dosavadní výchozí 0,8 mm změní na 1 mm. Vlastní hodnota uživatele zůstane.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const OLD_GAP = 0.8;
const NEW_GAP = 1;

export function displayV9toV10(data: Obj): Obj {
  const paper = data['paperSizes'];
  if (!isObj(paper) || paper['dimensionTextGap'] !== OLD_GAP) return data;
  return { ...data, paperSizes: { ...paper, dimensionTextGap: NEW_GAP } };
}

/** Projekt 54 → 55: totéž v nastavení zobrazení projektu. */
export function projectV54toV55(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display)) return data;
  return { ...data, display: { ...displayV9toV10(display), schemaVersion: 10 } };
}
