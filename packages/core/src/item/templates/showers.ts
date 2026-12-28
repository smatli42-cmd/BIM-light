// Sprcha se žlabem a sprcha s vaničkou (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z2).
// Sprcha stojí v rohu: baterie je na boční stěně vlevo a sklo na straně do místnosti; v pravém rohu je kus zrcadlený
// (fixture/place.ts). S dveřmi se kout zavře i zpředu. Značka je z makety; spád 2 % kreslí čárkované čáry ke žlabu.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { PartDef } from '../../item-template/custom-types.ts';
import type { ItemParams, ItemShape } from '../types.ts';
import {
  block,
  choice,
  DOOR_W,
  GAP,
  GLASS,
  PANE,
  SCREEN_H,
  screenParts,
  screenPlan,
  text,
} from './shower-glass.ts';
import { circle, METAL, mmOf, portGapOf, shapeAt, waste, yesNo } from './sanitary-parts.ts';
import { handShower, HEAD_TOP, tapPlan, wallMixer } from './shower-parts.ts';
import { num, rect, seg, type ItemTemplate } from './spec.ts';

const TRAY = { key: 'body', label: 'vanička', material: 'sanitary-acrylic' } as const;
/** Výška vaničky (mm). */
const TRAY_H = 35;
/** Žlab: odstup od zadní stěny a šířka (mm). */
const [CHANNEL_Y, CHANNEL_D] = [60, 70];

const PANES = ['Pevná', 'S dveřmi', 'Bez'] as const;
const TAPS = ['Boční', 'Zadní', 'Bez'] as const;

type Plan = ItemShape['plan'];
/** Půdorys sprchy: dno, sklo a baterie. */
function showerPlan(p: ItemParams, floor: Plan): Plan {
  const { glass, swing } = screenPlan(p);
  const tap = text(p, 'tap');
  const side = tap === 'Boční';
  const t =
    tap === 'Bez' ? null : tapPlan(side ? 'side' : 'back', num(p, side ? 'depth' : 'width') / 2, true);
  return {
    coarse: [...floor.coarse, ...glass, ...(t?.coarse ?? [])],
    medium: [...floor.medium, ...glass, ...swing, ...(t?.medium ?? [])],
    fine: [...floor.fine, ...glass, ...swing, ...(t?.fine ?? [])],
  };
}

const mixers = (): PartDef[] => {
  const z = { z: 'axis', headZ: 'head' };
  const side = { id: 'b', along: 'depth / 2', ...z };
  const back = { id: 'z', along: 'width / 2', ...z };
  return [
    ...wallMixer('side', side, 'tap = "Boční"', '1 = 1'),
    ...wallMixer('back', back, 'tap = "Zadní"', '1 = 1'),
    ...handShower('side', side, 'tap = "Boční" and hand', '1 = 1'),
    ...handShower('back', back, 'tap = "Zadní" and hand', '1 = 1'),
  ];
};

const TAP_MEASURES = [
  mmOf('axis', 'Výška baterie', 1100, 800, 1400),
  mmOf('head', 'Výška hlavice', 2050, 1900, 2400),
  portGapOf(150),
  choice('pane', 'Zástěna', PANES),
  choice('tap', 'Baterie na stěně', TAPS),
  yesNo('hand', 'Ruční sprcha'),
];
const DOOR_CHECK = {
  formula: `pane <> "S dveřmi" or door <= width - ${PANE}`,
  message: 'dveře zástěny jsou širší než sprcha',
};
const HEAD_CHECK = { formula: 'axis + 300 <= head', message: 'hlavice musí být aspoň 300 mm nad baterií' };

const size = (p: ItemParams) => ({
  ...{ width: num(p, 'width'), depth: num(p, 'depth') },
  height: text(p, 'tap') === 'Bez' ? num(p, 'height') : Math.max(num(p, 'height'), num(p, 'head') + HEAD_TOP),
});

/** Žlab, čáry spádu k jeho koncům a šipka spádu. */
function channelPlan(p: ItemParams): Plan {
  const [w, d, c] = [num(p, 'width'), num(p, 'depth'), num(p, 'channel')];
  const [x0, x1, y1] = [(w - c) / 2, (w + c) / 2, CHANNEL_Y + CHANNEL_D];
  const mid = CHANNEL_Y + CHANNEL_D / 2;
  const channel = rect(x0, CHANNEL_Y, c, CHANNEL_D, 'outline');
  const slope = [seg(0, d, x0, y1, 'hidden'), seg(w - PANE, d, x1, y1, 'hidden'), seg(x0, mid, x1, mid)];
  const [from, to] = [d * 0.75, d * 0.35];
  const arrow = [
    seg(w / 2, from, w / 2, to, 'hidden'),
    seg(w / 2 - 40, to + 80, w / 2, to, 'hidden'),
    seg(w / 2 + 40, to + 80, w / 2, to, 'hidden'),
  ];
  return {
    coarse: [channel],
    medium: [channel, ...slope],
    fine: [channel, ...slope, rect(w / 2 - 45, mid - 45, 90, 90), ...arrow],
  };
}

export const SHOWER: ItemTemplate = builtinItemTemplate(
  {
    ...{
      id: 'shower',
      name: 'Sprcha se žlabem',
      markPrefix: 'SP',
      ifcPredefined: 'SHOWER',
      function: 'fixture',
    },
    params: [
      mmOf('width', 'Šířka', 900, 700, 2000),
      mmOf('depth', 'Délka', 1200, 700, 2400),
      mmOf('channel', 'Žlab', 750, 300, 1900),
      ...[SCREEN_H, DOOR_W, ...TAP_MEASURES],
    ],
    checks: [
      { formula: 'channel <= width - 40', message: 'žlab je delší než šířka sprchy' },
      ...[DOOR_CHECK, HEAD_CHECK],
    ],
    roles: [GLASS, METAL],
    parts: [
      block('zlab', 'Rošt žlabu', 'metal', {
        ...{ x: '(width - channel) / 2', y: CHANNEL_Y, z: 0, dx: 'channel', dy: CHANNEL_D, dz: 3 },
      }),
      ...screenParts(GAP),
      ...mixers(),
    ],
  },
  { size, plan: (p) => showerPlan(p, channelPlan(p)) },
);

function trayPlan(p: ItemParams): Plan {
  const [w, d] = [num(p, 'width'), num(p, 'depth')];
  const outline = rect(0, 0, w, d, 'outline');
  const cross = [seg(0, 0, w, d), seg(w, 0, 0, d), circle(w / 2, d / 2, 45)];
  const rim = shapeAt('roundRect', [w - 80, d - 80, 40], w / 2, d / 2);
  return { coarse: [outline], medium: [outline, ...cross], fine: [outline, ...rim, ...cross] };
}

const tray: PartDef = {
  ...{ id: 'vanicka', name: 'Sprchová vanička', role: 'body' },
  shape: {
    ...{ kind: 'loft', axis: 'z', segments: 32, rimFillet: 4 },
    sections: [0, TRAY_H].map((at) => ({ at, contour: { roundRect: ['width', 'depth', 6] } })),
    hollow: {
      sections: [
        { at: TRAY_H, contour: { roundRect: ['width - 80', 'depth - 80', 40] }, edge: true },
        { at: 16, contour: { roundRect: ['width - 110', 'depth - 110', 30] } },
      ],
    },
  },
  ...{ x: 'width / 2', y: 'depth / 2', z: 0 },
};

export const SHOWER_TRAY: ItemTemplate = builtinItemTemplate(
  {
    ...{ id: 'showerTray', name: 'Sprcha s vaničkou', markPrefix: 'SP', ifcPredefined: 'SHOWER' },
    function: 'fixture',
    params: [
      mmOf('width', 'Šířka', 900, 700, 2000),
      mmOf('depth', 'Délka', 900, 700, 2000),
      ...[SCREEN_H, DOOR_W, ...TAP_MEASURES],
    ],
    checks: [DOOR_CHECK, HEAD_CHECK],
    roles: [TRAY, GLASS, METAL],
    parts: [tray, waste({ x: 'width / 2', y: 'depth / 2', z: 16 }), ...screenParts(TRAY_H), ...mixers()],
  },
  { size, plan: (p) => showerPlan(p, trayPlan(p)) },
);
