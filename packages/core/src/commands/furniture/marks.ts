// Označení nábytku (I1c, STAV-interier I1c 3): přepis s kontrolou duplicit (skříně i předměty sdílejí
// prostor označení) a přečíslování celého projektu za sebou podle polohy (furniture/numbering.ts) – stejně
// myší i pro AI.
import type { Cabinet } from '../../cabinet/types.ts';
import {
  furniturePieces,
  markOwner,
  marked,
  nextFurnitureMark,
  withMarks,
  type PieceKind,
} from '../../furniture/marks.ts';
import { numberFurniture } from '../../furniture/numbering.ts';
import { orderedInPlan } from '../../furniture/piece-order.ts';
import { sameTypeIds, withoutMark } from '../../furniture/type-marks.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { furnitureSetPlanOrder } from './plan-order.ts';
import { furnitureSetStatus } from './status.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Nábytek';

/** Ověřené ruční označení: neprázdné a jedinečné (stejné skříně ho sdílejí) mezi skříněmi, sestavami a předměty. */
export function checkedFurnitureMark(m: Model, mark: string, own?: Id): string {
  const v = mark.trim();
  if (!v) return fail('invalid-params', 'mark: označení nesmí být prázdné');
  const owner = markOwner(m, v, own);
  if (owner && !(own && sameTypeIds(m, own).includes(owner)))
    return fail('invalid-params', `mark: označení ${v} už má jiný kus nábytku`);
  return v;
}

/**
 * Nová skříň se zadaným označením, jinak s nejmenším volným. Označení stejné skříně projde; stejná skříň
 * projektu má ale přednost i před zadaným (sjednotí krok po příkazu, furniture/type-marks.ts).
 */
export function withNewMark(m: Model, c: Cabinet, mark?: string): Cabinet {
  if (!mark?.trim()) return { ...c, mark: nextFurnitureMark(m, 'cabinet') };
  const placed = { ...m, cabinets: { ...m.cabinets, [c.id]: { ...c, mark: '' } } };
  return marked(c, checkedFurnitureMark(placed, mark, c.id), true);
}

const withoutItem = (m: Model, id: Id): Model => {
  const { [id]: _gone, ...items } = m.items;
  return { ...m, items };
};

export const furnitureSetMark = defineCommand<{ elementId: Id; mark: string }>({
  name: 'furniture.setMark',
  label: 'Označení nábytku',
  description:
    'Přepíše označení skříně (atyp A12) nebo předmětu (N05) elementId. Stejné skříně mají společné označení ' +
    '– přepis změní všechny (furniture.list › sameIds). Označení jiné skříně, sestavy nebo předmětu se ' +
    'odmítne. Ručně zapsané označení hromadné číslování nezmění; prázdné mark = zase automaticky. Označení ' +
    'ukáže výpis nábytku a navázaná popiska.',
  group: GROUP,
  params: S.object(
    { elementId: S.id, mark: { type: 'string', description: 'označení (A12, N05); prázdné = automaticky' } },
    ['elementId', 'mark'],
  ),
  run(model, p) {
    if (!furniturePieces(model).some((x) => x.id === p.elementId))
      return fail('not-found', `Skříň ani předmět ${p.elementId} neexistuje`);
    // Prázdné = zase automaticky: skříni dá číslo krok po příkazu, předmětu nejmenší volné hned.
    if (!p.mark.trim()) {
      const auto = withoutMark(model, p.elementId);
      const item = auto.items[p.elementId];
      if (!item) return { model: auto };
      return {
        model: withMarks(auto, new Map([[item.id, nextFurnitureMark(withoutItem(auto, item.id), 'item')]])),
      };
    }
    const mark = checkedFurnitureMark(model, p.mark, p.elementId);
    return { model: withMarks(model, new Map([[p.elementId, mark]]), true) };
  },
});

export const furnitureRenumberMarks = defineCommand<{
  kind?: PieceKind;
  order?: 'added' | 'position';
  start?: number;
}>({
  name: 'furniture.renumberMarks',
  label: 'Přečíslovat nábytek',
  description:
    'Přečísluje nábytek celého projektu za sebou: skříně a sestavy A01, A02…, předměty N01… (kind = jen jedna ' +
    'řada) od čísla start (výchozí 1). Pořadí order: position (výchozí) = podlaží odspodu, místnosti podle ' +
    'čísla, v místnosti řady zleva doprava při pohledu na čela, po směru hodin od levého horního rohu, volně ' +
    'stojící nakonec; added = pořadí přidání. Stejné skříně mají jedno číslo, kusy sestavy podřízená ' +
    '(A05.1). Ručně zapsaná označení zůstanou. Popisky a výpisy ukážou nová čísla.',
  group: GROUP,
  params: S.object(
    {
      kind: S.enumOf(['cabinet', 'item'], 'skříně / předměty; chybí = obojí'),
      order: S.enumOf(['added', 'position'], 'pořadí'),
      start: { type: 'integer', minimum: 0, description: 'první číslo' },
    },
    [],
  ),
  run(model, p) {
    const ids = furniturePieces(model)
      .filter((x) => !p.kind || x.kind === p.kind)
      .map((x) => x.id);
    const order = p.order === 'added' ? ids : orderedInPlan(model, ids);
    return { model: numberFurniture(model, { order, ...(p.start !== undefined && { start: p.start }) }) };
  },
});

export const FURNITURE_COMMANDS = [
  furnitureSetMark,
  furnitureRenumberMarks,
  furnitureSetPlanOrder,
  furnitureSetStatus,
] as const;
