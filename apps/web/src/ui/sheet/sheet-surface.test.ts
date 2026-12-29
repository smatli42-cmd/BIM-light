// Výřez výkresu: Home, Z a spodní lišta patří listu, ne skrytému půdorysu. Ukázková data jsou vymyšlená.
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { SheetInput } from './sheet-input.ts';
import { PaperViewport } from './sheet-render.ts';
import { activeSheet, attachSheet, sheetSurface, sheetZoomKey } from './sheet-surface.ts';

const Z = 'zkušební stavby 4-9';
const key = (k: string, ctrlKey = false) => ({ key: k, ctrlKey }) as unknown as KeyboardEvent;

function setup() {
  const s = new Session(buildSample(findSample('vykresy')!, sequentialIds()));
  const sheet = Object.values(s.model.sheets).find((x) => x.drawings.length > 0)!;
  const v = new PaperViewport();
  v.resize(1000, 800);
  const input = new SheetInput(
    s,
    sheet.id,
    v,
    () => undefined,
    () => undefined,
  );
  return { s, v, input, on: sheetSurface(v, input), first: sheet.drawings[0]!.id };
}

describe('výřez výkresu', () => {
  it(`${Z}: Home vrátí celý list do okna, ať je přiblížený kamkoli`, () => {
    const { v, input, on } = setup();
    v.zoomToBox(0, 0, 20, 20);
    expect(sheetZoomKey(on, key('Home'))).toBe(true);
    const { width, height } = input.composed()!.size;
    const a = v.toScreen({ x: 0, y: height });
    const b = v.toScreen({ x: width, y: 0 });
    expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(0);
    expect(b.x).toBeLessThanOrEqual(1000);
    expect(b.y).toBeLessThanOrEqual(800);
  });

  it(`${Z}: Z přiblíží na vybranou kresbu; Ctrl+Z zůstává Zpět`, () => {
    const { v, input, on, first } = setup();
    on.zoomTo(false);
    const whole = v.s;
    input.selected = first;
    expect(sheetZoomKey(on, key('z', true))).toBe(false);
    expect(v.s).toBe(whole);
    expect(sheetZoomKey(on, key('z'))).toBe(true);
    expect(v.s).toBeGreaterThan(whole);
  });

  it(`${Z}: spodní lišta najde list jen v aktivním okně a po zavření ho zapomene`, () => {
    const { s, on } = setup();
    const off = attachSheet(s, s.active, on);
    expect(activeSheet(s)).toBe(on);
    off();
    expect(activeSheet(s)).toBeNull();
  });
});
