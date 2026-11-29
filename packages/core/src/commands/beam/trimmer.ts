// Výměna mezi krokvemi (K3, nová role trimmer, IfcMember): klik na krokev a sousední krokev v půdorysu →
// vodorovný trám kolmo na první krokev v místě kliku, konce zakončené k lícům obou krokví (vztah – posun
// krokve výměnu protáhne). Výška a zarovnání osy jako krokev (výměna leží v rovině krokví). Krokve přerušené
// výměnou zatím ne (STAV-krov, Otevřené).
import { trimmerAxis } from '../../beam/members.ts';
import type { Beam } from '../../beam/types.ts';
import type { Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand } from '../types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { axisOrFail } from './members.ts';
import { newBeam } from './place.ts';
import { beamOf } from './shared.ts';

export const beamTrimmer = defineCommand<{
  rafterIds: string[];
  at: Vec2;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.trimmer',
  label: 'Výměna mezi krokvemi',
  description:
    'Výměna (role trimmer) mezi dvěma sousedními krokvemi rafterIds: kolmo na první krokev v místě at (bod ' +
    'půdorysu, promítne se na osu první krokve), ve výšce a zarovnání krokve; konce zakončené k lícům krokví ' +
    '(vztah); umístění se uloží – posun krokví výměnu přepočítá. Krokve se zatím nepřerušují.',
  group: 'Krov',
  params: S.object(
    {
      rafterIds: { type: 'array', items: S.id, minItems: 2, maxItems: 2 },
      at: S.point,
      typeId: S.id,
      status: S.enumOf(STATUSES, 'stav'),
    },
    ['rafterIds', 'at'],
  ),
  run(model, p, ctx) {
    const [a, b] = p.rafterIds.map((id) => beamOf(model, id)) as [Beam, Beam];
    const ax = axisOrFail(trimmerAxis(model, a, b, p.at));
    const base = {
      storeyId: a.storeyId,
      role: 'trimmer' as const,
      ...ax,
      ...(p.typeId && { typeId: p.typeId }),
      ...(p.status && { status: p.status }),
    };
    const at = { x: p.at.x, y: p.at.y };
    const trimmer = newBeam(model, ctx, base, {
      vAlign: a.vAlign,
      startCut: { kind: 'element', elementId: a.id },
      endCut: { kind: 'element', elementId: b.id },
      place: { kind: 'trimmer', rafterIds: [a.id, b.id], at },
    });
    return { model: putElements(model, [trimmer]), created: [trimmer.id] };
  },
});
