// Bidet závěsný a stojící (docs/navrh-zarizovaci-predmety.md kap. 4, etapa Z5): mísa „D“ 360 × 530 s hranou 430,
// oválná prohlubeň a stojánková baterie na ploše u stěny. Značka je z makety.
import { builtinItemTemplate } from '../../item-template/builtin.ts';
import type { LoftSection } from '../../item-template/custom-types.ts';
import {
  CERAMIC,
  circle,
  drainOf,
  METAL,
  mixer,
  mmOf,
  portGapOf,
  shapeAt,
  supplyOf,
  waste,
  yesNo,
} from './sanitary-parts.ts';
import { num, seg, type ItemTemplate } from './spec.ts';

/** Osa baterie od stěny, začátek prohlubně a okraj kolem ní (mm). */
const [TAP_Y, BACK, SIDE] = [90, 165, 60];
/** Hloubka prohlubně (mm). */
const DEEP = 130;

const d = (w: string, len: string, side: string, n = 2) => ({ dShape: [w, len, side, n] });
const rimAt = { at: 'rim', contour: d('width', 'depth', 'side') };

/** Mísa: obrysy od spodku k okraji; prohlubeň je u obou druhů stejná. */
const bidet = (
  own: { readonly id: string; readonly name: string; readonly baseFillet: number },
  sections: readonly LoftSection[],
): ItemTemplate =>
  builtinItemTemplate(
    {
      ...{ id: own.id, name: own.name, markPrefix: 'BI', ifcPredefined: 'BIDET', function: 'fixture' },
      params: [
        mmOf('width', 'Šířka', 360, 320, 420),
        mmOf('depth', 'Vyložení', 530, 460, 650),
        mmOf('rim', 'Výška hrany', 430, 380, 480),
        drainOf(150, 350),
        ...[supplyOf(215), portGapOf(120)],
        yesNo('tap', 'Baterie'),
      ],
      derived: [
        { key: 'side', formula: 'max(depth - width / 2, depth * 0.3)' },
        { key: 'iw', formula: `width - ${2 * SIDE}` },
        { key: 'il', formula: `depth - ${BACK} - 55` },
        { key: 'iy', formula: `${BACK} + il / 2` },
        { key: 'low', formula: 'rim - 260' },
      ],
      roles: [CERAMIC, METAL],
      parts: [
        {
          ...{ id: 'misa', name: 'Mísa', role: 'body' },
          shape: {
            ...{ kind: 'loft', axis: 'z', smooth: true, rimFillet: 8, baseFillet: own.baseFillet },
            sections: [...sections, rimAt],
            hollow: {
              ...{ smooth: true, rimFillet: 8, bottomFillet: 20 },
              sections: [
                { at: 'rim', contour: { ellipse: ['iw', 'il'] }, shift: [0, 'iy'], edge: true },
                {
                  at: `rim - ${DEEP / 2}`,
                  contour: { ellipse: ['iw * 0.84', 'il * 0.84'] },
                  shift: [0, 'iy - 10'],
                },
                {
                  at: `rim - ${DEEP}`,
                  contour: { ellipse: ['iw * 0.5', 'il * 0.5'] },
                  shift: [0, 'iy - 40'],
                },
              ],
            },
          },
          ...{ x: 'width / 2', y: 0, z: 0 },
        },
        waste({ x: 'width / 2', y: 'iy - 40', z: `rim - ${DEEP}` }),
        ...mixer({ x: 'width / 2', y: TAP_Y, z: 'rim' }, 'tap'),
      ],
    },
    {
      size: (p) => ({ width: num(p, 'width'), depth: num(p, 'depth'), height: num(p, 'rim') }),
      plan: (p) => {
        const [w, len] = [num(p, 'width'), num(p, 'depth')];
        const [x, il] = [w / 2, len - BACK - 55];
        const side = Math.max(len - w / 2, len * 0.3);
        const outline = shapeAt('dShape', [w, len, side, 2], x, 0, 'outline');
        const bowl = shapeAt('ellipse', [w - 2 * SIDE, il], x, BACK + il / 2);
        const tap = num(p, 'tap') ? [circle(x, TAP_Y, 18)] : [];
        const spout = num(p, 'tap') ? [seg(x, TAP_Y, x, TAP_Y + 100)] : [];
        const medium = [...outline, ...bowl, ...tap];
        return {
          ...{ coarse: outline, medium },
          fine: [...medium, circle(x, BACK + il / 2 - 40, 20), ...spout],
        };
      },
    },
  );

export const BIDET_WALL = bidet({ id: 'bidetWall', name: 'Bidet závěsný', baseFillet: 24 }, [
  { at: 'low', contour: d('width * 0.62', 'depth * 0.64', 'depth * 0.36') },
  { at: 'low + 95', contour: d('width * 0.8', 'depth * 0.83', 'depth * 0.46') },
  { at: 'rim - 70', contour: d('width * 0.97', 'depth * 0.97', 'side * 0.97') },
]);

export const BIDET = bidet({ id: 'bidet', name: 'Bidet stojící', baseFillet: 4 }, [
  { at: 0, contour: d('width * 0.66', 'depth * 0.72', 'depth * 0.45') },
  { at: 'rim * 0.4', contour: d('width * 0.66', 'depth * 0.74', 'depth * 0.45') },
  { at: 'rim * 0.8', contour: d('width * 0.94', 'depth * 0.94', 'side * 0.93') },
]);
