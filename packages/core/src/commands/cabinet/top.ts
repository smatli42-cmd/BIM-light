// Volná deska (fronta-nalezu-2 PK-5, navazuje na PM5-10): pracovní deska s vlastním obrysem bez skříní pod ní –
// atyp bez korpusu s jedním vodorovným dílcem role deska stolu. Obrys v půdorysu desky (x = délka, y = hloubka
// od levého předního rohu); point = počátek obrysu, elevation = spodní líc desky nad podlahou.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import { checkedFurnitureMark } from '../furniture/marks.ts';
import { nextBoardId } from '../../cabinet/spaces.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { storeyOf } from '../lookup.ts';
import { CONTOUR, contourIn, type ContourIn } from '../profile/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { boardWithOutline } from './outline.ts';
import { defaultRoles, GROUP, putCabinet, withRoleMaterial } from './shared.ts';

interface TopIn {
  storeyId: Id;
  point: Vec2;
  angle?: number;
  elevation: number;
  contour?: ContourIn;
  width?: number;
  depth?: number;
  thickness?: number;
  name?: string;
  mark?: string;
  status?: Status;
}

export const cabinetCreateTop = defineCommand<TopIn>({
  name: 'cabinet.createTop',
  label: 'Volná deska',
  description:
    'Nábytek: volná pracovní deska bez skříní pod ní (pult, deska na konzolách, na nohách z cabinet.addProfilePart) ' +
    's vlastním obrysem contour {points, bulges?, holes?} v mm od levého předního rohu (x = délka, y = hloubka), ' +
    'nebo obdélník width × depth. point = počátek obrysu v půdorysu, angle natočení (°), elevation = spodní líc ' +
    'desky nad podlahou, thickness tloušťka (výchozí 25). Je to atyp bez korpusu: další dílce (konzoly, nohy, ' +
    'lišty) přidá cabinet.addBoard / addProfilePart, materiál cabinet.paint. Vrací id atypu a boardId desky.',
  group: GROUP,
  examples: [
    {
      storeyId: 'STOREY_ID',
      point: { x: 0, y: 0 },
      elevation: 875,
      contour: {
        points: [
          { x: 0, y: 0 },
          { x: 2400, y: 0 },
          { x: 2400, y: 1200 },
          { x: 1800, y: 1200 },
          { x: 1800, y: 600 },
          { x: 0, y: 600 },
        ],
      },
    },
    { storeyId: 'STOREY_ID', point: { x: 0, y: 0 }, elevation: 720, width: 1600, depth: 700, thickness: 40 },
  ],
  params: S.object(
    {
      storeyId: S.id,
      point: S.point,
      angle: S.number('natočení desky (°, proti směru hodin), výchozí 0'),
      elevation: S.number('spodní líc desky nad podlahou (mm)', { minimum: 0 }),
      contour: CONTOUR,
      width: S.number('délka obdélníkové desky (mm), bez contour', { minimum: 10 }),
      depth: S.number('hloubka obdélníkové desky (mm), bez contour', { minimum: 10 }),
      thickness: S.number('tloušťka desky (mm), výchozí 25', { minimum: 6, maximum: 120 }),
      name: { type: 'string', description: 'název (výchozí Deska)' },
      mark: { type: 'string', description: 'označení atypu (A12)' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
    },
    ['storeyId', 'point', 'elevation'],
  ),
  run(model0, p, ctx) {
    storeyOf(model0, p.storeyId);
    if (!p.contour && (p.width === undefined || p.depth === undefined))
      fail('invalid-params', 'Zadej contour, nebo width a depth');
    const r = defaultRoles(model0, ctx.newId);
    const empty: Cabinet = {
      id: ctx.newId(),
      ifcClass: 'IfcFurniture',
      category: 'furniture',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      storeyId: p.storeyId,
      position: { x: p.point.x, y: p.point.y },
      angle: p.angle ?? 0,
      elevation: p.elevation,
      mark: p.mark?.trim() ? checkedFurnitureMark(r.model, p.mark) : nextFurnitureMark(r.model, 'cabinet'),
      name: p.name ?? 'Deska',
      roles: r.roles,
      boards: [],
    };
    const got = withRoleMaterial(r.model, empty, 'tableTop', ctx.newId);
    const rect: Board = {
      id: nextBoardId([]),
      role: 'tableTop',
      name: 'deska',
      orientation: 'flat',
      ...{ x: 0, y: 0, z: 0 },
      length: p.width ?? 100,
      width: p.depth ?? 100,
      thickness: p.thickness ?? 25,
    };
    const board = p.contour ? boardWithOutline(rect, contourIn(p.contour)) : rect;
    const c = { ...got.cabinet, boards: [board] };
    return { model: putCabinet(got.model, c), created: [c.id], output: { boardId: board.id } };
  },
});
