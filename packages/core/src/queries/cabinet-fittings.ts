// Kování a průhyb polic skříní (nábytek E4b): seznam kování po dílcích (id, druh, hostitel, počet, poloha
// a kvádry položek) a rozpětí polic s hláškou průhybu – AI vidí totéž, co editor skříně (základ 15).
import { allCabinets } from '../cabinet/draw-view.ts';
import { fittingItemBoxes } from '../cabinet/custom-parts.ts';
import { SHELF_SPANS, shelfSpans } from '../cabinet/spans.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

export const cabinetFittingsQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.fittings',
  label: 'Kování a průhyb polic',
  description:
    'Pro každou skříň (id, mark, name): fittings = kování na dílcích (id, kind bracket / pin / hook / ' +
    'hangerRail / mirrorClip / caster / foot / upholstery = čalounění, host = id dílce, count, x, z, spacing, ' +
    'length; čalounění typeId, side, inset, cols, rows, gap, thickness, params; a items = kvádry položek v ' +
    'lokální soustavě skříně), spans = rozpětí vodorovných polic (boardId, span, limit, material, ok, ' +
    'message = hláška průhybu) a rules = platná tabulka rozpětí projektu (cabinet.setShelfSpans).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) => ({
    rules: m.project.shelfSpans ?? SHELF_SPANS,
    cabinets: allCabinets(m)
      .filter((c) => !p.cabinetId || c.id === p.cabinetId)
      .map((c) => ({
        id: c.id,
        mark: c.mark,
        name: c.name,
        fittings: (c.fittings ?? []).map((f) => ({ ...f, items: fittingItemBoxes(m, c, f) })),
        spans: shelfSpans(m, c),
      })),
  }),
});
