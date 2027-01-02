// Jméno souboru se záznamem pádu (docs/STAV-odolnost.md, záznam kroků 2): stejný čas jako v liště, tedy místní.
import { afterEach, expect, it, vi } from 'vitest';
import { crashFileName } from './state.ts';

afterEach(() => void vi.unstubAllEnvs());

it('STAV-odolnost / záznam kroků 2: soubor nese místní čas pádu, v zimě i v létě a přes půlnoc', () => {
  vi.stubEnv('TZ', 'Europe/Prague');
  expect(crashFileName(Date.UTC(2027, 0, 2, 17, 28))).toBe('zaznam-programu_2027-01-02_18-28.json');
  expect(crashFileName(Date.UTC(2027, 6, 2, 22, 5))).toBe('zaznam-programu_2027-07-03_00-05.json');
});
