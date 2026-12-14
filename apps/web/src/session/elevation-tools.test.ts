// Nástroje okna výkresu obkladu (návrh ovládání výkresu obkladu, část 3.1 a Rozhodl Code 1, 2): jeden aktivní
// nástroj, výchozí Výběr, po akci zpět na Výběr, zámek nástroj drží, štětec drží do Esc.
import { describe, expect, it } from 'vitest';
import { ELEVATION_TOOL_KEYS } from '../keys/key-table.ts';
import {
  actionDone,
  activeButton,
  activeTool,
  buttonDir,
  nextDivideDir,
  setDivideDir,
  setTool,
} from './elevation-tools.ts';
import type { ElevationEdit } from './elevation-edit.ts';

const edit = (): ElevationEdit => ({ scope: 'room', snap: true });

describe('navrh-ovladani-vykresu-obkladu / nástroje okna', () => {
  it('výchozí nástroj je Výběr; nástroj je vždy právě jeden', () => {
    const e = edit();
    expect(activeTool(e)).toBe('select');
    setTool(e, 'divide');
    expect(activeTool(e)).toBe('divide');
    setTool(e, 'origin');
    expect([activeTool(e), e.draw]).toEqual(['origin', undefined]);
    setTool(e, 'brush', 'cov-paint-white');
    expect([activeTool(e), e.pickOrigin, e.brush]).toEqual(['brush', undefined, 'cov-paint-white']);
    setTool(e, 'rect');
    expect([activeTool(e), e.brush]).toEqual(['rect', undefined]);
  });

  it('Rozhodl Code 2: po akci zpět na Výběr; zamčený nástroj (L) zůstane', () => {
    const e = edit();
    setTool(e, 'divide');
    actionDone(e);
    expect(activeTool(e)).toBe('select');
    e.lock = true;
    setTool(e, 'divide');
    actionDone(e);
    expect(activeTool(e)).toBe('divide');
  });

  it('štětec bez typu (null = typ zóny) je pořád štětec; Výběr ho ukončí', () => {
    const e = edit();
    setTool(e, 'brush');
    expect(activeTool(e)).toBe('brush');
    setTool(e, 'select');
    expect(e.brush).toBeUndefined();
  });

  it('klávesy nástrojů jsou jen v jedné tabulce a každý nástroj má klávesu', () => {
    const keys = Object.values(ELEVATION_TOOL_KEYS).map((k) => k.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.keys(ELEVATION_TOOL_KEYS).sort()).toEqual([
      'brush',
      'divide-free',
      'divide-h',
      'divide-v',
      'origin',
      'rect',
      'select',
    ]);
  });

  it('připomínka D2 (směr Dělit viditelně): tlačítko směru zapne Dělit v tom směru; mezerník dokola v → h → šikmo', () => {
    const e = edit();
    setDivideDir(e, 'free');
    expect([activeTool(e), e.divideDir]).toEqual(['divide', 'free']);
    expect(nextDivideDir(e)).toBe('v');
    e.divideDir = 'v';
    expect(nextDivideDir(e)).toBe('h');
    e.divideDir = 'h';
    expect(nextDivideDir(e)).toBe('free');
    e.lock = true;
    setDivideDir(e, 'h');
    expect([activeTool(e), e.divideDir, e.lock]).toEqual(['divide', 'h', true]);
  });

  it('připomínka D2 / Rozhodl Code 9: na obloukové stěně Šikmo nejde – tlačítko ani mezerník ho nezapnou', () => {
    const e = edit();
    setDivideDir(e, 'h');
    expect(setDivideDir(e, 'free', false)).toBe(false);
    expect(e.divideDir).toBe('h');
    expect(nextDivideDir(e, false)).toBe('v');
  });

  it('připomínka D2 (tři nástroje Dělit): ikona podle směru; mezerník přepne směr i zvýrazněnou ikonu', () => {
    const e = edit();
    expect(activeButton(e)).toBe('select');
    setDivideDir(e, 'h');
    expect(activeButton(e)).toBe('divide-h');
    e.divideDir = nextDivideDir(e);
    expect(activeButton(e)).toBe('divide-free');
    expect([buttonDir('divide-free'), buttonDir('divide-v'), buttonDir('rect')]).toEqual(['free', 'v', null]);
    expect(ELEVATION_TOOL_KEYS['divide-v'].keys).toBe('X');
    expect(ELEVATION_TOOL_KEYS['divide-h'].keys).toBe('Shift+X');
    expect(ELEVATION_TOOL_KEYS['divide-free'].keys).toBe('Alt+X');
  });
});
