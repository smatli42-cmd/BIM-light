// Meze kontroly zařizovacích předmětů (docs/navrh-zarizovaci-predmety.md kap. 3 a 6): osa od boční stěny a volno vpředu.
// Nastavení uživatele v prohlížeči (základ 35a); do projektu se neukládají, formát dat se nemění.
import { FIXTURE_LIMITS, type FixtureLimits } from '@bim-light/core';
import { plainObject, readStored, writeStored, type StoredSpec } from '../platform/stored.ts';

const KEYS = Object.keys(FIXTURE_LIMITS) as (keyof FixtureLimits)[];

export const FIXTURE_LIMITS_STORED: StoredSpec<FixtureLimits> = {
  key: 'bim-light.fixture-limits',
  version: 1,
  fallback: () => FIXTURE_LIMITS,
  parse: (data) => {
    const o = plainObject(data);
    if (!o) return undefined;
    const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
    return Object.fromEntries(
      KEYS.map((k) => [k, ok(o[k]) ? o[k] : FIXTURE_LIMITS[k]]),
    ) as unknown as FixtureLimits;
  },
};

let current: FixtureLimits | null = null;

export const fixtureLimits = (): FixtureLimits => (current ??= readStored(FIXTURE_LIMITS_STORED));

export function setFixtureLimits(patch: Partial<FixtureLimits>) {
  current = { ...fixtureLimits(), ...patch };
  writeStored(FIXTURE_LIMITS_STORED, current);
}
