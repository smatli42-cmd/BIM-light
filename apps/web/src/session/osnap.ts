// Nastavení úchopů F3 (AutoCAD OSNAP; standard ručního kreslení 2.19, přepínač osnap): které body prvků se
// nabízejí – platí pro půdorys, řez, výkres, razítko i Editor 2D (každá plocha bere sadu odsud). Pamatuje se
// v nastavení uživatele (platform/stored.ts), ne v projektu. Jednorázová zkratka (END, MID…) platí pro jeden bod.
import {
  changeOsnap,
  DEFAULT_OSNAP,
  normalizeOsnap,
  OSNAP_MODES,
  type OsnapChange,
  type OsnapMode,
} from '@bim-light/core';
import { flag } from '../flags.ts';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

export interface OsnapState {
  /** Zapnuté druhy úchopu (pořadí nabídky). */
  modes: readonly OsnapMode[];
  /** Jednorázový úchop pro příští bod (zkratka v příkazovém řádku); null = podle sady. */
  once: OsnapMode | null;
}

export const OSNAP_STORED: StoredSpec<{ modes: readonly OsnapMode[] }> = {
  key: 'bim-light.osnap',
  version: 1,
  fallback: () => ({ modes: [...DEFAULT_OSNAP] }),
  parse: (data) => {
    const o = plainObject(data);
    return o && Array.isArray(o['modes']) ? { modes: normalizeOsnap(o['modes']) } : undefined;
  },
};

export const initialOsnap = (): OsnapState => ({ modes: readStored(OSNAP_STORED).modes, once: null });

/** Část sezení, kterou úchopy potřebují (i plochy, které dostanou jen kus sezení). */
export interface OsnapHolder {
  osnap: OsnapState;
  readonly screen: { readonly snap: boolean };
}

/** Sada pro službu přichytávání: jednorázový úchop, jinak nastavení; bez přepínače osnap nic (vše jako dřív). */
export function osnapModes(s: OsnapHolder): readonly OsnapMode[] | undefined {
  if (!flag('osnap')) return undefined;
  return s.osnap.once ? [s.osnap.once] : s.osnap.modes;
}

/** Volba `osnap` do služby přichytávání (prázdná bez přepínače). */
export function osnapOption(s: OsnapHolder): { osnap?: readonly OsnapMode[] } {
  const m = osnapModes(s);
  return m ? { osnap: m } : {};
}

/** Úchop objektů zapnutý: F3, nebo jednorázová zkratka (AutoCAD ji vezme i s vypnutým OSNAP). */
export const objectSnapOn = (s: OsnapHolder): boolean => s.screen.snap || !!s.osnap.once;

/** Změna sady (nabídka F3 i AI app.osnap): uloží se pro příští spuštění; chyba = text pro uživatele / AI. */
export function setOsnap(s: OsnapHolder, c: OsnapChange): string | null {
  const r = changeOsnap(s.osnap.modes, c);
  if (!r.ok) return r.message;
  s.osnap = { ...s.osnap, modes: r.modes };
  writeStored(OSNAP_STORED, { modes: r.modes });
  return null;
}

/** Jednorázový úchop pro příští bod (null = zrušit). */
export function osnapOnce(s: OsnapHolder, mode: OsnapMode | null) {
  s.osnap = { ...s.osnap, once: mode };
}

export const osnapLabel = (m: OsnapMode): string => OSNAP_MODES.find((d) => d.mode === m)?.label ?? m;
