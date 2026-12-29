// Kontroly vřetenového schodiště a ramene po oblouku přes víc než otáčku (etapa K4b; navrh-schodiste-ai-2
// 2.7 – vřetenové = vřeteno ve středu + klínové stupně; E14 – podchodná výška nad sebou samým):
// vřeteno nesmí zasahovat do stupňů (vnitřní poloměr ≥ poloměr vřetena, oprava setFootprint › inner) a nad
// stupněm, nad kterým leží vyšší stupeň téhož schodiště, se měří podchodná výška k jeho spodnímu líci.
import { add, mul, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { StairCheck } from './checks-steps.ts';
import type { StairGeometry } from './geometry.ts';
import { flightBody, partsOfKind, type StairMemberPart } from './parts/types.ts';
import type { Stair, StairType } from './types.ts';

/** Vřeteno ve skladbě typu (díl `member` ve středu oblouku), nebo null. */
export const spindleOf = (t: Pick<StairType, 'assembly'>): StairMemberPart | null =>
  partsOfKind(t.assembly?.parts ?? [], 'member').find((p) => p.at === 'center') ?? null;

/** Hloubka konstrukce pod stupnicí (stupnice + těleso / deska), pro podchodnou výšku nad sebou. */
export function treadDepth(t: StairType): number {
  if (t.assembly) {
    const parts = t.assembly.parts;
    const tread = partsOfKind(parts, 'tread')[0]?.thickness ?? 0;
    const body = flightBody(parts)?.thickness ?? 0;
    return tread + body;
  }
  return t.structure === 'slab' ? t.slabThickness : t.treads.thickness;
}

/** Body u přední hrany nášlapu (oba kraje a střed, 2 % dovnitř). */
function frontPoints(outline: readonly Vec2[]): Vec2[] {
  const a = outline[0] as Vec2;
  const d = outline[outline.length - 1] as Vec2;
  const c = mul(
    outline.reduce((s, p) => add(s, p), { x: 0, y: 0 }),
    1 / outline.length,
  );
  const inward = (p: Vec2) => add(p, mul(add(c, mul(p, -1)), 0.02));
  return [inward(a), inward(mul(add(a, d), 0.5)), inward(d)];
}

/** Nejmenší podchodná výška pod vyššími stupni téhož schodiště (mm), nebo null, když nic nad sebou neleží. */
export function selfHeadroom(g: StairGeometry): { min: number; at: number } | null {
  const depth = treadDepth(g.type);
  const treads = g.layout.treads;
  // Obálky obrysů: bod mimo obálku se neporovnává s obrysem (běží u každého schodiště při každé kontrole).
  const boxes = treads.map((t) => {
    const xs = t.outline.map((p) => p.x);
    const ys = t.outline.map((p) => p.y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  });
  const inBox = (p: Vec2, b: readonly [number, number, number, number]) =>
    p.x >= b[0] && p.x <= b[2] && p.y >= b[1] && p.y <= b[3];
  let best: { min: number; at: number } | null = null;
  for (const t of treads)
    for (const p of frontPoints(t.outline))
      for (const [k, u] of treads.entries()) {
        const b = boxes[k];
        // Na další stupeň se z tohoto vystupuje – hlavu neohrožuje, i když ho přesahem nebo tvarem překrývá.
        if (u.number === t.number + 1) continue;
        if (u.z <= t.z + 1 || !b || !inBox(p, b) || !pointInPolygon(p, u.outline)) continue;
        const h = u.z - depth - t.z;
        if (!best || h < best.min) best = { min: h, at: t.number };
      }
  return best;
}

/** Vřeteno zasahuje do stupňů: vnitřní poloměr ramene po oblouku menší než poloměr vřetena. */
export function spindleChecks(g: StairGeometry, s: Stair): StairCheck[] {
  const sp = spindleOf(g.type);
  if (!sp) return [];
  const out: StairCheck[] = [];
  for (const f of g.skeleton.flights) {
    if (!f.arc) continue;
    const need = Math.ceil(sp.diameter / 2);
    const ok = f.arc.inner >= need - 0.5;
    out.push({
      key: 'spindle',
      ok,
      text: ok
        ? `vřeteno Ø ${sp.diameter} mm, vnitřní poloměr ramene ${Math.round(f.arc.inner)} mm`
        : `vřeteno Ø ${sp.diameter} mm zasahuje do stupňů (vnitřní poloměr ${Math.round(f.arc.inner)} mm)`,
      source: 'BIM-light – vřetenové schodiště',
      ...(ok
        ? {}
        : {
            fixes: [
              {
                command: 'stair.setFootprint',
                args: { stairId: s.id, zone: f.zone + 1, inner: need },
                effect: `rameno ${f.index + 1}: vnitřní poloměr ${need} mm (na líc vřetena)`,
              },
            ],
          }),
    });
  }
  return out;
}
