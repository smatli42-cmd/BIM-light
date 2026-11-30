// Migrace zobrazení 10 → 11 (nastavení kót, pokyn uživatele 2026-11-30): každý styl dostane úplné nastavení
// kót z dosavadních velikostí na papíře projektu – vzhled kót se nezmění, jen jde nově upravit ve stylu.
import { dimensionDefaults } from './dimension-settings.ts';
import { PAPER_SIZES } from './presets/defaults.ts';
import type { PaperSizes } from './types.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function displayV10toV11(data: Obj): Obj {
  const styles = data['styles'];
  if (!isObj(styles)) return data;
  const paper = { ...PAPER_SIZES, ...(isObj(data['paperSizes']) ? data['paperSizes'] : {}) } as PaperSizes;
  const defaults = dimensionDefaults(paper);
  const next = Object.fromEntries(
    Object.entries(styles).map(([id, s]) =>
      isObj(s)
        ? [id, { ...s, dimension: { ...defaults, ...(isObj(s['dimension']) ? s['dimension'] : {}) } }]
        : [id, s],
    ),
  );
  return { ...data, styles: next };
}

/** Projekt 55 → 56: totéž v nastavení zobrazení projektu. */
export function projectV55toV56(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display)) return data;
  return { ...data, display: { ...displayV10toV11(display), schemaVersion: 11 } };
}
