// Piktogramy tříděného odpadu (navrh-atyp-nabytek-2 3.12): vlastní kresby programu, plné plochy jedné barvy. Barva =
// obvyklá barva kontejneru v Česku, platí u potisku a nálepky.
import { svgArt } from './svg.ts';
import type { Art } from './types.ts';

export const SYMBOL_KEYS = ['plast', 'papir', 'sklo', 'bio', 'kovy', 'smes', 'karton'] as const;
export type SymbolKey = (typeof SYMBOL_KEYS)[number];

interface SymbolDef {
  readonly name: string;
  readonly color: string;
  /** Obsah SVG v poli 100 × 100. */
  readonly d: string;
}

export const SYMBOLS: Readonly<Record<SymbolKey, SymbolDef>> = {
  plast: {
    ...{ name: 'plast', color: '#f2b705' },
    // Láhev s víčkem, zúžením a štítkem.
    d:
      'M41 2h18a2 2 0 0 1 2 2v8h-22v-8a2 2 0 0 1 2-2z' +
      'M41 16h18v6c0 7 13 10 13 24c0 6-4 8-4 13s4 7 4 13v20a6 6 0 0 1-6 6h-32a6 6 0 0 1-6-6v-20c0-6 4-8 4-13s-4-7-4-13c0-14 13-17 13-24z' +
      'M36 72v16h28v-16zM37 40h26v5h-26z',
  },
  papir: {
    ...{ name: 'papír', color: '#1f5fae' },
    // List s ohnutým rohem a řádky.
    d:
      'M18 2h42v22h22v70a4 4 0 0 1-4 4h-60a4 4 0 0 1-4-4v-88a4 4 0 0 1 4-4zM65 3l16 16h-16z' +
      'M27 36h42v6h-42zM27 50h42v6h-42zM27 64h42v6h-42zM27 78h26v6h-26z',
  },
  sklo: {
    ...{ name: 'sklo', color: '#2e8b3d' },
    // Láhev na víno a sklenice.
    d:
      'M22 2h14v24c0 8 12 10 12 24v44a4 4 0 0 1-4 4h-30a4 4 0 0 1-4-4v-44c0-14 12-16 12-24zM17 58v20h24v-20z' +
      'M58 38h32c2 20-2 32-13 34v18h10v8h-26v-8h10v-18c-11-2-15-14-13-34zM64 44v8h20v-8z',
  },
  bio: {
    ...{ name: 'bio', color: '#7a4a21' },
    // Jablko s lístkem.
    d:
      'M50 34c8-6 20-8 29-1c11 9 11 30 2 47c-7 13-18 20-27 16c-3-1-5-1-8 0c-9 4-20-3-27-16c-9-17-9-38 2-47c9-7 21-5 29 1z' +
      'M47 30c0-10-3-16-8-22l6-4c5 6 8 14 8 26zM56 24c1-13 11-22 27-21c0 14-10 24-27 21z' +
      'M26 44c-6 6-6 18-2 28l6-2c-3-9-3-17 1-22z',
  },
  kovy: {
    ...{ name: 'kovy', color: '#7d858c' },
    // Plechovka s prolisy.
    d:
      'M50 2c20 0 34 5 34 12s-14 12-34 12s-34-5-34-12s14-12 34-12zM50 8c-14 0-24 3-24 6s10 6 24 6s24-3 24-6s-10-6-24-6z' +
      'M16 23c7 6 20 9 34 9s27-3 34-9v14c-7 5-20 8-34 8s-27-3-34-8z' +
      'M16 43c7 5 20 8 34 8s27-3 34-8v16c-7 5-20 8-34 8s-27-3-34-8z' +
      'M16 65c7 5 20 8 34 8s27-3 34-8v20c0 8-14 13-34 13s-34-5-34-13z',
  },
  smes: {
    ...{ name: 'směs', color: '#2b2b2b' },
    // Zavázaný pytel.
    d:
      'M34 4c5 5 10 1 16 5c6-4 11 0 16-5c2 8-3 14-9 18h-14c-6-4-11-10-9-18zM39 26h22v6h-22z' +
      'M38 36h24c14 8 28 26 28 42c0 14-10 20-22 20h-36c-12 0-22-6-22-20c0-16 14-34 28-42z' +
      'M32 52c-7 7-12 16-12 25h7c0-8 4-15 10-21z',
  },
  karton: {
    ...{ name: 'nápojový karton', color: '#e2711d' },
    // Krabice se stříškou a víčkem.
    d:
      'M26 2h48v10h-48zM24 16h52l10 22h-72zM14 42h72v52a4 4 0 0 1-4 4h-64a4 4 0 0 1-4-4z' +
      'M50 21a6 6 0 1 0 0.01 0zM50 52c-9 11-14 18-14 25a14 14 0 0 0 28 0c0-7-5-14-14-25z',
  },
};

const made = new Map<SymbolKey, Art>();
export function symbolArt(key: SymbolKey): Art {
  let a = made.get(key);
  if (!a) {
    const s = SYMBOLS[key];
    a = svgArt(`<svg viewBox="0 0 100 100"><path fill-rule="evenodd" fill="${s.color}" d="${s.d}"/></svg>`);
    made.set(key, a);
  }
  return a;
}
