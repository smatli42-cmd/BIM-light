// Stěny místnosti pro umístění panelu z editoru skříně: rovné stěny téhož podlaží od nejbližší ke skříni.
import {
  allWalls,
  cabinetBox,
  cabinetFrame,
  nearFace,
  pathLength,
  type Cabinet,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';

/** Dál už stěna k nábytku nepatří (mm). */
const REACH = 6000;

export interface NearWall {
  readonly id: Id;
  readonly name: string;
  readonly gap: number;
  readonly faceTo: (p: Vec2) => 'ref' | 'opp';
}

export function middleOf(m: Model, c: Cabinet): Vec2 {
  const [f, k] = [cabinetFrame(m, c), cabinetBox(c)];
  const [x, y] = [k.x + k.dx / 2, k.y + k.dy / 2];
  return { x: f.origin.x + f.ex.x * x + f.ey.x * y, y: f.origin.y + f.ex.y * x + f.ey.y * y };
}

export function wallList(m: Model, c: Cabinet): NearWall[] {
  const mid = middleOf(m, c);
  return allWalls(m)
    .filter((w) => w.storeyId === c.storeyId && !w.outline)
    .map((w) => ({ w, gap: nearFace(m, w, mid).gap }))
    .filter((x) => x.gap < REACH)
    .sort((a, b) => a.gap - b.gap)
    .map(({ w, gap }, i) => ({
      ...{ id: w.id, gap, name: `Stěna ${i + 1}, délka ${Math.round(pathLength(w.path))}` },
      faceTo: (p: Vec2) => nearFace(m, w, p).face,
    }));
}
