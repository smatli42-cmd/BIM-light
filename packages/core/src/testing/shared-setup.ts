// Testy sdílejí jedno načtení modulů (vitest.config.ts, projekt „sdilene“). Co soubor připojí k jádru, se před
// dalším souborem odpojí, ať výsledek nezávisí na pořadí.
import { beforeAll } from 'vitest';
import { onSolidKernelWanted, setSolidKernel } from '../mesh/kernel.ts';
import { setView3dDrawer } from '../view-3d-drawing/source.ts';

beforeAll(() => {
  setSolidKernel(null);
  onSolidKernelWanted(null);
  setView3dDrawer(null);
});
