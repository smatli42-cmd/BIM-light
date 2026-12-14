// Příkazy dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.6; Revit Split Face / Divide Parts): čára
// svisle / vodorovně přes díl nebo celou plochu, mřížka n × m. Stejné příkazy volá info box, pravé tlačítko,
// nástroj Dělit ve výkresu obkladu i AI; každý je jeden krok Zpět.
import { bindAt, bindPoint, divideGrid, divideTarget, type DividerSpec } from '../../division/divide.ts';
import { rectsBox } from '../../division/layout.ts';
import { clipParam, fromFits, lineOf, lineThrough, paramOf, pointAt } from '../../division/line.ts';
import type { RunExtent } from '../../division/segments.ts';
import type { DividerAt } from '../../division/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Wall } from '../../wall/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  faceCtx,
  GROUP,
  must,
  putDivision,
  SURFACE,
  TARGET_PARAMS,
  targetOf,
  type FaceCtx,
  type TargetSpec,
} from './division-ctx.ts';

type Face = { roomId: Id; surface: string };
type UV = { u: number; v: number };

export const FROM: JsonSchema = {
  type: 'string',
  pattern: '^(start|end|floor|ceiling|opening:.+:(left|right|axis)|sill:.+|head:.+)$',
  description:
    'od čeho se d měří: svislá start / end (začátek / konec líce) nebo opening:<id>:left|right|axis ' +
    '(ostění / osa otvoru), vodorovná floor / ceiling nebo sill:<id> / head:<id> (parapet / nadpraží)',
};

const POINT: JsonSchema = {
  type: 'object',
  description: 'bod šikmé čáry (u mm od začátku líce, v mm nad čistou podlahou)',
  required: ['u', 'v'],
  additionalProperties: false,
  properties: { u: { type: 'number' }, v: { type: 'number' } },
};

/** Poloha čáry z `d` + `from`, jinak z bodu `at` (vazba na bližší konec / podlahu), jinak střed cíle `mid`. */
function positionOf(
  p: { dir: 'v' | 'h'; d?: number; from?: DividerAt['from']; at?: UV },
  ext: RunExtent,
  mid: number,
): DividerAt {
  if (p.d !== undefined) {
    const from = p.from ?? (p.dir === 'v' ? 'start' : 'floor');
    if (!fromFits(p.dir, from))
      fail(
        'invalid-params',
        'Svislá čára se měří od start / end / otvoru, vodorovná od floor / ceiling / parapetu',
      );
    if (['start', 'end', 'floor', 'ceiling'].includes(from) && p.d < 0)
      fail('invalid-params', 'd musí být ≥ 0');
    return { from, d: p.d };
  }
  return bindAt(p.dir, p.at ? (p.dir === 'v' ? p.at.u : p.at.v) : Math.round(mid), ext);
}

/** Šikmá čára jde jen na rovinném líci (Rozhodl Code 9; Revit Split Face na oblouk vůbec nejde). */
export const freeLineAllowed = (wall: Wall | undefined): boolean =>
  !wall || wall.path.kind !== 'arc' || Math.abs(wall.path.bulge) <= 1e-9;

/** Šikmá čára (Rozhodl Code 9: jen rovinný líc) dvěma body s vazbou k bližšímu konci a podlaze. */
function freeSpec(
  model: Model,
  c: FaceCtx,
  ext: RunExtent,
  a?: UV,
  b?: UV,
): { spec: DividerSpec; near: number } {
  if (!a || !b) fail('invalid-params', 'Šikmá čára (dir free) potřebuje dva body a a b');
  const el = c.wallId ? model.elements[c.wallId] : undefined;
  if (!freeLineAllowed(el?.category === 'wall' ? (el as Wall) : undefined))
    fail('invalid', 'Šikmá čára jen na rovinném líci (oblouková stěna: svisle nebo vodorovně)');
  const pa = { x: a.u, y: a.v };
  const pb = { x: b.u, y: b.v };
  // Přímka dvěma body; uložené body = její průsečíky s okrajem líce (bod za koncem líce = táž přímka).
  const through =
    lineThrough(pa, pb) ?? fail('invalid-params', 'Body šikmé čáry musí být od sebe aspoň 1 mm');
  const cut = clipParam(through, { u0: 0, u1: ext.length, v0: ext.vb, v1: ext.vt });
  if (!cut) fail('invalid', 'Šikmá čára líc mine');
  const [ca, cb] = [pointAt(through, cut[0]), pointAt(through, cut[1])];
  const pts = [bindPoint(ca, ext), bindPoint(cb, ext)] as const;
  const spec: DividerSpec = { dir: 'free', at: pts[0].u, pts };
  const line = lineOf(spec, ext);
  if (!line) fail('invalid', 'Čára leží mimo plochu');
  return { spec, near: paramOf(line, { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }) };
}

type DivideParams = Face &
  TargetSpec & {
    dir: 'v' | 'h' | 'free';
    d?: number;
    from?: DividerAt['from'];
    a?: UV;
    b?: UV;
    extent?: 'part' | 'surface';
  };

/** Čára příkazu a místo kliknutí (parametr po přímce) pro výběr úseku. */
function specOf(model: Model, c: FaceCtx, p: DivideParams, run: number, mid: { u: number; v: number }) {
  const ext = c.exts[run] ?? fail('not-found', 'Úsek neexistuje');
  if (p.dir === 'free') {
    return freeSpec(model, c, ext, p.a, p.b);
  }
  const at = positionOf({ ...p, dir: p.dir }, ext, p.dir === 'v' ? mid.u : mid.v);
  const near = p.at ? (p.dir === 'v' ? p.at.v : p.at.u) : undefined;
  const line = lineOf({ dir: p.dir, at }, ext);
  const pos = line ? (p.dir === 'v' ? line.o.x : line.o.y) : NaN;
  if (!(pos > 0 && pos < (p.dir === 'v' ? ext.length : ext.vt))) fail('invalid', 'Čára leží mimo plochu');
  return { spec: { dir: p.dir, at } as DividerSpec, near };
}

export const coveringDivide = defineCommand<DivideParams>({
  name: 'covering.divide',
  label: 'Rozdělit plochu',
  description:
    'Rozdělí díl plochy povrchu (nebo buňku zóny) čarou: dir v = svislá, h = vodorovná, free = šikmá ' +
    '(podkroví, schodiště; body a, b – čára se protáhne k hranám dílu). Cíl: part (id dílu), cell, at ' +
    '(bod u, v – díl nebo buňka pod ním), nebo zone; u šikmé bez cíle díl pod středem a–b. Poloha d (mm) ' +
    'od from (svislá start / end líce nebo opening:<id>:left|right|axis, vodorovná floor / ceiling nebo ' +
    'sill:<id> / head:<id> – čára jde s otvorem), nebo bod at; bez polohy v polovině cíle. extent part ' +
    '(výchozí) = čára jen přes díl, surface = přes celou plochu. Díl vlevo / dole si nechá id, typ ' +
    'a počátek, nový díl má stejný typ (created = [id čáry, id nového dílu]); buňka zóny se rozdělí na dva ' +
    'díly s typem zóny. Díly ukáže dotaz covering.division.',
  group: GROUP,
  params: S.object(
    {
      roomId: S.id,
      surface: SURFACE,
      ...TARGET_PARAMS,
      dir: S.enumOf(['v', 'h', 'free'], 'v = svislá, h = vodorovná, free = šikmá (body a, b)'),
      d: { type: 'number', description: 'poloha čáry (mm od from; od otvoru i záporná)' },
      from: FROM,
      a: POINT,
      b: POINT,
      extent: S.enumOf(['part', 'surface'], 'part = jen přes díl (výchozí), surface = přes celou plochu'),
    },
    ['roomId', 'surface', 'dir'],
  ),
  examples: [
    { roomId: 'ROOM_ID', surface: 'WALL_ID:ref', zone: 1, dir: 'v', d: 1200 },
    { roomId: 'ROOM_ID', surface: 'WALL_ID:ref', part: 'p1', dir: 'h', d: 900, from: 'floor' },
    { roomId: 'ROOM_ID', surface: 'WALL_ID:ref', dir: 'free', a: { u: 0, v: 1500 }, b: { u: 3000, v: 2600 } },
  ],
  run(model, p) {
    const c = faceCtx(model, p.roomId, p.surface);
    const ab = p.a && p.b ? { u: (p.a.u + p.b.u) / 2, v: (p.a.v + p.b.v) / 2 } : undefined;
    const t = targetOf(c, p.dir === 'free' && !targetGiven(p) && ab ? { ...p, at: ab } : p);
    const l = c.layout(t.run);
    const box = rectsBox(t.cells.flatMap((k) => l.grid.cells[k]?.rects ?? []));
    const mid = box ? { u: (box.u0 + box.u1) / 2, v: (box.v0 + box.v1) / 2 } : { u: 0, v: 0 };
    const { spec, near } = specOf(model, c, p, t.run, mid);
    const r = must(
      divideTarget(c.division, c.exts, t, spec, {
        surface: p.extent === 'surface',
        ...(near !== undefined && { near }),
      }),
    );
    return { model: putDivision(model, c, r.division, r.created.slice(1)), created: r.created };
  },
});

const targetGiven = (p: TargetSpec) =>
  p.part !== undefined || p.cell !== undefined || p.at !== undefined || p.zone !== undefined;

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
