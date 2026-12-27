// Klávesy nástrojů okna výkresu obkladu (připomínka uživatele k D2: tři nástroje Dělit, klávesy jen v tabulce
// src/keys/): X = svisle, Shift+X = vodorovně, Alt+X = šikmo; písmeno podle fyzické klávesy.
import { buildSample, findSample, sequentialIds, type Wall } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { activeButton } from '../../session/elevation-tools.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';
import { keyDown, keyMatches } from './elevation-keys.ts';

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

function setup() {
  // Testy běží bez DOM: klávesy kontrolují, zda se píše do pole (instanceof) – stačí libovolná třída (cíl je null).
  for (const n of ['HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement']) vi.stubGlobal(n, Object);
  const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
  const id = Object.values(s.model.roomElevations).find((e) => e.face === null)!.id;
  const input = new ElevationInput(s, id, new Viewport());
  const press = (code: string, mods: { shift?: boolean; alt?: boolean } = {}) =>
    keyDown(s, s.active, { ...ev(code, mods), target: null, preventDefault: () => {} } as never, input);
  return { s, input, press };
}

describe('standard-rucni-kresleni 2.16: celý výkres klávesou', () => {
  it('standard-rucni-kresleni 2.16: Home i Z přiblíží na celý výkres obkladu, nástroj zůstane', () => {
    const { s, input, press } = setup();
    const fits = (run: () => void) => {
      input.refit = false;
      run();
      return input.refit;
    };
    press('KeyX');
    const home = { key: 'Home', code: 'Home', target: null, preventDefault: () => {} };
    expect(fits(() => keyDown(s, s.active, home as never, input))).toBe(true);
    expect(fits(() => press('KeyZ'))).toBe(true);
    expect(activeButton(s.elevationEdit)).toBe('divide-v');
    expect(fits(() => press('KeyZ', { shift: true }))).toBe(false);
  });
});

describe('připomínka D2 / tři nástroje Dělit – směrování kláves v okně', () => {
  it('X = Dělit svisle, Shift+X = vodorovně, Alt+X = šikmo; L = zámek podle fyzické klávesy', () => {
    const { s, press } = setup();
    press('KeyX');
    expect(activeButton(s.elevationEdit)).toBe('divide-v');
    press('KeyX', { shift: true });
    expect(activeButton(s.elevationEdit)).toBe('divide-h');
    press('KeyX', { alt: true });
    expect(activeButton(s.elevationEdit)).toBe('divide-free');
    press('KeyL');
    expect(s.elevationEdit.lock).toBe(true);
  });

  it('Rozhodl Code 9: Alt+X na obloukové stěně nic nepřepne a stavový řádek řekne proč', () => {
    const { s, press } = setup();
    const room = Object.values(s.model.rooms)[0]!;
    const wall = Object.values(s.model.elements).find((e) => e.category === 'wall') as Wall;
    (s.model.elements as Record<string, unknown>)[wall.id] = {
      ...wall,
      path: { ...wall.path, kind: 'arc', bulge: 0.3 },
    };
    s.selection.face = { roomId: room.id, wallId: wall.id, side: 'ref' };
    press('KeyX', { shift: true });
    press('KeyX', { alt: true });
    expect(activeButton(s.elevationEdit)).toBe('divide-h');
    expect(s.elevationEdit.status).toMatch(/jen na rovné stěně/);
  });
});
