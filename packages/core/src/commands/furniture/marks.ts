// Označení nábytku (I1c, STAV-interier I1c 3): přepis s kontrolou duplicit (skříně i předměty sdílejí
// prostor označení) a hromadné přečíslování řady A (skříně) nebo N (předměty) – stejně myší i pro AI.
import { allFurnitureFacts } from '../../furniture/facts.ts';
import { formatMark, furniturePieces, markOwner, withMarks, type PieceKind } from '../../furniture/marks.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Nábytek';

/** Ověřené ruční označení: neprázdné a jedinečné mezi skříněmi a předměty. */
export function checkedFurnitureMark(m: Model, mark: string, own?: Id): string {
  const v = mark.trim();
  if (!v) return fail('invalid-params', 'mark: označení nesmí být prázdné');
  if (markOwner(m, v, own)) return fail('invalid-params', `mark: označení ${v} už má jiný kus nábytku`);
  return v;
}

export const furnitureSetMark = defineCommand<{ elementId: Id; mark: string }>({
  name: 'furniture.setMark',
  label: 'Označení nábytku',
  description:
    'Přepíše označení skříně (atyp A12) nebo předmětu (N05) elementId. Stejné označení u jiné skříně ' +
    'nebo předmětu se odmítne. Označení ukáže výpis nábytku a navázaná popiska.',
  group: GROUP,
  params: S.object({ elementId: S.id, mark: { type: 'string', description: 'označení (A12, N05)' } }, [
    'elementId',
    'mark',
  ]),
  run(model, p) {
    if (!furniturePieces(model).some((x) => x.id === p.elementId))
      return fail('not-found', `Skříň ani předmět ${p.elementId} neexistuje`);
    const mark = checkedFurnitureMark(model, p.mark, p.elementId);
    return { model: withMarks(model, new Map([[p.elementId, mark]])) };
  },
});

/** Pořadí přečíslování: podle přidání, nebo podle polohy (podlaží, shora dolů, zleva doprava). */
function ordered(model: Model, kind: PieceKind, order: 'added' | 'position'): Id[] {
  const facts = allFurnitureFacts(model).filter((f) => f.kind === kind);
  if (order === 'added') return facts.map((f) => f.id);
  const z = (id: Id) => model.storeys[id]?.elevation ?? 0;
  return [...facts]
    .sort((a, b) => z(a.storeyId) - z(b.storeyId) || b.center.y - a.center.y || a.center.x - b.center.x)
    .map((f) => f.id);
}

export const furnitureRenumberMarks = defineCommand<{
  kind: PieceKind;
  order?: 'added' | 'position';
  start?: number;
}>({
  name: 'furniture.renumberMarks',
  label: 'Přečíslovat nábytek',
  description:
    'Hromadně přečísluje označení skříní (kind = cabinet: A01, A02…) nebo předmětů (item: N01…) od čísla ' +
    'start (výchozí 1) v pořadí přidání (order = added, výchozí) nebo podle polohy (position: podlaží, ' +
    'shora dolů, zleva doprava). Ruční označení se přepíšou.',
  group: GROUP,
  params: S.object(
    {
      kind: S.enumOf(['cabinet', 'item'], 'skříně / předměty'),
      order: S.enumOf(['added', 'position'], 'pořadí'),
      start: { type: 'integer', minimum: 0, description: 'první číslo' },
    },
    ['kind'],
  ),
  run(model, p) {
    const ids = ordered(model, p.kind, p.order ?? 'added');
    const start = p.start ?? 1;
    const marks = new Map(ids.map((id, i) => [id, formatMark(p.kind, start + i)]));
    const clash = [...marks.values()].find((v) => {
      const owner = markOwner(model, v);
      return owner && !marks.has(owner);
    });
    if (clash) return fail('invalid', `Označení ${clash} už má kus druhé řady – zvol jiné start`);
    return { model: withMarks(model, marks) };
  },
});

export const FURNITURE_COMMANDS = [furnitureSetMark, furnitureRenumberMarks] as const;
