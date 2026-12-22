// Volby dialogu Import DXF (docs/navrh-znacky-2d.md 9.1, 9.3): název a cílový rozměr patří jedné značce.
import { WHOLE_DRAWING } from '@bim-light/core';
import { expect, it } from 'vitest';
import { dxfImportUi, dxfOptions, openDxfSample, setDxfImport } from './dxf-import.ts';
import type { Session } from './session.ts';

const opened = () => {
  const s = { changed: () => undefined } as unknown as Session;
  openDxfSample(s);
  return { s, ui: () => dxfImportUi(s)! };
};

it('navrh-znacky-2d / 9.1: jediný blok má jméno bloku, celý výkres jméno souboru, zadané má přednost', () => {
  const { s, ui } = opened();
  setDxfImport(s, { blocks: ['WC_pudorys'] });
  expect(dxfOptions(ui()).name).toBe('WC_pudorys');
  setDxfImport(s, { name: 'Toaleta' });
  expect(dxfOptions(ui()).name).toBe('Toaleta');
  setDxfImport(s, { blocks: [WHOLE_DRAWING] });
  expect(dxfOptions(ui()).name).toBe('Zkušební soubor');
});

it('navrh-znacky-2d / 9.3: jiný výběr bloků zruší cílový rozměr; náhled jiného bloku ho nepřevezme', () => {
  const { s, ui } = opened();
  setDxfImport(s, { blocks: ['WC_pudorys'] });
  setDxfImport(s, { width: 500 });
  expect(dxfOptions(ui()).width).toBe(500);
  expect(dxfOptions(ui(), ['WC_bok']).width).toBeUndefined();
  setDxfImport(s, { blocks: ['WC_bok'] });
  expect(dxfOptions(ui()).width).toBeUndefined();
});
