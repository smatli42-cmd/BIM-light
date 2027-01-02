// Dvojice fresh-modules-a / -b: každý soubor změní počítadlo i knihovnu těles jádra a čeká, že je druhý neuvidí.
import { expect, it } from 'vitest';
import { countWork, workCounts } from '../memo/work-counts.ts';
import { setSolidKernel, solidKernelVersion, type SolidKernel } from '../mesh/kernel.ts';

it('postup-ci-prepinace 4 / načítání testů: stav jádra z jiného souboru se nepřenese (b)', () => {
  expect(Object.values(workCounts()).every((n) => n === 0)).toBe(true);
  expect(solidKernelVersion()).toBe(0);
  countWork('preview');
  setSolidKernel({} as SolidKernel);
});
