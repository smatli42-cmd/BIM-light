// Kování oken a dveří (doplněk uživatele 2026-11-29, katalog okna-dveře 6a–6c): parametr typu. Strana
// kliky se neukládá – je vždy proti závěsům pole (levé / pravé podle ČSN EN 12519).
import type { WindowKind } from './types.ts';

export const HANDLES = ['none', 'window', 'lever', 'knob', 'pull', 'slide', 'flush'] as const;
export type HandleKind = (typeof HANDLES)[number];
export const HANDLE_NAMES: Readonly<Record<HandleKind, string>> = {
  none: 'bez kliky',
  window: 'okenní klika',
  lever: 'klika–klika',
  knob: 'klika–koule',
  pull: 'madlo',
  slide: 'posuvné madlo',
  flush: 'mušle',
};

export const ROSETTES = ['rosette', 'plate', 'none'] as const;
export type Rosette = (typeof ROSETTES)[number];
export const ROSETTE_NAMES: Readonly<Record<Rosette, string>> = {
  rosette: 'rozeta',
  plate: 'štít',
  none: '–',
};

export const LOCKS = ['none', 'key', 'cylinder', 'wc'] as const;
export type LockKind = (typeof LOCKS)[number];
export const LOCK_NAMES: Readonly<Record<LockKind, string>> = {
  none: 'bez zámku',
  key: 'obyčejný zámek',
  cylinder: 'vložka FAB',
  wc: 'WC zámek',
};

export interface WindowHardware {
  readonly handle: HandleKind;
  readonly rosette: Rosette;
  readonly lock: LockKind;
  /** Počet závěsů (pantů) na křídlo. */
  readonly hinges: number;
  /** Výška kliky nad spodkem otvoru (mm); 0 = střed křídla (okna). */
  readonly handleHeight: number;
  readonly closer: boolean;
  readonly ventilation: boolean;
  readonly childLock: boolean;
  /** Výrobek / řada kování (text pro výpis). */
  readonly product: string;
}

/** Výchozí kování podle druhu a šablony. */
export function defaultHardware(kind: WindowKind, key = ''): WindowHardware {
  const base = {
    rosette: 'rosette',
    lock: 'none',
    hinges: 2,
    handleHeight: 0,
    closer: false,
    ventilation: false,
    childLock: false,
    product: '',
  } as const;
  if (kind === 'window')
    return {
      ...base,
      handle: key === 'okno-pevne' || key === 'okno-kulate' || key === 'okno-sikme' ? 'none' : 'window',
      ventilation: key !== 'okno-pevne',
    };
  if (key === 'hs-portal') return { ...base, handle: 'slide', lock: 'cylinder', handleHeight: 1050 };
  if (key === 'dvere-posuvne') return { ...base, handle: 'flush', rosette: 'none', handleHeight: 1050 };
  if (key === 'dvere-vchodove')
    return {
      ...base,
      handle: 'pull',
      rosette: 'plate',
      lock: 'cylinder',
      hinges: 3,
      handleHeight: 1050,
      closer: true,
    };
  if (key === 'dvere-balkonove') return { ...base, handle: 'window', handleHeight: 1050, ventilation: true };
  return { ...base, handle: 'lever', lock: 'key', handleHeight: 1050 };
}

/** Kování textem pro výpis („klika–klika, rozeta, vložka FAB, 3 závěsy, samozavírač“). */
export function hardwareText(h: WindowHardware): string {
  if (h.handle === 'none') return '';
  const parts: string[] = [HANDLE_NAMES[h.handle]];
  if (h.rosette !== 'none') parts.push(ROSETTE_NAMES[h.rosette]);
  if (h.lock !== 'none') parts.push(LOCK_NAMES[h.lock]);
  parts.push(`${h.hinges} závěsy`);
  if (h.closer) parts.push('samozavírač');
  if (h.ventilation) parts.push('mikroventilace');
  if (h.childLock) parts.push('dětská pojistka');
  if (h.product.trim()) parts.push(h.product.trim());
  return parts.join(', ');
}
