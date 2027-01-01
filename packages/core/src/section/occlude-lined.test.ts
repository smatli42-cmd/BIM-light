// Boční zeď vikýře na obložení střechy (zkouška vydání 6, 1. 1. 2027): čára mizí jen u paty a jen vůči střeše pod zdí.
import { expect, it } from 'vitest';
import type { Vec2 } from '../geometry/index.ts';
import { occluder, visibleParts, type Drawn } from './occlude.ts';

const Z = 'zkouška vydání 6 / boční zeď na obložení';
/** Obložení střechy `roofId` v líci zdi (hloubka 1 000) v obdélníku 0–2 000 × 0–`top`. */
const lining = (roofId: string, top: number) => {
  const ring = [
    { x: 0, y: 0 },
    { x: 2000, y: 0 },
    { x: 2000, y: top },
    { x: 0, y: top },
  ];
  const at = (p: Vec2) => (p.x >= 0 && p.x <= 2000 && p.y >= 0 && p.y <= top ? 1000 : Infinity);
  return { ...occluder(roofId, 1000, [ring]), body: { faces: [], ringsNear: () => [ring], at } };
};
const wall: Drawn = { elementId: 'zed', depth: 1000, front: () => 1000, lined: 'strecha' };
const base: [Vec2, Vec2] = [
  { x: 100, y: 999 },
  { x: 1900, y: 999 },
];

it(`${Z}: pata zdi v líci s koncem obložení nemá čáru`, () => {
  expect(visibleParts(...base, wall, [lining('strecha', 1000)])).toEqual([]);
});

it(`${Z}: hrana zdi v líci s jinou střechou (vikýře) zůstane`, () => {
  expect(visibleParts(...base, wall, [lining('vikyr', 1000)])).toEqual([base]);
});

it(`${Z}: svislá hrana zdi v líci obložení zůstane`, () => {
  const edge: [Vec2, Vec2] = [
    { x: 500, y: 200 },
    { x: 500, y: 800 },
  ];
  expect(visibleParts(...edge, wall, [lining('strecha', 1000)])).toEqual([edge]);
});
