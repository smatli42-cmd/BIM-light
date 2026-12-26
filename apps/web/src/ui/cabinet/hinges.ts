// Závěsy čela v dosavadním panelu: výklop a sklopná dvířka patří přepínači nabytek-menu; čelo, které je už má, je ukáže vždy.
import type { DoorHinge } from '@bim-light/core';
import { flag } from '../../flags.ts';

export const hingesFor = <T extends readonly [DoorHinge, string]>(
  all: readonly T[],
  now: DoorHinge | undefined,
): readonly T[] =>
  flag('nabytek-menu') ? all : all.filter(([h]) => h === 'left' || h === 'right' || h === now);
