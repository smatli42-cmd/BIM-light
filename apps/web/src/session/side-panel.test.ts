// Stav pravého panelu R6: sekce, malé okno, volba vyjíždění v prohlížeči (docs/STAV-pravy-panel.md, akceptace 3–6).
import { beforeEach, expect, it, vi } from 'vitest';
import { Session } from './session.ts';
import {
  closeSide,
  isNarrow,
  openSide,
  resetPanelMode,
  setPanelMode,
  setSidePanel,
  sidePanel,
  startSidePanel,
  toggleSide,
} from './side-panel.ts';

const T = 'STAV-pravy-panel';
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

it(`${T} 3: malé okno je pod 1500 px při velikosti Střední a hranice roste s velikostí rozhraní`, () => {
  expect([1366, 1499, 1500, 1920].map((w) => isNarrow(w, 1.2))).toEqual([true, true, false, false]);
  expect(isNarrow(1500, 1.4)).toBe(true);
});

it(`${T} 3: klik na sekci ji otevře, druhý klik zavře, jiná sekce ji vymění`, () => {
  const s = new Session();
  toggleSide(s, 'layers');
  expect(sidePanel(s).open).toBe('layers');
  toggleSide(s, 'library');
  expect(sidePanel(s).open).toBe('library');
  toggleSide(s, 'library');
  expect(sidePanel(s).open).toBeNull();
});

it(`${T} 3: sekci po startu nastaví jen první vykreslení a otevřenou nepřepíše`, () => {
  const s = new Session();
  startSidePanel(s, 'contents');
  closeSide(s);
  startSidePanel(s, 'contents');
  expect(sidePanel(s).open).toBeNull();
  const other = new Session();
  openSide(other, 'help');
  startSidePanel(other, 'contents');
  expect(sidePanel(other).open).toBe('help');
});

it(`${T} 5: volba vyjíždí / vedle výkresu se pamatuje v prohlížeči a Obnovit rozhraní ji vrátí`, () => {
  const s = new Session();
  expect(sidePanel(s).mode).toBe('slide');
  setPanelMode(s, 'beside');
  expect(sidePanel(new Session()).mode).toBe('beside');
  store.clear();
  resetPanelMode(s);
  expect(sidePanel(s).mode).toBe('slide');
});

it(`${T} 6: odkaz do Knihovny otevře dlaždici a smaže staré hledání`, () => {
  const s = new Session();
  setSidePanel(s, { query: 'beton', taken: true });
  openSide(s, 'library', 'furniture');
  expect(sidePanel(s)).toMatchObject({ open: 'library', kind: 'furniture', query: '', taken: false });
});
