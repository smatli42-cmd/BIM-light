// Příkazy dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.6; Revit Split Face / Divide Parts): čára
// svisle / vodorovně přes díl nebo celou plochu, mřížka n × m. Stejné příkazy volá info box, pravé tlačítko,
// nástroj Dělit ve výkresu obkladu i AI; každý je jeden krok Zpět.
import { bindAt, divideGrid, divideTarget } from '../../division/divide.ts';
import { rectsBox } from '../../division/layout.ts';
import { dividerPos } from '../../division/segments.ts';
import type { DividerAt } from '../../division/types.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  faceCtx,
  GROUP,
  must,
  putDivision,
  SURFACE,
  TARGET_PARAMS,
  targetOf,
  type TargetSpec,
} from './division-ctx.ts';

type Face = { roomId: Id; surface: string };

const FROM = S.enumOf(
  ['start', 'end', 'floor', 'ceiling'],
  'od čeho se d měří: svislá start / end (začátek / konec líce), vodorovná floor / ceiling',
);

/** Poloha čáry z `d` + `from`, jinak z bodu `at` (vazba na bližší konec / podlahu), jinak střed cíle `mid`. */
function positionOf(
  p: { dir: 'v' | 'h'; d?: number; from?: DividerAt['from']; at?: { u: number; v: number } },
  ext: Parameters<typeof bindAt>[2],
  mid: number,
): DividerAt {
  if (p.d !== undefined) {
    const from = p.from ?? (p.dir === 'v' ? 'start' : 'floor');
    if ((p.dir === 'v') !== (from === 'start' || from === 'end'))
      fail('invalid-params', 'Svislá čára se měří od start / end, vodorovná od floor / ceiling');
    return { from, d: p.d };
  }
  return bindAt(p.dir, p.at ? (p.dir === 'v' ? p.at.u : p.at.v) : Math.round(mid), ext);
}

export const coveringDivide = defineCommand<
  Face & TargetSpec & { dir: 'v' | 'h'; d?: number; from?: DividerAt['from']; extent?: 'part' | 'surface' }
>({
  name: 'covering.divide',
  label: 'Rozdělit plochu',
  description:
    'Rozdělí díl plochy povrchu (nebo buňku zóny) čarou: dir v = svislá, h = vodorovná. Cíl: part (id dílu), ' +
    'cell, at (bod u, v – díl nebo buňka pod ním), nebo zone. Poloha d (mm) od from (svislá start / end líce, ' +
    'vodorovná floor / ceiling), nebo bod at; bez polohy v polovině cíle. extent part (výchozí) = čára jen přes díl, surface = přes ' +
    'celou plochu. Díl vlevo / dole si nechá id, typ a počátek, nový díl má stejný typ (created = [id čáry, ' +
    'id nového dílu]); buňka zóny se rozdělí na dva díly s typem zóny. Díly ukáže dotaz covering.division.',
  group: GROUP,
  params: S.object(
    {
      roomId: S.id,
      surface: SURFACE,
      ...TARGET_PARAMS,
      dir: S.enumOf(['v', 'h'], 'v = svislá, h = vodorovná'),
      d: { type: 'number', minimum: 0, description: 'poloha čáry (mm od from)' },
      from: FROM,
      extent: S.enumOf(['part', 'surface'], 'part = jen přes díl (výchozí), surface = přes celou plochu'),
    },
    ['roomId', 'surface', 'dir'],
  ),
  examples: [
    { roomId: 'ROOM_ID', surface: 'WALL_ID:ref', zone: 1, dir: 'v', d: 1200 },
    { roomId: 'ROOM_ID', surface: 'WALL_ID:ref', part: 'p1', dir: 'h', d: 900, from: 'floor' },
  ],
  run(model, p) {
    const c = faceCtx(model, p.roomId, p.surface);
    const t = targetOf(c, p);
    const ext = c.exts[t.run] ?? fail('not-found', 'Úsek neexistuje');
    const l = c.layout(t.run);
    const box = rectsBox(t.cells.flatMap((k) => l.grid.cells[k]?.rects ?? []));
    const mid = box ? (p.dir === 'v' ? (box.u0 + box.u1) / 2 : (box.v0 + box.v1) / 2) : 0;
    const at = positionOf(p, ext, mid);
    const near = p.at ? (p.dir === 'v' ? p.at.v : p.at.u) : undefined;
    const pos = dividerPos({ id: '', dir: p.dir, at, ends: ['edge', 'edge'] }, ext);
    if (!(pos > 0 && pos < (p.dir === 'v' ? ext.length : ext.vt))) fail('invalid', 'Čára leží mimo plochu');
    const r = must(
      divideTarget(c.division, c.exts, t, p.dir, at, {
        surface: p.extent === 'surface',
        ...(near !== undefined && { near }),
      }),
    );
    return { model: putDivision(model, c, r.division, r.created.slice(1)), created: r.created };
  },
});

export const coveringDivideGrid = defineCommand<Face & TargetSpec & { cols: number; rows: number }>({
  name: 'covering.divideGrid',
  label: 'Rozdělit plochu n × m',
  description:
    'Rozdělí díl plochy povrchu (nebo buňku zóny) na cols × rows stejných polí (obálka dílu), jako ' +
    '„Rozdělit buňky“ v tabulce. Cíl part / cell / at / zone jako covering.divide. Každé pole je díl s typem ' +
    'dílu (zóny), vlastním počátkem a křížkem; pole dole vlevo si nechá id dílu. created = id nových čar ' +
    'a dílů. Pak lze díly sloučit (covering.mergeParts) nebo jim dát typ (covering.setPart).',
  group: GROUP,
  params: S.object(
    {
      roomId: S.id,
      surface: SURFACE,
      ...TARGET_PARAMS,
      cols: { type: 'integer', minimum: 1, maximum: 20, description: 'počet sloupců' },
      rows: { type: 'integer', minimum: 1, maximum: 20, description: 'počet řad' },
    },
    ['roomId', 'surface', 'cols', 'rows'],
  ),
  examples: [{ roomId: 'ROOM_ID', surface: 'WALL_ID:ref', zone: 1, cols: 2, rows: 2 }],
  run(model, p) {
    if (p.cols * p.rows < 2) fail('invalid-params', 'Mřížka musí mít aspoň dvě pole');
    const c = faceCtx(model, p.roomId, p.surface);
    const r = must(divideGrid(c.division, c.exts, targetOf(c, p), p.cols, p.rows));
    const parts = r.created.filter((id) => id.startsWith('p'));
    return { model: putDivision(model, c, r.division, parts), created: r.created };
  },
});
