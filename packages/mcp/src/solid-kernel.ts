// Odečítání těles v mostu k AI: knihovna manifold-3d se načte při spuštění (desítky ms). Když se nenačte, most běží dál a
// šablona s dílem „odečíst“ to oznámí v notes.
import { manifoldKernel, setSolidKernel } from '@bim-light/core';
import Module from 'manifold-3d';

export async function loadSolidKernel(): Promise<void> {
  try {
    const m = await Module();
    m.setup();
    setSolidKernel(manifoldKernel(m));
  } catch (e) {
    console.error('Odečítání těles se nenačetlo:', e);
  }
}
