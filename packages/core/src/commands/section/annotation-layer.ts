// Skupina anotací nové kóty, výškové kóty a popisu skladby v řezu (základ 28, STAV-interier 5): společná
// skupina řezů, pokud je v řezu vidět (dosavadní chování), jinak výchozí skupina stylu řezu – v sadě Nábytek
// jsou společné řezy skryté a nová kóta by hned zmizela.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SECTION_LAYER } from '../../style/presets/defaults.ts';
import type { Section } from '../../section/types.ts';
import { layerState, styleOfView } from '../../view/effective.ts';

export function sectionAnnotationLayer(m: Model, s: Section | undefined, given?: Id): Id {
  if (given) return given;
  if (!s || !m.display.styles[s.styleId] || layerState(m.display, s, SECTION_LAYER.id).visible)
    return SECTION_LAYER.id;
  return styleOfView(m.display, s).defaultAnnotationLayerId;
}
