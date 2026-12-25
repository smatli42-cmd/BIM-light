import { describe, expect, it } from 'vitest';
import { formatDimension } from '../dimension/format.ts';
import { DEFAULT_DIMENSION_FORMAT, dimensionDefaults } from './dimension-settings.ts';
import { displayV10toV11, projectV55toV56 } from './migrate-v10.ts';
import { PAPER_SIZES } from './presets/defaults.ts';

const fmt = (o: Partial<typeof DEFAULT_DIMENSION_FORMAT>) => ({ ...DEFAULT_DIMENSION_FORMAT, ...o });
type Styles = Record<string, { dimension: Record<string, unknown> }>;

describe('STAV-koty-nastaveni / výchozí hodnoty = dosavadní vzhled (ČSN 01 3420)', () => {
  it('STAV-koty-nastaveni 1–16: šikmá čárka 2 mm, číslo 2,5 mm 1 mm nad čarou, odkazová čára 1 / 1,5 mm, mm', () => {
    expect(dimensionDefaults(PAPER_SIZES)).toEqual({
      marker: 'tick',
      markerSize: 2,
      fontFamily: null,
      textHeight: 2.5,
      textBold: false,
      textGap: 1,
      extensionGap: 1,
      extensionOvershoot: 1.5,
      lineExtension: 0,
      extensionLength: null,
      unit: 'mm',
      decimals: 1,
      trailingZeros: false,
      thousandsSeparator: true,
    });
  });
});

describe('STAV-koty-nastaveni / jednotky a zaokrouhlení', () => {
  it('STAV-koty-nastaveni 13, 16: výchozí mm s mezerou tisíců jako dosud', () => {
    expect(formatDimension(2200)).toBe('2 200');
    expect(formatDimension(12450.25)).toBe('12 450,3');
    expect(formatDimension(900)).toBe('900');
    expect(formatDimension(-1250)).toBe('-1 250');
  });
  it('STAV-koty-nastaveni 13–15: cm a m s desetinnou čárkou, koncové nuly volitelně', () => {
    expect(formatDimension(2200, fmt({ unit: 'cm', decimals: 0 }))).toBe('220');
    expect(formatDimension(2205, fmt({ unit: 'cm', decimals: 1 }))).toBe('220,5');
    expect(formatDimension(2200, fmt({ unit: 'm', decimals: 2 }))).toBe('2,2');
    expect(formatDimension(2200, fmt({ unit: 'm', decimals: 2, trailingZeros: true }))).toBe('2,20');
    expect(formatDimension(12450, fmt({ unit: 'm', decimals: 3, trailingZeros: true }))).toBe('12,450');
  });
  it('STAV-koty-nastaveni 16: bez mezery mezi tisíci', () => {
    expect(formatDimension(12450, fmt({ thousandsSeparator: false }))).toBe('12450');
  });
});

describe('STAV-koty-nastaveni / migrace zobrazení 10 → 11 a projektu 55 → 56', () => {
  it('každý styl dostane úplné nastavení z velikostí na papíře projektu (vzhled beze změny)', () => {
    const out = displayV10toV11({
      paperSizes: { ...PAPER_SIZES, dimensionText: 3.5, dimensionTick: 3 },
      styles: { a: { id: 'a', name: 'Projekt' } },
    });
    const a = (out['styles'] as Styles)['a'];
    expect(a?.dimension).toEqual({
      ...dimensionDefaults(PAPER_SIZES),
      markerPen: null,
      linePen: null,
      extensionPen: null,
      textHeight: 3.5,
      markerSize: 3,
    });
  });
  it('uložené položky stylu zůstanou', () => {
    const out = displayV10toV11({ styles: { a: { id: 'a', dimension: { marker: 'arrow' } } } });
    const a = (out['styles'] as Styles)['a'];
    expect(a?.dimension['marker']).toBe('arrow');
    expect(a?.dimension['textHeight']).toBe(2.5);
  });
  it('projekt 55 → 56 migruje zobrazení a nastaví jeho verzi 11', () => {
    const out = projectV55toV56({ display: { schemaVersion: 10, styles: {} } });
    expect(out['display']).toEqual({ schemaVersion: 11, styles: {} });
  });
});
