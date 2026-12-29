// Návštěvnická deska pultu (mezera z testu pult recepce přes MCP, 2026-12-18; STAV-nabytek-atyp Rozhodl
// Code): pult o dvou výškách je jeden prvek jako recepční pult v Archicadu / Revitu – horní deska („transaction
// top“) je dílec téže skříně nad pracovní deskou podél vybraných hran jejího obrysu (i po oblouku). Obrys
// spočítá jádro z obrysu pracovní desky: pás hloubky depth, přesah overhang ven přes hranu a přesahy do strany
// overhangStart / overhangEnd za konci vybraných hran (mezery recepce 3, bod 4; záporné = ustoupit).
import { followPath } from '../../cabinet/path-follow.ts';
import { nextBoardId } from '../../cabinet/spaces.ts';
import type { Board } from '../../cabinet/types.ts';
import {
  bulgeSubPath,
  offsetBulgePath,
  pathTotal,
  pointAtLength,
  type BulgePath,
} from '../../geometry/bulge-path.ts';
import { add, dot, mul, sub, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Contour } from '../../profile/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { boardWithOutline } from './outline.ts';
import { cabinetOf, GROUP, putCabinet } from './shared.ts';

interface LedgeIn {
  cabinetId: Id;
  follow: { boardId: string; from: number; to: number };
  height?: number;
  depth?: number;
  overhang?: number;
  overhangStart?: number;
  overhangEnd?: number;
  thickness?: number;
  name?: string;
}

/** Pás mezi dvěma rovnoběžnými drahami jako uzavřený obrys (vnější tam, vnitřní zpět). */
export function bandContour(outer: BulgePath, inner: BulgePath): Contour {
  const n = outer.points.length - 1;
  const back = [...inner.points].reverse();
  const backBulges = inner.bulges
    .slice(0, n)
    .map((b) => -b)
    .reverse();
  return {
    points: [...outer.points, ...back],
    bulges: [...outer.bulges.slice(0, n), 0, ...backBulges, 0],
  };
}

/** Dráha prodloužená (kladné) nebo zkrácená (záporné) o `start` / `end` za konci, prodloužení po tečně. */
export function extendEnds(p: BulgePath, start: number, end: number): BulgePath {
  const total = pathTotal(p);
  const cut = bulgeSubPath(p, Math.max(0, -start), total - Math.max(0, -end));
  const [pts, bulges] = [[...cut.points], cut.bulges.slice(0, -1)];
  if (start > 0) {
    pts.unshift(sub(pts[0] as Vec2, mul(pointAtLength(p, 0).t, start)));
    bulges.unshift(0);
  }
  if (end > 0) {
    pts.push(add(pts[pts.length - 1] as Vec2, mul(pointAtLength(p, total).t, end)));
    bulges.push(0);
  }
  return { points: pts, bulges: [...bulges, 0], closed: false };
}

/** Vnitřní kraj pásu jde na některé hraně opačně než hrana: pás by se přeložil přes sebe. */
const turnsBack = (edge: BulgePath, inner: BulgePath): boolean =>
  edge.points.slice(1).some((p, i) => {
    const [q, a, b] = [edge.points[i], inner.points[i], inner.points[i + 1]];
    return !!q && !!a && !!b && dot(sub(p, q), sub(b, a)) <= 0;
  });

export const cabinetAddLedge = defineCommand<LedgeIn>({
  name: 'cabinet.addLedge',
  label: 'Návštěvnická deska pultu',
  description:
    'Recepční pult, horní deska pultu (návštěvnická, „transaction top“). Pult o dvou výškách jako jeden prvek: přidá do skříně cabinetId horní (návštěvnickou) desku nad ' +
    'pracovní deskou podél hran follow.from…to obrysu dílce follow.boardId (indexy hran jako u ' +
    'cabinet.addBentBoard, i oblouk). height = horní líc nad spodkem skříně (výchozí 1100), depth = hloubka ' +
    'pásu (300), overhang = přesah ven přes hranu (50), overhangStart / overhangEnd = přesah do strany za ' +
    'první / poslední hranou (0, záporné = ustoupit), thickness (25). Obrys spočítá jádro; čelo pod ní ' +
    'zvedni cabinet.setBentBoard › height.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      follow: S.object(
        {
          boardId: { type: 'string', description: 'pracovní deska (dílec ve tvaru, plochý)' },
          from: S.number('první hrana obrysu', { minimum: 0 }),
          to: S.number('poslední hrana obrysu', { minimum: 0 }),
        },
        ['boardId', 'from', 'to'],
      ),
      height: S.number('horní líc nad spodkem skříně (mm), výchozí 1100', { minimum: 100, maximum: 3000 }),
      depth: S.number('hloubka pásu (mm), výchozí 300', { minimum: 50, maximum: 1500 }),
      overhang: S.number('přesah ven přes hranu (mm), výchozí 50', { minimum: -500, maximum: 500 }),
      overhangStart: S.number('přesah do strany za první hranou (mm), výchozí 0', {
        minimum: -2000,
        maximum: 1000,
      }),
      overhangEnd: S.number('přesah do strany za poslední hranou (mm), výchozí 0', {
        minimum: -2000,
        maximum: 1000,
      }),
      thickness: S.number('tloušťka (mm), výchozí 25', { minimum: 4, maximum: 100 }),
      name: { type: 'string' },
    },
    ['cabinetId', 'follow'],
  ),
  examples: [{ cabinetId: '<id skříně>', follow: { boardId: 'd4', from: 1, to: 3 }, height: 1100 }],
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const { height = 1100, depth = 300, overhang = 50, thickness = 25 } = p;
    const path = followPath(c, { ...p.follow, offset: 0 });
    if (!path) fail('invalid', 'follow: dílec není plochá deska nebo hrany neexistují (cabinet.boardEdges)');
    const work = c.boards.find((b) => b.id === p.follow.boardId);
    if (work && height - thickness < work.z + work.thickness)
      fail(
        'invalid',
        `height ${height}: návštěvnická deska musí ležet nad pracovní deskou (${work.z + work.thickness})`,
      );
    const edge = extendEnds(path, p.overhangStart ?? 0, p.overhangEnd ?? 0);
    if (edge.points.length < 2) fail('invalid', 'overhangStart / overhangEnd: deska by měla nulovou délku');
    const inner = offsetBulgePath(edge, depth - overhang);
    if (turnsBack(edge, inner))
      fail(
        'invalid',
        `depth ${depth}: pás kolem rohu se do desky nevejde, zmenši hloubku nebo vyber méně hran`,
      );
    const contour = bandContour(offsetBulgePath(edge, -overhang), inner);
    const base: Board = {
      id: nextBoardId(c.boards),
      role: 'cover',
      name: p.name ?? 'návštěvnická deska',
      orientation: 'flat',
      x: 0,
      y: 0,
      z: height - thickness,
      length: 100,
      width: 100,
      thickness,
    };
    const board = boardWithOutline(base, contour);
    return { model: putCabinet(model, { ...c, boards: [...c.boards, board] }), created: [board.id] };
  },
});
