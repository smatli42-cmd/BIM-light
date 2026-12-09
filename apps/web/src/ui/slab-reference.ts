// Názvy čar stěny, po kterých může vést hrana desky (info box nástroje Deska a místní nabídka hrany).
import type { SlabEdgeReference } from '@bim-light/core';

export const SLAB_REFERENCE_LABELS: Record<SlabEdgeReference, string> = {
  face: 'vnitřní líc',
  core: 'vnitřní hrana jádra',
  axis: 'osa stěny',
  outerCore: 'vnější hrana jádra',
  outerFace: 'vnější líc',
};
