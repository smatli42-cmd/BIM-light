// Co řez a detail na výkrese podhledů ukazují navíc (P6, předloha): záclona pod kolejnicí a svit LED pásku. Řezy mimo výkres
// podhledů je nemají, aby v nich nepřekážely.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lineIntervals, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { ceilingFaces, type CeilingFace } from './edge-bodies.ts';
import { sectionOf } from './edge-section.ts';
import { boxOf, type LevelBox } from './level-box.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import { solvedCeiling } from './solve.ts';

/** Je řez hlavním řezem nebo detailem výkresu podhledů? */
export const onCeilingSheet = (m: Model, sectionId: Id): boolean =>
  !!m.sections[sectionId]?.ceilingDetail ||
  Object.values(m.views).some((v) => v.ceilingSheet?.sectionId === sectionId);

/** Záclona (mm): výška nad podlahou, délka a výška vlny, nejmenší odstup dvou záclon; svit: dosah po stropě a průhlednost. */
const CURTAIN = { above: 40, wave: 260, swing: 22, near: 700 } as const;
const GLOW = { reach: 260, back: 25, transparency: 70 } as const;

function curtain(b: LevelBox, floor: number): Vec2[] {
  const x = (b.x0 + b.x1) / 2;
  const [z1, z0] = [b.y0, floor + CURTAIN.above];
  const n = Math.max(8, Math.round(((z1 - z0) / CURTAIN.wave) * 8));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: x + CURTAIN.swing * Math.sin((i * Math.PI) / 4),
    y: z1 - ((z1 - z0) * i) / n,
  }));
}

/** Svit od pásku vzhůru k vyššímu podhledu nebo stropu, ven od hrany. */
function glow(m: Model, x: ShownCeiling, q: CeilingFace, b: LevelBox, f: SectionFrame): Vec2[] | null {
  const c = (b.x0 + b.x1) / 2;
  const upper = q.upper && solvedCeiling(m, q.upper.ceilingId);
  const top = upper?.levels.find((l) => l.id === q.upper?.levelId)?.bottom ?? x.s.structure;
  const low = x.s.regions
    .filter((r) => r.levelId === q.levelId)
    .flatMap((r) => lineIntervals(f, ringsOf(r.polygons)));
  const ends = low.flat().sort((p, r) => Math.abs(p - c) - Math.abs(r - c));
  const side = Math.sign((ends[0] ?? c) - c);
  if (!side || top - b.y1 < 5) return null;
  return [
    { x: c, y: b.y1 },
    { x: c - side * GLOW.back, y: top },
    { x: c + side * GLOW.reach, y: top },
  ];
}

export function drawSheetParts(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  const [cloth, light] = [x.g.item('ceiling.curtain')?.stroke, x.g.item('ceiling.glow')?.stroke];
  const elementId = x.s.ceiling.id;
  /** Kde už záclona visí: dvě kolejnice jednoho kaslíku nesou jen jednu. */
  const hung: number[] = [];
  return ceilingFaces(m, x.s).flatMap((q): Primitive[] => {
    const kind = m.ceilingEdgeTypes[q.edgeTypeId]?.kind;
    return sectionOf(q, f).flatMap((p): Primitive[] => {
      const b = boxOf(p.outer);
      if (
        cloth &&
        q.role === 'metal' &&
        (kind === 'curtain' || kind === 'curtainLed') &&
        hung.every((u) => Math.abs(u - b.x0) > CURTAIN.near)
      ) {
        hung.push(b.x0);
        const source = { elementId, role: 'záclona v řezu' };
        return [{ kind: 'line', points: curtain(b, x.s.floor), closed: false, stroke: cloth, source }];
      }
      const polygon = light && q.role === 'led' && kind !== 'ledCorner' ? glow(m, x, q, b, f) : null;
      if (!polygon || !light) return [];
      const { transparency } = GLOW;
      return [
        { kind: 'fill', polygon, color: light.color, transparency, source: { elementId, role: 'svit LED' } },
      ];
    });
  });
}
