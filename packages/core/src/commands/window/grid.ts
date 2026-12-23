// Příkazy členění okna / dveří (mřížka polí, základ 18; editor okna – nástroje Sloupek / Příčka):
// rozdělit pole, sloučit, změnit pole a velikosti dílů, celý strom, převzít členění, zrušit členění.
import type { Id } from '../../ids/index.ts';
import {
  firstPanel,
  GridPathError,
  mergeAt,
  nodeAt,
  partSizes,
  setPanel,
  setSplit,
  splitPanel,
} from '../../panel-grid/edit.ts';
import { mergePart, rowOf, splitInRow } from '../../panel-grid/row.ts';
import {
  OPERATIONS,
  PANEL_FILLS,
  type GridNode,
  type GridPanel,
  type GridPath,
  type SplitDir,
} from '../../panel-grid/types.ts';
import { windowElevation } from '../../window/elevation.ts';
import type { WindowType } from '../../window/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import { GRID_PATH, PANEL_PROPS, putType, typeOf } from './shared.ts';
import { checkType } from './type.ts';

/** Změna mřížky typu; chybná cesta = odmítnutí s vysvětlením. */
function withGrid(model: Model, typeId: Id, fn: (g: GridNode, t: WindowType) => GridNode): CommandResult {
  const t = typeOf(model, typeId);
  try {
    return { model: putType(model, { ...t, grid: fn(t.grid, t) }) };
  } catch (e) {
    if (e instanceof GridPathError) fail('invalid', e.message);
    throw e;
  }
}

/** Nejmenší díl, který jde zadat číslem (mm). */
const MIN_PART = 50;

/** Hranice dílů dělení typu podle cesty (mm od začátku dělení). */
const boundsIn = (t: WindowType) => (path: GridPath) =>
  windowElevation(t).splits.find((s) => s.path.join() === path.join())?.bounds ?? [];

function assertParts(bounds: readonly number[]) {
  if (bounds.some((b, i) => i > 0 && b - (bounds[i - 1] ?? 0) < MIN_PART - 0.5))
    throw new GridPathError(`Díl musí mít aspoň ${MIN_PART} mm`);
}

export const windowTypeSplitPanel = defineCommand<{
  typeId: Id;
  path: GridPath;
  dir: SplitDir;
  at?: number;
  bar?: number | null;
  inRow?: boolean;
}>({
  name: 'windowType.splitPanel',
  label: 'Rozdělit pole',
  description:
    'Rozdělí pole mřížky okna sloupkem (dir = cols) nebo příčkou (dir = rows). at = velikost prvního ' +
    'dílu v mm (u příčky horního), chybí = půlka. bar = šířka sloupku (chybí = jako rám, 0 = štulp: ' +
    'dvoukřídlé okno bez sloupku, křídla se dovírají na sebe). Nové pole převezme otevírání (sloupkem se ' +
    'závěsy otočí). inRow = true: pole v řadě stejných sloupků dostane souseda ve stejné řadě (okno 1 → 2 → 3 ' +
    'díly, ne díl v dílu); at se pak měří od osy sousedního sloupku.',
  group: 'Okno',
  params: S.object(
    {
      typeId: S.id,
      path: GRID_PATH,
      dir: S.enumOf(['cols', 'rows'], 'sloupek / příčka'),
      at: S.number('mm', { exclusiveMinimum: 0 }),
      bar: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }] } as JsonSchema,
      inRow: { type: 'boolean' },
    },
    ['typeId', 'path', 'dir'],
  ),
  run: (m, p) =>
    withGrid(m, p.typeId, (g, t) => {
      const bar = p.bar ?? null;
      if (!p.inRow) return splitPanel(g, p.path, p.dir, p.at, bar);
      const out = splitInRow(
        g,
        { path: p.path, dir: p.dir, bar, ...(p.at ? { at: p.at } : {}) },
        boundsIn(t),
      );
      const row = rowOf(g, p.path, p.dir, bar) ?? p.path;
      assertParts(boundsIn({ ...t, grid: out })(row));
      return out;
    }),
});

export const windowTypeMergePanel = defineCommand<{ typeId: Id; path: GridPath; part?: boolean }>({
  name: 'windowType.mergePanel',
  label: 'Zrušit dělení',
  description:
    'Zruší dělení na cestě path (nebo dělení, ve kterém leží pole path); zůstane první pole. part = true: v řadě ' +
    'tří a více dílů zruší jen díl path a jeho místo dostane soused.',
  group: 'Okno',
  params: S.object({ typeId: S.id, path: GRID_PATH, part: { type: 'boolean' } }, ['typeId', 'path']),
  run: (m, p) =>
    withGrid(m, p.typeId, (g, t) => (p.part ? mergePart(g, p.path, boundsIn(t)) : mergeAt(g, p.path))),
});

export const windowTypeSetPanel = defineCommand<
  { typeId: Id; path: GridPath } & Partial<Omit<GridPanel, 'kind'>>
>({
  name: 'windowType.setPanel',
  label: 'Otevírání pole',
  description: 'Změní pole mřížky: otevírání (op), závěsy (hinge, ze strany otvírání), výplň (sklo / plná).',
  group: 'Okno',
  params: S.object({ typeId: S.id, path: GRID_PATH, ...PANEL_PROPS }, ['typeId', 'path']),
  run: (m, p) => {
    const { typeId, path, ...patch } = p;
    return withGrid(m, typeId, (g) => setPanel(g, path, patch));
  },
});

/** Velikosti dílů, když se zadá jen jeden: musí se do dělení vejít i s ostatními. */
function withPart(t: WindowType, path: GridPath, part: { index: number; size: number | null }) {
  const n = nodeAt(t.grid, path);
  if (n.kind !== 'split') throw new GridPathError('Velikosti má jen dělení');
  const sizes = partSizes(n.sizes, part.index, part.size);
  const s = windowElevation(t).splits.find((x) => x.path.join() === path.join());
  if (!s || part.size === null) return sizes;
  const others = sizes.reduce<number>((sum, v, i) => sum + (i === part.index ? 0 : (v ?? MIN_PART)), 0);
  const max = Math.round((s.bounds[s.bounds.length - 1] ?? 0) - others);
  if (part.size < MIN_PART || part.size > max)
    throw new GridPathError(`Díl může mít ${MIN_PART} až ${max} mm (od rámu k ose sloupku)`);
  return sizes;
}

export const windowTypeSetSplit = defineCommand<{
  typeId: Id;
  path: GridPath;
  sizes?: (number | null)[];
  part?: { index: number; size: number | null };
  bar?: number | null;
}>({
  name: 'windowType.setSplit',
  label: 'Velikosti dílů',
  description:
    'Velikosti dílů dělení (mm osa k ose, null = zbytek rovným dílem) a šířka sloupku / příčky ' +
    '(null = jako rám, 0 = štulp). part = jen jeden díl (index od 0 zleva / shora), ostatní se dopočtou.',
  group: 'Okno',
  params: S.object(
    {
      typeId: S.id,
      path: GRID_PATH,
      sizes: {
        type: 'array',
        items: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }] },
      } as JsonSchema,
      part: S.object(
        {
          index: { type: 'integer', minimum: 0, description: 'pořadí dílu od 0 (zleva / shora)' },
          size: { oneOf: [{ type: 'number', exclusiveMinimum: 0 }, { type: 'null' }] } as JsonSchema,
        },
        ['index', 'size'],
      ),
      bar: { oneOf: [{ type: 'number', minimum: 0 }, { type: 'null' }] } as JsonSchema,
    },
    ['typeId', 'path'],
  ),
  run: (m, p) =>
    withGrid(m, p.typeId, (g, t) => {
      const sizes = p.part ? withPart(t, p.path, p.part) : p.sizes;
      return setSplit(g, p.path, {
        ...(sizes ? { sizes } : {}),
        ...('bar' in p ? { bar: p.bar ?? null } : {}),
      });
    }),
});

const NODE: JsonSchema = {
  type: 'object',
  description: 'uzel mřížky: {kind:"panel", op, hinge, fill} nebo {kind:"split", dir, sizes, children, bar}',
};

/** Velikost dílu nebo šířka sloupku: nezáporné číslo, nebo null (dopočítá se). */
const isSize = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0);

/** Pole mřížky z JSON; chybějící závěsy = vlevo, výplň = sklo. */
function checkPanel(o: Record<string, unknown>): GridPanel {
  const { op, hinge = 'left', fill = 'glass' } = o;
  if (!OPERATIONS.includes(op as never)) fail('invalid-params', `Neznámé otevírání ${String(op)}`);
  if (hinge !== 'left' && hinge !== 'right') fail('invalid-params', `Neznámé závěsy ${String(hinge)}`);
  if (!PANEL_FILLS.includes(fill as never)) fail('invalid-params', `Neznámá výplň ${String(fill)}`);
  return { kind: 'panel', op, hinge, fill } as GridPanel;
}

function checkNode(n: unknown, depth = 0): GridNode {
  const o = n as Record<string, unknown>;
  if (depth > 8 || !o || typeof o !== 'object')
    fail('invalid-params', 'Mřížka je příliš hluboká nebo chybná');
  if (o['kind'] === 'panel') return checkPanel(o);
  const children = Array.isArray(o['children']) ? o['children'].map((c) => checkNode(c, depth + 1)) : [];
  const sizes = Array.isArray(o['sizes']) ? (o['sizes'] as (number | null)[]) : children.map(() => null);
  if (o['kind'] !== 'split' || children.length < 2 || sizes.length !== children.length)
    fail('invalid-params', 'Dělení musí mít aspoň 2 díly a stejný počet velikostí');
  const bar = (o['bar'] ?? null) as number | null;
  if (![...sizes, bar].every(isSize))
    fail('invalid-params', 'Velikosti dílů a šířka sloupku musí být nezáporná čísla nebo null');
  const dir = o['dir'] === 'rows' ? 'rows' : 'cols';
  return { kind: 'split', dir, sizes, children, bar };
}

export const windowTypeSetGrid = defineCommand<{ typeId: Id; grid: unknown }>({
  name: 'windowType.setGrid',
  label: 'Členění okna',
  description: 'Nastaví celou mřížku polí typu najednou (strom dělení, viz windowType.list).',
  group: 'Okno',
  params: S.object({ typeId: S.id, grid: NODE }, ['typeId', 'grid']),
  run: (m, p) => withGrid(m, p.typeId, () => checkNode(p.grid)),
});

export const windowTypeResetGrid = defineCommand<{ typeId: Id }>({
  name: 'windowType.resetGrid',
  label: 'Zrušit členění',
  description: 'Zruší celé členění: zůstane jedno pole s otevíráním prvního pole.',
  group: 'Okno',
  params: S.object({ typeId: S.id }, ['typeId']),
  run: (m, p) => withGrid(m, p.typeId, (g) => firstPanel(g)),
});

export const windowTypeCopyGrid = defineCommand<{ typeId: Id; fromTypeId: Id }>({
  name: 'windowType.copyGrid',
  label: 'Převzít členění',
  description:
    'Převezme z jiného typu členění, otevírání, rám (šířky, barva, materiál) a tvar horní hrany; ' +
    'rozměr otvoru zůstane.',
  group: 'Okno',
  params: S.object({ typeId: S.id, fromTypeId: S.id }, ['typeId', 'fromTypeId']),
  run(m, p) {
    const src = typeOf(m, p.fromTypeId);
    const t = typeOf(m, p.typeId);
    const next = { ...t, grid: src.grid, frame: src.frame, shape: src.shape };
    checkType(next);
    return { model: putType(m, next) };
  },
});
