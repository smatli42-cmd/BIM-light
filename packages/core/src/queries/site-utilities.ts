// Dotaz na přípojky (navrh-situace kap. 7, S3): délka, ochranné pásmo s předpisem a pozemky pod vedením.
import { S } from '../commands/schema.ts';
import { crossings, suggestedAffected, utilityLength, utilityName } from '../site-plan/utilities.ts';
import { zoneOf, zoneRules } from '../site-plan/zones.ts';
import { round2 } from '../terrain/grid.ts';
import { toLocal } from '../terrain/place.ts';
import { defineQuery } from './types.ts';

export const siteUtilities = defineQuery<Record<string, never>, unknown>({
  name: 'site.utilities',
  label: 'Přípojky',
  description:
    'Přípojky a přeložky nakreslené v programu: název, trasa v souřadnicích stavby (mm), délka v m, průměr, hloubka, ' +
    'ochranné pásmo na každou stranu (side v m; 0 = nemá, null = pevná hodnota není) s předpisem a pozemky, přes které ' +
    'vedení vede (suggested = ještě není řešený ani dotčený, nabídni označení). zoneKinds = druhy vedení, ze kterých ' +
    'jde pásmo vybrat (zoneKey). Sítě z technické mapy tu nejsou, ty jsou jen obrázek (site.sources).',
  group: 'Situace',
  params: S.object({}, []),
  run(m) {
    const open = new Set(suggestedAffected(m));
    return (m.site?.utilities ?? []).map((u) => ({
      id: u.id,
      name: utilityName(u),
      kind: u.kind,
      purpose: u.purpose,
      lengthM: round2(utilityLength(u)),
      dn: u.dn ?? null,
      depth: u.depth ?? null,
      zone: zoneOf(u),
      zoneKinds: zoneRules(u.kind).map(({ key, label, side }) => ({ key, label, side })),
      points: u.points.map((q) => {
        const v = toLocal(m.project.georef, q);
        return { x: Math.round(v.x), y: Math.round(v.y) };
      }),
      parcels: crossings(m).flatMap((c) =>
        c.utility.id === u.id
          ? [{ id: c.parcel.id, number: c.parcel.number, lengthM: round2(c.length), suggested: open.has(c.parcel.id) }]
          : [],
      ),
    }));
  }, // prettier-ignore
});
