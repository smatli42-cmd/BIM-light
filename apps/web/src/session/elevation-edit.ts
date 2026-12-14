// Úpravy povrchů v okně výkresu obkladu (návrh pohled-steny-edit): rozsah úprav (rozhodnutí uživatele
// 2026-12-07: výchozí celá místnost), přichycení výšky hranice zóny a štětec (typ, kterým klik obarví zónu).
// Rozsah a přichycení se pamatují (platform/stored.ts, základ 35a); štětec platí jen do Esc nebo zavření.
import type { Id, ZoneScope } from '@bim-light/core';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

export interface ElevationEdit {
  /** Čí zóny klik / tažení mění: celé místnosti, nebo jen kliknuté stěny (Ctrl = opačně). */
  scope: ZoneScope;
  /** Přichytit hranici zóny k celým řadám, otvorům a výškám jiných stěn (Alt = bez přichycení). */
  snap: boolean;
  /** Štětec: typ úpravy (null = bez úpravy), undefined = vypnutý (klik vybírá). */
  brush?: Id | null;
  /** „Posunout počátek“: další klik do výkresu dá počátek spárořezu do bodu (krok B, 2026-12-07). */
  pickOrigin?: boolean;
  /**
   * Nástroj okna (návrh dělení ploch 3.3): `divide` = Dělit (klik = čára přes díl nebo buňku pod kurzorem,
   * Shift = přes celou plochu), `rect` = Plocha (obdélník tažením).
   */
  draw?: 'divide' | 'rect';
  /** Směr čáry nástroje Dělit (mezerník přepne svisle → vodorovně → šikmo). */
  divideDir?: 'v' | 'h' | 'free';
  /** Zamčený nástroj (VO1): po akci zůstane, jinak se vrátí Výběr. */
  lock?: boolean;
  /** Pravé tlačítko na dílu: místo menu v px plátna okna (jen obrazovka). */
  menu?: { x: number; y: number };
  /**
   * Vybraný výřez výkresu (VO4): id výkresu, klíč a místo nabídky „Odebrat z výkresu“ v px plátna (bez `menu` = nabídka
   * zavřená); Delete výřez odebere. Jen obrazovka.
   */
  viewport?: { id: string; key: string; menu?: { x: number; y: number } };
  /** Nápověda okna výkresu pro stavový řádek (co je pod kurzorem); nepamatuje se. */
  status?: string;
}

export const ELEVATION_EDIT_STORED: StoredSpec<Pick<ElevationEdit, 'scope' | 'snap'>> = {
  key: 'bim-light.elevation-edit',
  version: 1,
  fallback: () => ({ scope: 'room', snap: true }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    return { scope: o['scope'] === 'wall' ? 'wall' : 'room', snap: o['snap'] !== false };
  },
};

export const loadElevationEdit = (): ElevationEdit => readStored(ELEVATION_EDIT_STORED);

export function saveElevationEdit(e: ElevationEdit) {
  writeStored(ELEVATION_EDIT_STORED, { scope: e.scope, snap: e.snap });
}

/** Rozsah jedné akce: Ctrl ho obrátí. */
export const scopeOf = (e: ElevationEdit, ctrl: boolean): ZoneScope =>
  ctrl ? (e.scope === 'room' ? 'wall' : 'room') : e.scope;
