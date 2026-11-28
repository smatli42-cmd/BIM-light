// Změna zarovnání osy hotového trámu (hlášení uživatele 2026-11-28): výchozí je „posunout osu“ – těleso
// zůstane na místě a posune se jen osa (body start / end); `keepAxis` = osa stojí a těleso se posune
// (Revit: změna Justification posune nosník). Zakončení konců a schéma jejich parametrů.
import { beamFrame, beamSection } from '../../beam/geometry.ts';
import {
  BEAM_END_CUTS,
  type Beam,
  type BeamEndCut,
  type BeamHAlign,
  type BeamVAlign,
} from '../../beam/types.ts';
import { add3, mul3 } from '../../beam/vec3.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const END_CUT_SCHEMA: JsonSchema = S.object(
  {
    kind: S.enumOf(
      BEAM_END_CUTS,
      'square = kolmo k ose, vertical = svisle, horizontal = vodorovně, angle = pod úhlem, element = oříznout k líci trámu / desky, ' +
        'roof = podle střechy roofId (okap, štít, hřeben, nároží), roofPlane = k rovině střechy, miter = pokos s trámem elementId',
    ),
    angle: S.number('úhel od kolmého řezu (°, jen angle, −80…80)'),
    elementId: S.id,
    roofId: S.id,
    side: S.enumOf(['near', 'far'], 'element: k bližšímu / vzdálenějšímu líci (tupý spoj – prochází)'),
  },
  ['kind'],
);

/** Zkontroluje zakončení (prvek musí být trám nebo deska, ne trám sám). */
export function checkCut(m: Model, b: Pick<Beam, 'id'>, c: BeamEndCut): BeamEndCut {
  if (c.kind === 'angle') {
    if (!(Math.abs(c.angle) <= 80)) fail('invalid', 'Úhel řezu musí být −80…80°');
    return { kind: 'angle', angle: c.angle };
  }
  if (c.kind === 'element') {
    const el = m.elements[c.elementId];
    if (!el || (el.category !== 'beam' && el.category !== 'slab') || el.id === b.id)
      fail('invalid', 'Oříznout jde jen k jinému trámu nebo k desce');
    return { kind: 'element', elementId: c.elementId, ...(c.side === 'far' && { side: 'far' as const }) };
  }
  if (c.kind === 'roof' || c.kind === 'roofPlane') {
    if (m.elements[c.roofId]?.category !== 'roof') fail('invalid', `Střecha ${c.roofId} neexistuje`);
    return { kind: c.kind, roofId: c.roofId };
  }
  if (c.kind === 'miter') {
    if (m.elements[c.elementId]?.category !== 'beam' || c.elementId === b.id)
      fail('invalid', 'Pokos jde jen s jiným trámem');
    return { kind: 'miter', elementId: c.elementId };
  }
  return { kind: c.kind };
}

const hOff = (v: BeamVAlign, h: number) => (v === 'top' ? -h / 2 : v === 'bottom' ? h / 2 : 0);
const lOff = (a: BeamHAlign, w: number) => (a === 'left' ? -w / 2 : a === 'right' ? w / 2 : 0);

/** Nové zarovnání se stejnou polohou tělesa: osa se posune o rozdíl středu průřezu. */
export function realign(m: Model, b: Beam, vAlign: BeamVAlign, hAlign: BeamHAlign): Beam {
  const { width, height } = beamSection(m, b);
  const f = beamFrame(b.start, b.end, b.rotation);
  const d = add3(
    mul3(f.up, hOff(b.vAlign, height) - hOff(vAlign, height)),
    mul3(f.left, lOff(b.hAlign, width) - lOff(hAlign, width)),
  );
  const r = (v: number) => Math.round(v * 10) / 10;
  const move = (p: Beam['start']) => ({ x: r(p.x + d.x), y: r(p.y + d.y), z: r(p.z + d.z) });
  return { ...b, vAlign, hAlign, start: move(b.start), end: move(b.end) };
}
