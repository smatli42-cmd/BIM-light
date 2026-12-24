// Vlastní půdorysná značka typu předmětu (STAV-predmety P2 2, Rozhodl Code 8): uložení a obnovení generované
// značky pro jednu podrobnost. Tvary v soustavě předmětu (x po šířce od levého kraje, y od zad k čelu, mm).
import type { Id } from '../../ids/index.ts';
import { typeSymbol } from '../../item/symbol.ts';
import type { ItemType, SymbolDetail, SymbolShape } from '../../item/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, itemTypeOf, putItemType } from './shared.ts';

const DETAILS = ['coarse', 'medium', 'fine'] as const;
const ROLES = ['outline', 'inner', 'hidden'] as const;
const MAX_SHAPES = 500;

const ROLE = S.enumOf(
  ROLES,
  'role čáry: outline = obrys, inner = vnitřní čára, hidden = zakrytá (čárkovaně)',
);
const POINTS: JsonSchema = { type: 'array', items: S.point, description: 'body v mm' };
const SHAPE: JsonSchema = {
  description: 'Tvar značky: čára / lomená čára, oblouk, výplň',
  oneOf: [
    S.object(
      {
        kind: S.enumOf(['line'], 'čára'),
        points: POINTS,
        closed: { type: 'boolean', description: 'uzavřená' },
        role: ROLE,
      },
      ['kind', 'points', 'closed', 'role'],
    ),
    S.object(
      {
        kind: S.enumOf(['arc'], 'oblouk'),
        center: S.point,
        r: S.number('poloměr'),
        from: S.number('počáteční úhel (°)'),
        to: S.number('koncový úhel (°, proti směru hodin)'),
        role: ROLE,
      },
      ['kind', 'center', 'r', 'from', 'to', 'role'],
    ),
    S.object(
      {
        kind: S.enumOf(['fill'], 'výplň'),
        points: POINTS,
        holes: { type: 'array', items: POINTS, description: 'otvory ve výplni (obrysy uvnitř)' },
      },
      ['kind', 'points'],
    ),
  ],
};
export const DETAIL_SCHEMA = S.enumOf(DETAILS, 'podrobnost: coarse = hrubá, medium = střední, fine = jemná');

const fin = (...v: number[]) => v.every(Number.isFinite);

/** Česká chyba tvaru; null = v pořádku. */
function shapeProblem(s: SymbolShape, i: number): string | null {
  const at = `shapes[${i}]`;
  if (s.kind === 'arc')
    return fin(s.center.x, s.center.y, s.r, s.from, s.to) &&
      s.r > 0 &&
      s.from !== s.to &&
      Math.abs(s.to - s.from) <= 360
      ? null
      : `${at}: oblouk potřebuje kladný poloměr a dva různé úhly nejvýš 360° od sebe`;
  const min = s.kind === 'fill' ? 3 : 2;
  if (s.points.length < min)
    return `${at}: ${s.kind === 'fill' ? 'výplň' : 'čára'} potřebuje aspoň ${min} body`;
  const holes = s.kind === 'fill' ? (s.holes ?? []) : [];
  if (holes.some((h) => h.length < 3)) return `${at}: otvor ve výplni potřebuje aspoň 3 body`;
  return [s.points, ...holes].flat().every((p) => fin(p.x, p.y)) ? null : `${at}: body musí být čísla`;
}

/** Odmítne tvary s chybou (česky, s indexem tvaru); i pro kresbu z Editoru 2D (symbol-block.ts). */
export function checkShapes(shapes: readonly SymbolShape[]): void {
  shapes.forEach((s, i) => {
    const err = shapeProblem(s, i);
    if (err) fail('invalid-params', err);
  });
}

/** Typ s vlastní půdorysnou značkou podrobnosti. */
export const withSymbol = (
  t: ItemType,
  detail: SymbolDetail,
  sym: { width: number; depth: number; shapes: readonly SymbolShape[] },
): ItemType => ({ ...t, planSymbols: { ...t.planSymbols, [detail]: sym } });

export const itemTypeSetSymbol = defineCommand<{
  typeId: Id;
  detail: SymbolDetail;
  shapes: SymbolShape[];
  width?: number;
  depth?: number;
}>({
  name: 'itemType.setSymbol',
  label: 'Upravit značku typu předmětu',
  description:
    'Uloží typu předmětu vlastní půdorysnou značku pro podrobnost detail (nahradí generovanou). Tvary ' +
    'v soustavě předmětu: x po šířce od levého kraje, y od zad k čelu (mm). width × depth = velikost, ve které ' +
    'je značka nakreslená (výchozí = dnešní velikost značky typu); kus s jiným rozměrem ji natáhne. ' +
    'Platnou značku vrátí dotaz item.symbol; kreslit ji jde i v Editoru 2D (itemType.editSymbol).',
  group: GROUP,
  examples: [
    {
      typeId: '<typ>',
      detail: 'medium',
      shapes: [
        {
          kind: 'line',
          points: [
            { x: 0, y: 0 },
            { x: 450, y: 0 },
            { x: 450, y: 520 },
            { x: 0, y: 520 },
          ],
          closed: true,
          role: 'outline',
        },
      ],
    },
  ],
  params: S.object(
    {
      typeId: S.id,
      detail: DETAIL_SCHEMA,
      shapes: { type: 'array', items: SHAPE, maxItems: MAX_SHAPES, description: 'tvary značky' },
      width: S.number('šířka značky (mm)', { exclusiveMinimum: 0 }),
      depth: S.number('hloubka značky (mm)', { exclusiveMinimum: 0 }),
    },
    ['typeId', 'detail', 'shapes'],
  ),
  run(model, p) {
    const t = itemTypeOf(model, p.typeId);
    checkShapes(p.shapes);
    const now = typeSymbol(t, p.detail, model);
    const sym = { width: p.width ?? now.width, depth: p.depth ?? now.depth, shapes: p.shapes };
    return { model: putItemType(model, withSymbol(t, p.detail, sym)) };
  },
});

export const itemTypeResetSymbol = defineCommand<{ typeId: Id; detail?: SymbolDetail }>({
  name: 'itemType.resetSymbol',
  label: 'Obnovit generovanou značku',
  description:
    'Vrátí typu předmětu generovanou půdorysnou značku ze šablony pro podrobnost detail (bez detail = všechny).',
  group: GROUP,
  params: S.object({ typeId: S.id, detail: DETAIL_SCHEMA }, ['typeId']),
  run(model, p) {
    const t = itemTypeOf(model, p.typeId);
    const { planSymbols, ...rest } = t;
    if (!planSymbols) return { model };
    const kept = Object.fromEntries(Object.entries(planSymbols).filter(([d]) => p.detail && d !== p.detail));
    const next: ItemType = Object.keys(kept).length ? { ...rest, planSymbols: kept } : rest;
    return { model: putItemType(model, next) };
  },
});
