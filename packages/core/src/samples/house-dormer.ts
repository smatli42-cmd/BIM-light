// Vikýř ukázkového domu (prvky stavby 15, 2026-11-30): pultový vikýř v ploše valbové střechy 2.NP na delší
// rovině, kde neleží ruční výměna K3; v čele okno typu domu 1200 × 1500. Krov hlavní střechy dostane výměny,
// střecha vikýře krokve (Kusovník krovu). Typ vikýře „Pultový – plech“ (etapa 1 návrhu vikýře): rámová stěna
// vikýře, střecha vikýře s plechovou krytinou R2. Jen příkazy z registru.
import { roofGeometry } from '../roof/planes.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import type { SampleContext } from './types.ts';

export function houseDormer(c: SampleContext) {
  const roof = Object.values(c.model.elements).find((e) => e.category === 'roof' && !e.generator);
  if (roof?.category !== 'roof') return;
  const manual = Object.values(c.model.elements).find(
    (e) => e.category === 'beam' && e.role === 'trimmer' && !e.generator,
  );
  const g = roofGeometry(c.model, roof);
  const edge = [0, 2].find((i) => {
    const p = g.planes.find((q) => q.edge === i);
    return !!p && !(manual?.category === 'beam' && insidePoly(manual.start, p.polygon));
  });
  const e = edge === undefined ? undefined : g.edges[edge];
  if (edge === undefined || !e) return;
  const typeId = Object.values(c.model.windowTypes).find((t) => t.name === 'Okno 1200 × 1500')?.id;
  const len = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
  const sheet = Object.values(c.model.roofTypes).find((t) => t.mark === 'R2')?.id ?? null;
  const [dormerTypeId] = c.run('dormerType.create', { name: 'Pultový – plech', roofTypeId: sheet });
  c.run('dormer.create', {
    roofId: roof.id,
    typeId: dormerTypeId,
    edge,
    // Mezi plnou vazbou krovu (osa 6000) a nárožím: vikýř nesmí stát na sloupku ani kleštinách.
    along: Math.round(len / 2 - 1100),
    eaveDistance: 600,
    width: 1900,
    frontHeight: 1800,
    // Valbová rovina s krátkým hřebenem: nízký vikýř zadaným sklonem (ne na hřeben).
    roofTo: 'slope',
    slope: 8,
    ...(typeId && { window: { typeId } }),
  });
}
