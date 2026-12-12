// Nastavení kót ve stylu (pokyn uživatele 2026-11-30): zakončení, pera, číslo, odkazové čáry, jednotky –
// obdoba Revit Dimension Type. Platí pro všechny pohledy a řezy se stylem; stejné pro myš (dialog Nastavení
// kót) i AI (dotaz style.dimensionSettings). Nemění prvky modelu (základ 31).
import type { Id } from '../../ids/index.ts';
import { setDisplay } from '../../model/update.ts';
import { DIMENSION_SETTINGS_SCHEMA } from '../../style/dimension-schema.ts';
import { dimensionDefaults, type DimensionSettings } from '../../style/dimension-settings.ts';
import { cleanFontName, DEFAULT_DRAWING_FONT } from '../../style/drawing-font.ts';
import type { TextSettings } from '../../style/text-settings.ts';
import { styleOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';

export const styleSetDimensionSettings = defineCommand<{
  styleId: Id;
  settings: Partial<DimensionSettings>;
  reset?: boolean;
}>({
  name: 'style.setDimensionSettings',
  label: 'Nastavení kót',
  description:
    'Nastaví vzhled kót ve stylu najednou: zakončení (šikmá čárka / tečka / šipka), velikost, pera čar, ' +
    'výšku a tučnost čísla, mezeru čísla nad čarou, mezeru a přesah odkazové čáry, přesah kótovací čáry, ' +
    'pevnou délku odkazové čáry, jednotky a zaokrouhlení. Chybějící položka zůstane; reset = nejdřív výchozí ' +
    '(ČSN). Platí pro půdorys i řez se stylem; stav: dotaz style.dimensionSettings.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      settings: DIMENSION_SETTINGS_SCHEMA,
      reset: { type: 'boolean', description: 'nejdřív vrátit výchozí nastavení' },
    },
    ['styleId', 'settings'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const d = model.display;
    const base = p.reset
      ? dimensionDefaults(d.paperSizes)
      : { ...dimensionDefaults(d.paperSizes), ...style.dimension };
    const font = p.settings.fontFamily;
    const settings =
      font === undefined ? p.settings : { ...p.settings, fontFamily: font ? cleanFontName(font) : null };
    const next = { ...style, dimension: { ...base, ...settings } };
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});

export const styleSetDrawingFont = defineCommand<{ styleId: Id; fontFamily: string | null }>({
  name: 'style.setDrawingFont',
  label: 'Písmo výkresu',
  description:
    'Nastaví písmo výkresu stylu (texty z modelu: kóty, popisky, razítka, značky) – jméno rodiny písma ' +
    'nainstalovaného v počítači, např. „Arial Narrow“; null = výchozí ISOCPEUR. Nenainstalované písmo ' +
    'program nahradí (ISOCPEUR → osifont → Arial Narrow). Písmo čísla kót zvlášť: style.setDimensionSettings fontFamily.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      fontFamily: {
        description: 'jméno rodiny písma, null = výchozí (ISOCPEUR)',
        oneOf: [{ type: 'string' }, { type: 'null' }],
      },
    },
    ['styleId', 'fontFamily'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const d = model.display;
    const next = {
      ...style,
      drawingFont: (p.fontFamily && cleanFontName(p.fontFamily)) || DEFAULT_DRAWING_FONT,
    };
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});

export const styleSetTextSettings = defineCommand<{ styleId: Id; settings: Partial<TextSettings> }>({
  name: 'style.setTextSettings',
  label: 'Texty a popisky',
  description:
    'Výchozí výška písma (mm na papíře) a písmo nových textů a popisek 2D kresby ve stylu (obdoba Revit ' +
    'Text Type). fontFamily null = písmo výkresu stylu; platí i pro texty bez vlastního písma. Chybějící ' +
    'položka zůstane; stav: dotaz style.dimensionSettings › textSettings.',
  group: 'Zobrazení',
  params: S.object(
    {
      styleId: S.id,
      settings: S.object(
        {
          height: { type: 'number', minimum: 1, maximum: 20, description: 'výška písma (mm na papíře)' },
          fontFamily: {
            description: 'rodina písma, null = písmo výkresu stylu',
            oneOf: [{ type: 'string' }, { type: 'null' }],
          },
        },
        [],
      ),
    },
    ['styleId', 'settings'],
  ),
  run(model, p) {
    const style = styleOf(model, p.styleId);
    const d = model.display;
    const font = p.settings.fontFamily;
    const settings =
      font === undefined ? p.settings : { ...p.settings, fontFamily: font ? cleanFontName(font) : null };
    const next = { ...style, text: { ...style.text, ...settings } };
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});
