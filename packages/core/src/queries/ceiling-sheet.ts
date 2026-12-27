// Dotaz na výkres podhledů (P6): co na listu je a kde, aby AI poznala, že výkres už existuje, a uměla ho upravit.
import { detailsOf } from '../ceiling-sheet/follow-details.ts';
import { sheetDims } from '../ceiling-sheet/follow-dims.ts';
import { ceilingLegend } from '../ceiling-sheet/legend.ts';
import { mainSectionOf } from '../ceiling-sheet/layout.ts';
import { S } from '../commands/schema.ts';
import { measureDimension } from '../dimension/measure.ts';
import { isOutlineRef } from '../dimension/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import { formatLabel } from '../sheet/formats.ts';
import { sheetNumber } from '../sheet/folders.ts';
import { defineQuery } from './types.ts';

export const ceilingSheetQuery = defineQuery<{ viewId?: string }, unknown>({
  name: 'ceiling.sheet',
  label: 'Výkres podhledů',
  description:
    'Výkresy podhledů založené příkazem ceiling.createSheet: viewId, sheetId, number, format, scale půdorysu, sectionId = ' +
    'řez, details (sectionId, mark, name), dims = kóty v pohledu na strop (dimensionId pro dimension.setValue, axis x nebo ' +
    'y, value mm), legend = řádky legendy a list = řádky výpisu. sheetId null = pohled na strop výkres ještě nemá.',
  group: 'Podhledy',
  params: S.object({ viewId: { ...S.id, description: 'jen tento pohled na strop' } }, []),
  run: (m, p) =>
    Object.values(m.views)
      .filter((v) => v.kind === 'ceiling' && (!p.viewId || v.id === p.viewId))
      .map((v) => {
        const sheet = m.sheets[v.ceilingSheet?.sheetId ?? ''];
        if (!sheet) return { viewId: v.id, name: v.name, sheetId: null };
        const def = Object.values(m.schedules).find(
          (d) => d.source === 'ceilings' && d.filter.viewId === v.id,
        );
        return {
          ...{ viewId: v.id, name: v.name, sheetId: sheet.id, number: sheetNumber(m, sheet) },
          ...{ format: formatLabel(sheet.format), scale: v.scale },
          sectionId: mainSectionOf(m, sheet)?.source.id ?? null,
          details: detailsOf(m, v.id).map((s) => ({ sectionId: s.id, mark: s.mark, name: s.name })),
          dims: sheetDims(m, v.id).map((d) => ({
            dimensionId: d.id,
            axis: isOutlineRef(d.refs[0]) && (d.refs[0].edge ?? 0) < 2 ? 'x' : 'y',
            value: Math.round(measureDimension(m, d)),
          })),
          legend: ceilingLegend(m, v).map((r) => r.label),
          list: (def && scheduleTable(m, def.id)?.rows.map((r) => r.cells)) ?? [],
        };
      }),
});
