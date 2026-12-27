// Dotazy pro AI (návrh šablon a pohledů 3.2, 3.3, 6): seznam uložených pohledů (místo, měřítko, styl, složka,
// zámek, počet úprav) a výčet úprav jednoho pohledu proti stylu (štítek „upraveno oproti stylu“).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { viewFolderName } from '../view-folder/folders.ts';
import { viewDiff } from '../view/diff.ts';
import { viewSheets } from '../view/on-sheets.ts';
import { sortedSavedViews } from '../view/working.ts';
import { defineQuery } from './types.ts';

export const viewList = defineQuery<{ styleId?: string }, unknown>({
  name: 'view.list',
  label: 'Seznam pohledů',
  description:
    'Uložené pohledy (Obsah › Pohledy): druh (kind: plan = půdorys, foundation = základy, ceiling = strop, site = ' +
    'situace), podlaží, měřítko, styl, složka, zámek „přesně podle stylu“, počet ' +
    'úprav oproti stylu (overrides) a pravidel pohledu, výkresy, na kterých je (sheets). styleId = jen pohledy jednoho stylu (sady). ' +
    'Výčet úprav jednoho pohledu: view.diff.',
  group: 'Zobrazení',
  params: S.object({ styleId: S.id }, []),
  run(m, p) {
    const d = m.display;
    return sortedSavedViews(m, p.styleId).map((v) => ({
      id: v.id,
      name: v.name,
      kind: v.kind ?? 'plan',
      storeyId: v.storeyId,
      storeyName: m.storeys[v.storeyId]?.name ?? null,
      scale: v.scale,
      style: { id: v.styleId, name: d.styles[v.styleId]?.name ?? null },
      folder: viewFolderName(m, v.id) || null,
      locked: v.locked === true,
      overrides: viewDiff(d, v).length,
      rules: v.local.ruleIds?.length ?? 0,
      sheets: viewSheets(m, v.id),
    }));
  },
});

export const viewDiffQuery = defineQuery<{ viewId: string }, unknown>({
  name: 'view.diff',
  label: 'Úpravy pohledu oproti stylu',
  description:
    'Výčet úprav pohledu proti jeho stylu: každá úprava jedním řádkem (id „část:klíč“, skupina, popis, cesta ' +
    'v okně). Prázdný = pohled je přesně podle stylu. id použij ve view.resetOverrides, view.copyOverrides ' +
    'a style.applyViewOverrides. Kolik dalších pohledů stylu by se změnilo uložením do stylu: otherViews.',
  group: 'Zobrazení',
  params: S.object({ viewId: S.id }, ['viewId']),
  run(m, p) {
    const v = m.views[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
    const otherViews = Object.values(m.views).filter((o) => o.id !== v.id && o.styleId === v.styleId).length;
    return {
      viewId: v.id,
      style: { id: v.styleId, name: m.display.styles[v.styleId]?.name ?? null },
      locked: v.locked === true,
      otherViews,
      entries: viewDiff(m.display, v),
    };
  },
});
