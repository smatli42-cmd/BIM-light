// Dotaz pro AI na výměry šikmé střechy (STAV-strechy P3, akceptační list 1–7): plochy rovin po zónách
// (nad stavbou, přesah, podbití), hrany s délkou a klempířským prvkem a profily po hraně (čelní prkno,
// žlab) s délkou. Výpočet v roof-edge/.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { roofEdgeSolids } from '../roof-edge/profiles.ts';
import { roofLineLengths, roofPlaneAreas } from '../roof-edge/report.ts';
import { roofGeometry } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { defineQuery } from './types.ts';

const r2 = (v: number) => Math.round(v * 100) / 100;

export const roofEdgesQuery = defineQuery<{ roofId: string }, unknown>({
  name: 'roof.edges',
  label: 'Výměry střechy',
  description:
    'Výměry šikmé střechy: roviny (rovina od 0, sklon °, plocha ve sklonu m² celkem / nad stavbou / přesah, ' +
    'podbití okapu a štítu m²), hrany (druh eave / gable / ridge / hip / valley, délka m ve 3D, klempířský ' +
    'prvek) a profily po hraně z typu (fascia = čelní prkno, gutter = žlab; hrana a délka m).',
  group: 'Střecha',
  params: S.object({ roofId: S.id }, ['roofId']),
  run(m: Model, p) {
    const roof = findRoof(m, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} neexistuje`);
    const geo = roofGeometry(m, roof);
    return {
      roofId: roof.id,
      planes: roofPlaneAreas(m, roof, geo).map((x) => ({
        plane: x.plane,
        slope: x.slope,
        area: r2(x.area),
        main: r2(x.main),
        overhang: r2(x.overhang),
        soffitEave: r2(x.soffitEave),
        soffitGable: r2(x.soffitGable),
      })),
      lines: roofLineLengths(m, roof, geo).map((l) => ({ ...l, length: r2(l.length) })),
      profiles: roofEdgeSolids(m, roof, geo).map((s) => ({
        profile: s.profile,
        edge: s.edge,
        length: r2(s.length / 1000),
      })),
    };
  },
});
