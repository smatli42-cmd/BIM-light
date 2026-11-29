// Výměna mezi krokvemi (K3, nová role trimmer, IfcMember): klik na krokev a sousední krokev v půdorysu →
// vodorovný trám kolmo na první krokev v místě kliku, konce zakončené k lícům obou krokví (vztah – posun
// krokve výměnu protáhne). Výška a zarovnání osy jako krokev (výměna leží v rovině krokví). Krokve přerušené
// výměnou zatím ne (STAV-krov, Otevřené).
import { beamAxis } from '../../beam/geometry.ts';
import type { Beam, BeamPoint } from '../../beam/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { newBeam } from './place.ts';
import { beamOf } from './shared.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Bod na ose krokve a nejblíž bodu půdorysu `at` (absolutní z) a jednotková normála k ní v půdorysu. */
function footOn(ax: ReturnType<typeof beamAxis>, at: Vec2) {
  const d = { x: ax.b.x - ax.a.x, y: ax.b.y - ax.a.y };
  const l = Math.hypot(d.x, d.y);
  if (l < 1) fail('invalid', 'První krokev je svislá');
  const t = Math.max(0, Math.min(1, ((at.x - ax.a.x) * d.x + (at.y - ax.a.y) * d.y) / (l * l)));
  const p = { x: ax.a.x + d.x * t, y: ax.a.y + d.y * t, z: ax.a.z + (ax.b.z - ax.a.z) * t };
  return { p, n: { x: -d.y / l, y: d.x / l } };
}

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
    '(vztah). Krokve se zatím nepřerušují.',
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
    if (a.id === b.id) fail('invalid', 'Výměna potřebuje dvě různé krokve');
    const [ax, bx] = [beamAxis(model, a), beamAxis(model, b)];
    const { p: pa, n } = footOn(ax, p.at);
    // Průsečík přímky pa + n·s s osou druhé krokve v půdorysu.
    const db = { x: bx.b.x - bx.a.x, y: bx.b.y - bx.a.y };
    const den = n.x * db.y - n.y * db.x;
    if (Math.abs(den) < 1e-6) fail('invalid', 'Krokve nejsou vedle sebe (výměna by byla rovnoběžná)');
    const w = { x: bx.a.x - pa.x, y: bx.a.y - pa.y };
    const s = (w.x * db.y - w.y * db.x) / den;
    const u = (w.x * n.y - w.y * n.x) / den;
    if (u < -0.05 || u > 1.05 || Math.abs(s) < 50) fail('invalid', 'Druhá krokev v tomto místě není');
    const e = model.storeys[a.storeyId]?.elevation ?? 0;
    const zb = bx.a.z + (bx.b.z - bx.a.z) * u;
    const pt = (x: number, y: number, z: number): BeamPoint => ({ x: r1(x), y: r1(y), z: r1(z - e) });
    const base = {
      storeyId: a.storeyId,
      role: 'trimmer' as const,
      start: pt(pa.x, pa.y, pa.z),
      end: pt(pa.x + n.x * s, pa.y + n.y * s, zb),
      ...(p.typeId && { typeId: p.typeId }),
      ...(p.status && { status: p.status }),
    };
    const trimmer = newBeam(model, ctx, base, {
      vAlign: a.vAlign,
      startCut: { kind: 'element', elementId: a.id },
      endCut: { kind: 'element', elementId: b.id },
    });
    return { model: putElements(model, [trimmer]), created: [trimmer.id] };
  },
});
