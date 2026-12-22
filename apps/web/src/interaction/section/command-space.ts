// Přesun, Kopie a Pole v okně řezu: stejné nástroje jako v půdorysu, jen v rovině řezu – přichytává se k řezaným
// prvkům a úrovním a posun jde po čáře řezu a svisle (pravidla-interakce: přesun a kopie 3).
import type { SnapResult } from '@bim-light/core';
import type { CommandSpace } from '../tools/commands/space.ts';
import type { SectionSpace } from './space.ts';

export const sectionCommandSpace = (sp: SectionSpace): CommandSpace => ({
  plan: false,
  polar: () => ({}),
  vector: (from, to) => sp.vector(from, to),
  snap(raw, o): SnapResult {
    const r = sp.snap(raw, { from: o.from ?? null, shift: !!o.orthoOnly, alt: !!o.alt });
    const kind = r.snapped ? 'endpoint' : 'angle';
    return {
      point: r.point,
      snap: r.label ? { kind, label: r.label, index: 0, count: 1 } : null,
      guides: [],
    };
  },
});
