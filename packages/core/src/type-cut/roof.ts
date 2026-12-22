// Náhled typu střechy: okap (svislý řez podél krokve) a štít (řez napříč krokvemi u štítové zdi) – z generátoru
// řezu střechy (roof/section.ts) i s přesahem, podbitím, čelním prknem a žlabem (roof-overhang/, roof-edge/).
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofCut } from '../roof/section.ts';
import type { RoofType } from '../roof/types.ts';
import { wallCut } from '../section/cut.ts';
import { sectionFrame, type SectionFrame } from '../section/frame.ts';
import type { SectionRange } from '../section/types.ts';
import { allWalls } from '../wall/queries.ts';
import { GABLE, only, sceneWith } from './models.ts';
import { cutPart, type TypeCut } from './types.ts';

export interface RoofEdgeCut extends TypeCut {
  /** Přesah vzoru (mm) – okraj střechy je v x = −overhang, líc zdi v x = 0. */
  readonly overhang: number;
  /** Spodní líc krokví v x = 0 (y) a jeho stoupání na 1 mm. */
  readonly ref: number;
  readonly rise: number;
}

function roofScene(project: Model, type: RoofType) {
  const base = sceneWith('roof', project);
  const roof = only(allRoofs(base), 'střechu');
  const model: Model = {
    ...base,
    roofTypes: { ...base.roofTypes, [roof.typeId]: { ...type, id: roof.typeId } },
  };
  return { model, roof };
}

function cutAll(project: Model, type: RoofType, f: SectionFrame, range: SectionRange): TypeCut {
  const { model, roof } = roofScene(project, type);
  return {
    own: roofCut(model, roof, f, range).map((p) => cutPart(p)),
    env: allWalls(model).flatMap((w) => wallCut(model, w, f, range).map((p) => cutPart(p))),
  };
}

const shifted = (c: TypeCut, dx: number, dy: number): TypeCut => {
  const at = (p: { x: number; y: number }) => vec(p.x + dx, p.y + dy);
  const move = (p: TypeCut['own'][number]): TypeCut['own'][number] => ({
    ...p,
    shapes: p.shapes.map((s) => ({ outer: s.outer.map(at), holes: s.holes.map((h) => h.map(at)) })),
    band: { ...p.band, path: { ...p.band.path, start: at(p.band.path.start), end: at(p.band.path.end) } },
  });
  return { own: c.own.map(move), env: c.env.map(move) };
};

/** Kolik mm před okrajem střechy začíná výřez (žlab, čelní prkno). */
const MARGIN = 400;

/** Okap: x = 0 na líci zdi, dovnitř roste, y = 0 na spodním líci krokví nad lícem zdi; výřez do `inside` mm. */
export function roofEaveCut(project: Model, type: RoofType, inside: number, below: number): RoofEdgeCut {
  const x = GABLE.length / 2;
  const u0 = -GABLE.eave - MARGIN;
  // Osa u roste od okapu (y = 0) dovnitř.
  const f = sectionFrame({ points: [vec(x, u0), vec(x, inside)], direction: 'left', depth: 0 });
  const range = { bottom: GABLE.ref - below, top: GABLE.ref + 20000 };
  const rise = Math.tan((GABLE.slope * Math.PI) / 180);
  return {
    ...shifted(cutAll(project, type, f, range), u0, -GABLE.ref),
    overhang: GABLE.eave,
    ref: 0,
    rise,
  };
}

/** Štít: x = 0 na líci štítové zdi, y = 0 na spodním líci krokví v místě řezu. */
export function roofVergeCut(project: Model, type: RoofType, inside: number, below: number): RoofEdgeCut {
  const y = GABLE.span / 4;
  const ref = GABLE.ref + y * Math.tan((GABLE.slope * Math.PI) / 180);
  const u0 = -GABLE.gable - MARGIN;
  // Pohled od okapu ke hřebeni: štít x = 0 vlevo.
  const f = sectionFrame({ points: [vec(u0, y), vec(inside, y)], direction: 'left', depth: 0 });
  const range = { bottom: ref - below, top: ref + 20000 };
  return {
    ...shifted(cutAll(project, type, f, range), u0, -ref),
    overhang: GABLE.gable,
    ref: 0,
    rise: 0,
  };
}
