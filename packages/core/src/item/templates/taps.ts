// Baterie jako samostatný předmět (docs/navrh-zarizovaci-predmety.md kap. 4 a 6, etapa Z2): nástěnná, podomítková a
// stojánková do desky s vlastním otvorem. Výška je osa baterie nad podlahou, u hlavice její spodek. IFC IfcValve FAUCET.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { PartDef } from '../../item-template/custom-types.ts';
import type { ParamDef } from '../../item-template/measures.ts';
import type { ItemParams } from '../types.ts';
import { circle, loop, METAL, mmOf, portGapOf, turned, yesNo } from './sanitary-parts.ts';
import {
  concealedMixer,
  HAND_TOP,
  handShower,
  HEAD_D,
  HEAD_OUT,
  HEAD_TOP,
  SPOUT,
  tapPlan,
  wallMixer,
  type TapSpot,
} from './shower-parts.ts';
import { num, seg, type ItemTemplate } from './spec.ts';

const IFC = { ifcPredefined: 'FAUCET', ifcClass: 'IfcValve', function: 'fixture', markPrefix: 'BA' } as const;
const withHead = (p: ItemParams) => num(p, 'shower') !== 0;

const measures = (shower: 0 | 1): ParamDef[] => [
  mmOf('axis', 'Výška', 1100, 200, 1500),
  mmOf('head', 'Výška hlavice', 2050, 1900, 2400),
  portGapOf(150),
  { ...yesNo('shower', 'Hlavová sprcha'), default: shower },
];
const CHECK = {
  formula: 'shower = 0 or axis + 300 <= head',
  message: 'hlavice musí být aspoň 300 mm nad baterií',
};

/** Šířka tělesa baterie; s hlavicí je kus široký jako ona, s ruční sprchou sahá na obě strany stejně daleko. */
const BODY_W = 180;
const HAND_W = 220;
const widthOf = (p: ItemParams) => (withHead(p) ? HEAD_D : num(p, 'hand') ? HAND_W : BODY_W);
const SPOT: TapSpot = { id: '', along: 'mid', z: 'axis', headZ: 'head' };

/** Baterie zády na stěně: `half` = polovina výšky tělesa nad osou. */
const wallTap = (
  d: {
    readonly id: string;
    readonly name: string;
    readonly shower: 0 | 1;
    readonly half: number;
    readonly hand?: true;
  },
  parts: readonly PartDef[],
): ItemTemplate =>
  builtinItemTemplate(
    {
      ...{
        id: d.id,
        name: d.name,
        ...IFC,
        params: [
          ...measures(d.shower),
          ...(d.hand ? [{ ...yesNo('hand', 'Ruční sprcha'), default: 0 }] : []),
        ],
        checks: [CHECK],
        roles: [METAL],
        parts,
      },
      derived: [
        {
          key: 'mid',
          formula: `if(shower = 1, ${HEAD_D / 2}, ${d.hand ? `if(hand, ${HAND_W / 2}, ${BODY_W / 2})` : BODY_W / 2})`,
        },
      ],
    },
    {
      size: (p) => ({
        width: widthOf(p),
        depth: withHead(p) ? HEAD_OUT + HEAD_D / 2 : SPOUT,
        height: withHead(p)
          ? num(p, 'head') + HEAD_TOP
          : num(p, 'axis') + (num(p, 'hand') ? HAND_TOP : d.half),
      }),
      plan: (p) => tapPlan('back', widthOf(p) / 2, withHead(p)),
    },
  );

export const TAP_WALL = wallTap(
  { id: 'tapWall', name: 'Baterie na stěnu', shower: 0, half: 28, hand: true },
  [...wallMixer('back', SPOT, '1 = 1', 'shower = 1'), ...handShower('back', SPOT, 'hand', 'shower = 1')],
);
export const TAP_CONCEALED = wallTap(
  { id: 'tapConcealed', name: 'Baterie podomítková', shower: 1, half: 80 },
  concealedMixer(SPOT, 'shower = 1'),
);

/** Tělo stojánkové baterie ø 50 a otvor v desce ø 35 (mm). */
const [FOOT, HOLE] = [50, 35];

export const TAP_DECK: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'tapDeck', name: 'Baterie stojánková', ...IFC, roles: [METAL] },
    params: [mmOf('height', 'Výška', 300, 130, 450), mmOf('reach', 'Vyložení', 160, 90, 300)],
    parts: [
      turned(
        'baterie',
        'Baterie',
        { x: FOOT / 2, y: FOOT / 2, z: 0 },
        {
          points: [
            [0, 0],
            [FOOT / 2, 0],
            [FOOT / 2, 4],
            [22, 7],
            [22, 'height - 14'],
            [18, 'height - 8'],
            [0, 'height - 8'],
          ],
        },
      ),
      {
        ...{ id: 'rameno', name: 'Rameno baterie', role: 'metal' },
        shape: {
          ...{ kind: 'tube', d: 22, bend: 14, segments: 20 },
          path: [
            { x: 0, y: 0, z: 0 },
            { x: 0, y: 'reach', z: 0 },
            { x: 0, y: 'reach', z: -26 },
          ],
        },
        ...{ x: FOOT / 2, y: FOOT / 2, z: 'height - 40' },
      },
      {
        ...{ id: 'paka', name: 'Páka baterie', role: 'metal', shape: { kind: 'box' } },
        ...{ x: FOOT / 2 - 7, y: FOOT / 2 - 10, z: 'height - 8', dx: 14, dy: 'min(reach + 20, 90)', dz: 8 },
      },
      {
        ...{
          id: 'otvor',
          name: 'Otvor baterie',
          role: 'výřez',
          shape: { kind: 'cylinder', axis: 'z', sides: 24 },
        },
        ...{ x: (FOOT - HOLE) / 2, y: (FOOT - HOLE) / 2, z: -60, dx: HOLE, dy: HOLE, dz: 60 },
      },
    ],
  },
  {
    seating: { kinds: ['top'], above: () => 0 },
    size: (p) => ({ width: FOOT, depth: FOOT / 2 + num(p, 'reach') + 11, height: num(p, 'height') }),
    plan: (p) => {
      const [c, end] = [FOOT / 2, FOOT / 2 + num(p, 'reach')];
      const foot = { ...circle(c, c, c), role: 'outline' as const };
      const arm = loop([
        { x: c - 11, y: c },
        { x: c + 11, y: c },
        { x: c + 11, y: end },
        { x: c - 11, y: end },
      ]);
      return { coarse: [foot, arm], medium: [foot, arm], fine: [foot, arm, seg(c, c - 10, c, c + 80)] };
    },
  },
);
