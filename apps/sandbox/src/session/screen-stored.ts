// Zapamatované volby trasování (připomínka uživatele 2026-12-01: zapnuté trasování a odkaz přežijí obnovení
// stránky). Jen přes platform/stored.ts (základ 35a: verze a kontrola tvaru); nesmysl = výchozí hodnota.
import { isTraceRef } from '@bim-light/core';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';
import { DEFAULT_SCREEN, DEFAULT_TRACE, type ScreenOptions, type TraceOptions } from './screen.ts';

const INTENSITY: readonly TraceOptions['intensity'][] = ['weak', 'mid', 'strong'];

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

export const TRACE_STORED: StoredSpec<TraceOptions> = {
  key: 'bim-light.trace',
  version: 1,
  fallback: () => ({ ...DEFAULT_TRACE }),
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    const intensity = INTENSITY.find((i) => i === o['intensity']) ?? DEFAULT_TRACE.intensity;
    return {
      on: bool(o['on'], DEFAULT_TRACE.on),
      ref: isTraceRef(o['ref']) ? o['ref'] : DEFAULT_TRACE.ref,
      intensity,
      over: bool(o['over'], DEFAULT_TRACE.over),
      snap: bool(o['snap'], DEFAULT_TRACE.snap),
    };
  },
};

/** Volby obrazovky na začátku: výchozí + zapamatované trasování. */
export function initialScreen(): ScreenOptions {
  return { ...structuredClone(DEFAULT_SCREEN), trace: readStored(TRACE_STORED) };
}

export function saveTrace(t: TraceOptions) {
  writeStored(TRACE_STORED, t);
}
