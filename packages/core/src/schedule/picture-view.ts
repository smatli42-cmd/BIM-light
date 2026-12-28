// Pohled, ve kterém vzniká obrázek výkazu: styl projektu bez místních úprav, všechny stavy stejně.
import type { Model } from '../model/types.ts';
import { drawingStyleId } from '../style/drawing-style.ts';
import { PHASE_ALL } from '../view/effective.ts';
import type { GraphicView } from '../view/types.ts';

export const pictureView = (m: Model): GraphicView => ({
  name: 'výpis',
  styleId: drawingStyleId(m),
  local: {},
  elementOverrides: {},
  phaseFilterId: PHASE_ALL,
  temporary: null,
  hiddenElements: [],
  layerCombinationId: null,
});
