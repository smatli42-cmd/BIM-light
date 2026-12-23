// JPEG logo v PDF (zadání exportu PDF 2026-12-22, bod 7: v souboru nic osobního navíc).
import { describe, expect, it } from 'vitest';
import { cleanJpeg } from './jpeg.ts';

const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const part = (marker: number, body: readonly number[]) => [
  0xff,
  marker,
  (body.length + 2) >> 8,
  (body.length + 2) & 255,
  ...body,
];
/** Exif s jedinou položkou „otočení“ a jménem autora za ní. */
const exif = (turn: number) => [
  ...text('Exif'), 0, 0, ...text('MM'), 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0,
  ...text('Autor Vzor'),
]; // prettier-ignore
const START = [0xff, 0xd8];
const JFIF = part(0xe0, text('JFIF'));
const ADOBE = part(0xee, text('Adobe'));
const SCAN = [...part(0xda, [1]), 7, 0xff, 0, 9, 0xff, 0xd9];

describe('export PDF: logo JPEG', () => {
  it('export PDF 7: údaje o fotce a komentář zmizí, obraz a barevné značky zůstanou', () => {
    const file = [...START, ...JFIF, ...part(0xe1, exif(1)), ...part(0xfe, text('pozn')), ...ADOBE, ...SCAN];
    const r = cleanJpeg(Uint8Array.from(file));
    expect([...r.bytes]).toEqual([...START, ...JFIF, ...ADOBE, ...SCAN]);
    expect(r.swapped).toBe(false);
  });

  it('export PDF 3: otočení z Exif se použije při kreslení', () => {
    const r = cleanJpeg(Uint8Array.from([...START, ...part(0xe1, exif(6)), ...SCAN]));
    expect(r.swapped).toBe(true);
    // Levý horní roh uložené fotky (0, 1) je po otočení vpravo nahoře (1, 1).
    const [a, b, c, d, e, f] = r.turn as [number, number, number, number, number, number];
    expect([a * 0 + c * 1 + e, b * 0 + d * 1 + f]).toEqual([1, 1]);
  });

  it('export PDF 8: useknutý soubor nespadne', () => {
    expect([...cleanJpeg(Uint8Array.from([...START, 0xff, 0xe1, 9, 9, 1])).bytes]).toHaveLength(7);
  });
});
