// Nožky a sokl skříní (navrh-nozky 3.6): polohy nožek, rozsah nastavení, lišta, klipy a nálezy s opravou –
// AI vidí totéž, co panel a kresba (základ 15).
import { allCabinets } from '../cabinet/draw-view.ts';
import { cabinetLegs } from '../cabinet/leg-clear.ts';
import { frontFace, LEG_SERIES, legRows } from '../cabinet/legs.ts';
import { S } from '../commands/schema.ts';
import { plinthFindings } from '../furniture-assembly/plinth-legs.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cabinetLegsQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.legs',
  label: 'Nožky a sokl skříní',
  description:
    'Skříně na nožkách (plinthStyle legs): points = osy nožek v lokální soustavě skříně (x po čele, y dozadu, ' +
    'row front / rear), diameter, height, range = rozsah nastavení řady {min, max}, rail = soklová lišta ' +
    '{setback za lícem čel, length, thickness}, null = lištu nahradil společný sokl sestavy, rows = výpis nožek a ' +
    'klipů, findings = nálezy (leg-before-plinth = nožka před soklem, leg-series, plinth-heights) a fix = příkaz ' +
    'opravy {command, params}. series = tabulka řad nožek.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) => ({
    series: LEG_SERIES,
    cabinets: allCabinets(m)
      .filter((c) => !p.cabinetId || c.id === p.cabinetId)
      .flatMap((c) => {
        const l = cabinetLegs(m, c);
        if (!l) return [];
        const b = c.boards.find((x) => x.gen === 'plinth');
        return [
          {
            id: c.id,
            mark: c.mark,
            name: c.name,
            points: l.points,
            diameter: l.diameter,
            height: l.height,
            range: l.series && { min: l.series.min, max: l.series.max },
            rail: b ? { setback: b.y - frontFace(c), length: b.length, thickness: b.thickness } : null,
            rows: legRows(c),
            findings: plinthFindings(m, c),
          },
        ];
      }),
  }),
});
