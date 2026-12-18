// Návštěvnická deska pultu (mezera z testu pult recepce přes MCP, 2026-12-18; STAV-nabytek-atyp Rozhodl
// Code): pult o dvou výškách je jeden prvek jako recepční pult v Archicadu / Revitu – horní deska („transaction
// top“) je dílec téže skříně nad pracovní deskou podél vybraných hran jejího obrysu (i po oblouku). Obrys
// spočítá jádro z obrysu pracovní desky: pás hloubky depth, přesah overhang ven přes hranu.
import { followPath } from '../../cabinet/path-follow.ts';
import { nextBoardId } from '../../cabinet/spaces.ts';
import type { Board } from '../../cabinet/types.ts';
import { offsetBulgePath, type BulgePath } from '../../geometry/bulge-path.ts';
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

export const cabinetAddLedge = defineCommand<LedgeIn>({
  name: 'cabinet.addLedge',
  label: 'Návštěvnická deska pultu',
  description:
    'Pult o dvou výškách jako jeden prvek: přidá do skříně cabinetId horní (návštěvnickou) desku nad ' +
    'pracovní deskou podél hran follow.from…to obrysu dílce follow.boardId (indexy hran jako u ' +
    'cabinet.addBentBoard, i oblouk). height = horní líc nad spodkem skříně (výchozí 1100), depth = hloubka ' +
    'pásu (300), overhang = přesah ven přes hranu (50), thickness (25). Obrys spočítá jádro; čelo pod ní ' +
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
      thickness: S.number('tloušťka (mm), výchozí 25', { minimum: 4, maximum: 100 }),
      name: { type: 'string' },
    },
    ['cabinetId', 'follow'],
  ),
  examples: [{ cabinetId: '<id skříně>', follow: { boardId: 'd4', from: 1, to: 3 }, height: 1100 }],
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const { height = 1100, depth = 300, overhang = 50, thickness = 25 } = p;
    const edge = followPath(c, { ...p.follow, offset: 0 });
    if (!edge) fail('invalid', 'follow: dílec není plochá deska nebo hrany neexistují (cabinet.boardEdges)');
    const work = c.boards.find((b) => b.id === p.follow.boardId);
    if (work && height - thickness < work.z + work.thickness)
      fail(
        'invalid',
        `height ${height}: návštěvnická deska musí ležet nad pracovní deskou (${work.z + work.thickness})`,
      );
    const contour = bandContour(offsetBulgePath(edge, -overhang), offsetBulgePath(edge, depth - overhang));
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
