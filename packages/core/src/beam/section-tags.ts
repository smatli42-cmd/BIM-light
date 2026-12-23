// Značky a popisy prvků krovu v řezu – příčná vazba (S4d, beam/tags.ts): u každého trámu, který je v řezu
// proříznutý nebo vidět do hloubky pohledu, číslo pozice na středu osy promítnuté na výkres (u, z) a popis
// podél osy. Zapíná je položka stylu řezu `beam.tag` / `beam.label`.
import type { Primitive } from '../drawing/primitives.ts';
import type { Model } from '../model/types.ts';
import type { ElementGraphics } from '../style/graphics.ts';
import { toFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { beamSolid } from './geometry.ts';
import { beamTagPrims, tagLook, type TagPlace } from './tags.ts';
import type { Beam } from './types.ts';

export function drawSectionBeamTags(
  m: Model,
  s: Section,
  beams: readonly { readonly beam: Beam; readonly g: ElementGraphics }[],
  f: SectionFrame,
  shown: ReadonlySet<string>,
): Primitive[] {
  const places = beams.flatMap(({ beam, g }): TagPlace[] => {
    const look = tagLook(g);
    if (!shown.has(beam.id) || (!look.ring && look.label === null)) return [];
    const { a, b } = beamSolid(m, beam).axis;
    const [ua, ub] = [toFrame(f, a).u, toFrame(f, b).u];
    return [
      {
        beam,
        at: { x: (ua + ub) / 2, y: (a.z + b.z) / 2 },
        dir: { x: ub - ua, y: b.z - a.z },
        ...look,
      },
    ];
  });
  return beamTagPrims(m, places, { scale: s.scale, sizes: m.display.paperSizes });
}
