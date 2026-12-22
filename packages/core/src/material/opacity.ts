// Krytí materiálu ve 3D a v exportu IFC: průhledný materiál (sklo) má krytí skla oken.
import { GLASS_OPACITY } from '../window/prisms.ts';

export const materialOpacity = (mat: { transparent3D: boolean } | undefined): number =>
  mat?.transparent3D ? GLASS_OPACITY : 1;
