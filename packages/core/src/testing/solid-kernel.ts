// Odečítání těles v testech: načte knihovnu manifold-3d a připojí ji k jádru (v programu to dělá aplikace a most).
import Module from 'manifold-3d';
import { manifoldKernel, setSolidKernel } from '../mesh/index.ts';

export async function loadTestKernel(): Promise<void> {
  const m = await Module();
  m.setup();
  setSolidKernel(manifoldKernel(m));
}
