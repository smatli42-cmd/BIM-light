// Klávesy nástrojů okna výkresu obkladu (připomínka uživatele k D2: tři nástroje Dělit, klávesy jen v tabulce
// src/keys/): X = svisle, Shift+X = vodorovně, Alt+X = šikmo; písmeno podle fyzické klávesy.
import { describe, expect, it } from 'vitest';
import { keyMatches } from './elevation-keys.ts';

const ev = (code: string, mods: { shift?: boolean; alt?: boolean; ctrl?: boolean } = {}) => ({
  key: code.slice(3).toLowerCase(),
  code,
  shiftKey: !!mods.shift,
  altKey: !!mods.alt,
  ctrlKey: !!mods.ctrl,
  metaKey: false,
});

describe('připomínka D2 / tři nástroje Dělit – klávesy', () => {
  it('X, Shift+X a Alt+X se neplete; Ctrl+X není nástroj', () => {
    expect(keyMatches('X', ev('KeyX'))).toBe(true);
    expect(keyMatches('X', ev('KeyX', { shift: true }))).toBe(false);
    expect(keyMatches('Shift+X', ev('KeyX', { shift: true }))).toBe(true);
    expect(keyMatches('Alt+X', ev('KeyX', { alt: true }))).toBe(true);
    expect(keyMatches('Alt+X', { ...ev('KeyX', { alt: true }), key: '≈' })).toBe(true);
    expect(keyMatches('X', ev('KeyX', { ctrl: true }))).toBe(false);
  });
});
