import { describe, expect, it } from 'vitest';
import { MemoryPlatform } from './memory-platform.ts';

describe('základ 13 / STAV-koty-nastaveni 17: písma systému přes rozhraní Platform', () => {
  it('seznam písem seřazený; bez písem prázdný (UI pak nabídne běžná písma)', async () => {
    const p = new MemoryPlatform();
    expect(await p.listFonts()).toEqual([]);
    p.fonts = ['Segoe UI', 'Arial', 'Calibri'];
    expect(await p.listFonts()).toEqual(['Arial', 'Calibri', 'Segoe UI']);
  });
});
