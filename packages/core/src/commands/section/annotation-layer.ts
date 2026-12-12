// Skupina anotací nové kóty, výškové kóty a popisu skladby v řezu (základ 28, STAV-interier 5): skupina
// anotací v řezu podle stylu (`sectionAnnotationLayerId` – sada Nábytek má vlastní, aby šly značky řezů skrýt
// bez kót interiéru; připomínka uživatele 2026-12-12), jinak společná skupina řezů, pokud je v řezu vidět
// (dosavadní chování), jinak výchozí skupina stylu řezu.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SECTION_LAYER } from '../../style/presets/defaults.ts';
import type { Section } from '../../section/types.ts';
import { layerState, styleOfView } from '../../view/effective.ts';

export function sectionAnnotationLayer(m: Model, s: Section | undefined, given?: Id): Id {
  if (given) return given;
  if (!s || !m.display.styles[s.styleId]) return SECTION_LAYER.id;
  const style = styleOfView(m.display, s);
  const own = style.sectionAnnotationLayerId;
  if (own && m.display.layers[own]) return own;
  if (layerState(m.display, s, SECTION_LAYER.id).visible) return SECTION_LAYER.id;
  return style.defaultAnnotationLayerId;
}
