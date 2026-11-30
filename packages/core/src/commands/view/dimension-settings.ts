// Nastavení kót ve stylu (pokyn uživatele 2026-11-30): zakončení, pera, číslo, odkazové čáry, jednotky –
// obdoba Revit Dimension Type. Platí pro všechny pohledy a řezy se stylem; stejné pro myš (dialog Nastavení
// kót) i AI (dotaz style.dimensionSettings). Nemění prvky modelu (základ 31).
import type { Id } from '../../ids/index.ts';
import { setDisplay } from '../../model/update.ts';
import { DIMENSION_SETTINGS_SCHEMA } from '../../style/dimension-schema.ts';
import { dimensionDefaults, type DimensionSettings } from '../../style/dimension-settings.ts';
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
    const next = { ...style, dimension: { ...base, ...p.settings } };
    return { model: setDisplay(model, { ...d, styles: { ...d.styles, [style.id]: next } }) };
  },
});
