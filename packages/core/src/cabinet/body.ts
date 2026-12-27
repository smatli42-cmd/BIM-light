// Obsah skříně pro porovnání: otisk kopie z knihovny (atyp-library/content-hash.ts) a shoda stejných skříní
// (furniture/type-key.ts). Zvlášť, aby označení nezáviselo na balíčku schránky.
import type { Cabinet } from './types.ts';

/** Skříň bez polohy, identity a údajů, které aktualizace ponechá. */
export function cabinetBody(c: Cabinet) {
  const {
    id: _i,
    status: _s,
    variant: _v,
    storeyId: _st,
    position: _p,
    angle: _a,
    elevation: _e,
    mark: _m,
    manualMark: _mm,
    name: _n,
    library: _l,
    graphicOverride: _g,
    planOrder: _po,
    editorCut: _c,
    editorLook: _el,
    dims: _dm,
    hiddenDims: _h,
    ...rest
  } = c;
  return rest;
}
