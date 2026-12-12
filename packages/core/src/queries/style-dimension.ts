// Dotaz pro AI (pokyn uživatele 2026-11-30): nastavení kót stylu nebo pohledu – hodnoty, české názvy a
// výchozí hodnoty (ČSN). Změna: příkaz style.setDimensionSettings.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import {
  DIMENSION_LABELS,
  MARKER_LABELS,
  dimensionDefaults,
  resolveDimensionSettings,
} from '../style/dimension-settings.ts';
import { COMMON_FONTS, styleDrawingFont } from '../style/drawing-font.ts';
import { styleTextSettings } from '../style/text-settings.ts';
import { defineQuery } from './types.ts';

export const styleDimensionSettings = defineQuery<{ styleId?: string; viewId?: string }, unknown>({
  name: 'style.dimensionSettings',
  label: 'Nastavení kót',
  description:
    'Nastavení kót stylu styleId nebo stylu pohledu / řezu viewId: settings (zakončení, pera, číslo, odkazové ' +
    'čáry, jednotky, písmo), defaults (výchozí podle ČSN), labels (české názvy), markers (druhy zakončení), ' +
    'drawingFont (písmo výkresu stylu, změna style.setDrawingFont), textSettings (výchozí výška a písmo ' +
    'textů a popisek 2D kresby, změna style.setTextSettings), commonFonts (běžná písma) a levelMarkFilled ' +
    '(plné praporky výškových kót v řezech, změna style.setLevelMarkFill). ' +
    'Bez parametrů styl prvního pohledu. Změna: style.setDimensionSettings.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id, viewId: S.id }, []),
  run(m, p) {
    const view = p.viewId
      ? (m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`))
      : undefined;
    const styleId = p.styleId ?? view?.styleId ?? Object.values(m.views)[0]?.styleId ?? '';
    const style = m.display.styles[styleId] ?? fail('not-found', `Styl ${styleId} neexistuje`);
    return {
      styleId: style.id,
      styleName: style.name,
      settings: resolveDimensionSettings(m.display, style),
      defaults: dimensionDefaults(m.display.paperSizes),
      labels: DIMENSION_LABELS,
      markers: MARKER_LABELS,
      drawingFont: styleDrawingFont(style),
      textSettings: styleTextSettings(style),
      levelMarkFilled: style.levelMarkFilled === true,
      commonFonts: COMMON_FONTS,
    };
  },
});
