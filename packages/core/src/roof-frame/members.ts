// Všechny trámy generátoru krovu z rovin střechy (S4b): pozednice po referenční čáře okapových hran
// (horní líc = ref. čára, vnější líc na ref. čáře nebo odsazený dovnitř; u pultu i na vyšší zdi),
// vrcholová vaznice pod každým hřebenem (horní líc = ref. rovina na hřebeni, krokve se osedlají),
// nárožní a úžlabní krokve po čarách střechy (spodní líc na ref. rovině, svislé řezy – „podle střechy“ by
// u nároží našlo rovinu jiného nároží), krokve a námětky
// (rafters.ts), kleštiny / vazné trámy (collars.ts), plné vazby se 2 vaznicemi (trusses.ts). Výměny čekají
// na otvory ve střeše.
import { dot } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry, planeZ } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { collarMembers } from './collars.ts';
import { fixedTypes, knownSettings } from './fixed-types.ts';
import { rafterMembers } from './rafters.ts';
import { trussMembers } from './trusses.ts';
import { plateEnd } from '../wall-roof/plate-ends.ts';
import { roofHoles } from '../roof/holes.ts';
import { splitByHoles } from './trimmers.ts';
import { lineKey, section, VERTICAL, type FrameCtx, type MemberSpec, type P3 } from './spec.ts';
import type { RoofFrameSettings } from './types.ts';

function wallplates(ctx: FrameCtx): MemberSpec[] {
  const { g, s } = ctx;
  if (!s.wallplates) return [];
  const out: MemberSpec[] = [];
  g.edges.forEach((e, i) => {
    const shift = (p: { x: number; y: number }, z: number): P3 => ({
      x: p.x + e.n.x * s.wallplateInset,
      y: p.y + e.n.y * s.wallplateInset,
      z,
    });
    // Vyšší zeď pultu: štítová hrana rovnoběžná s okapem protější roviny.
    const high =
      e.gable && !e.halfhip ? g.planes.find((p) => dot(g.edges[p.edge]?.n ?? e.n, e.n) < -0.999) : null;
    if (e.gable && !high) return;
    const z = (p: { x: number; y: number }) => (high ? planeZ(g, high.edge, p) : g.refZ);
    // Konec o vnitřní líc štítu (vyšší navazující zdi), ne do rohu (plate-ends.ts); spodní líc = vršek − výška.
    const [a, b] = [shift(e.a, z(e.a)), shift(e.b, z(e.b))];
    const bottom = Math.min(a.z, b.z) - section(ctx, s.wallplateTypeId).height;
    const over = s.wallplateOverhang ?? 0;
    // Zdi pod střechou mohou patřit jinému podlaží než střecha (podkroví) – rozhoduje výška (plate-ends).
    const sid = null;
    const pa = plateEnd(ctx.model, sid, b, a, bottom, over).point;
    const pb = plateEnd(ctx.model, sid, a, b, bottom, over).point;
    out.push({
      key: `w${i}`,
      role: 'wallplate',
      typeId: s.wallplateTypeId,
      start: { ...pa, z: high ? z(pa) : a.z },
      end: { ...pb, z: high ? z(pb) : b.z },
      vAlign: 'top',
      hAlign: 'right',
    });
  });
  return out;
}

function lineMembers(ctx: FrameCtx): MemberSpec[] {
  const { g, s } = ctx;
  const out: MemberSpec[] = [];
  for (const l of g.lines) {
    const [lo, hi] = l.a.z <= l.b.z ? [l.a, l.b] : [l.b, l.a];
    if (l.kind === 'ridge' && s.ridgePurlin)
      out.push({
        key: lineKey('p', l),
        role: 'purlin',
        typeId: s.purlinTypeId,
        start: l.a,
        end: l.b,
        vAlign: 'top',
        hAlign: 'center',
      });
    if ((l.kind === 'hip' || l.kind === 'valley') && !l.overlap && s.hips)
      out.push({
        key: lineKey(l.kind === 'hip' ? 'h' : 'v', l),
        role: l.kind,
        typeId: s.hipTypeId,
        start: lo,
        end: hi,
        vAlign: 'bottom',
        hAlign: 'center',
        startCut: VERTICAL,
        endCut: VERTICAL,
      });
  }
  return out;
}

/** Trámy, které by generátor se zadaným nastavením vytvořil (bez zápisu do modelu). */
export function frameMembers(model: Model, roof: Roof, settings: RoofFrameSettings): MemberSpec[] {
  const s = knownSettings(model, settings);
  const ctx: FrameCtx = { model, roof, g: roofGeometry(model, roof), s, fixed: fixedTypes(model, roof.id) };
  const r = rafterMembers(ctx);
  const rafters = s.rafters ? r.members : [];
  const out = [
    ...splitByHoles(ctx, wallplates(ctx), roofHoles(model, roof.id)),
    ...lineMembers(ctx),
    ...rafters,
    ...collarMembers(ctx, r.common),
    ...trussMembers(ctx),
  ];
  // Stejný klíč dvakrát (např. dva úseky téhož hřebene) – další dostanou pořadí.
  const used = new Map<string, number>();
  return out.map((m) => {
    const n = used.get(m.key) ?? 0;
    used.set(m.key, n + 1);
    return n ? { ...m, key: `${m.key}#${n}` } : m;
  });
}
