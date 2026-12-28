// Vývody zařizovacích předmětů v IFC (docs/navrh-zarizovaci-predmety.md kap. 6, Z6): teplá, studená a odpad jako
// IfcDistributionPort předmětu (IfcRelNests). Místo a výška jsou tytéž, jaké kreslí výkres koupelny; potrubí program neřeší.
import { outletsOf, type Id, type Model } from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { en, str, type Raw } from './step.ts';

const KINDS = {
  hot: { name: 'Teplá voda', flow: 'SINK', system: 'DOMESTICHOTWATER' },
  cold: { name: 'Studená voda', flow: 'SINK', system: 'DOMESTICCOLDWATER' },
  drain: { name: 'Odpad', flow: 'SOURCE', system: 'WASTEWATER' },
} as const;

/** Zapíše vývody ke všem zapsaným předmětům. */
export function writePorts(
  c: IfcContext,
  m: Model,
  written: ReadonlyMap<Id, Raw>,
  storeys: ReadonlyMap<Id, { placement: Raw }>,
): void {
  for (const it of Object.values(m.items ?? {})) {
    const [entity, storey] = [written.get(it.id), storeys.get(it.storeyId)];
    const g = entity && storey ? outletsOf(m, it) : null;
    if (!entity || !storey || !g?.outlets.length) continue;
    const ports = g.outlets.map((o, i) => {
      const k = KINDS[o.kind];
      // Posun doprava při pohledu na stěnu.
      const at = { x: g.at.x - g.out.y * o.shift, y: g.at.y + g.out.x * o.shift, z: o.z };
      return c.w.add('IfcDistributionPort', [
        str(derivedGlobalId(`${it.id}/port-${i}`)),
        ...[null, str(k.name), null, null],
        placement(c, storey.placement, at, g.out),
        ...[null, en(k.flow), en('PIPE'), en(k.system)],
      ]);
    });
    c.w.add('IfcRelNests', [str(derivedGlobalId(`${it.id}/ports`)), null, null, null, entity, ports]);
  }
}
