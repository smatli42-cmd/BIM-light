// Dotaz na 2D kresbu (základ 22) pro AI: položky s vlastníkem, tvarem, úchyty a mírami.
import { S } from '../commands/schema.ts';
import { hatchArea, shapeLength } from '../drafting/path.ts';
import { shapeVertices } from '../drafting/transform.ts';
import { DRAFT_KIND_NAMES } from '../drafting/types.ts';
import { liveDraft } from '../furniture/label.ts';
import type { Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const draftList = defineQuery<{ storeyId?: Id; sectionId?: Id }, unknown>({
  name: 'draft.list',
  label: '2D kresba',
  description:
    'Položky 2D kresby (volitelně jen storeyId = půdorys podlaží, nebo sectionId = řez): id, kind (line, ' +
    'polyline, arc, circle, hatch), name, owner, shape (souřadnice v mm), vertices (úchyty pro ' +
    'draft.setVertex), length (délka / obvod), area (u šrafy bez ostrůvků, m²), pen, lineType, color, ' +
    'annotationLayerId, locked. Popiska nábytku (shape.link) má text živě z údajů kusu.',
  group: 'Kresba 2D',
  params: S.object({ storeyId: S.id, sectionId: S.id }, []),
  run: (m, p) =>
    Object.values(m.drafts)
      .filter((d) =>
        p.storeyId
          ? d.owner.kind === 'storey' && d.owner.storeyId === p.storeyId
          : p.sectionId
            ? d.owner.kind === 'section' && d.owner.sectionId === p.sectionId
            : true,
      )
      // Popiska nábytku vrací živý text z kusu (I1c).
      .map((x) => liveDraft(m, x))
      .map((d) => ({
        ...d,
        kind: d.shape.kind,
        name: DRAFT_KIND_NAMES[d.shape.kind],
        vertices: shapeVertices(d.shape).map((q) => ({ x: r1(q.x), y: r1(q.y) })),
        length: r1(shapeLength(d.shape)),
        ...(d.shape.kind === 'hatch' && { area: Math.round(hatchArea(d.shape) / 1e4) / 100 }),
      })),
});
