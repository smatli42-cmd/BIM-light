// Automatické kóty skříně v pohledu a řezu (návrh nábytku N2, vzor kap. 3a; pokyn koordinátora E3): řetěz po
// dílcích (tloušťky a světlosti), řetěz čel se spárami, celkové rozměry a poloha úchytek od hrany čela;
// stejná čela vedle sebe mají místo čísla „1/2“ („1/3“ …). Položka kresby „Kóty skříně“ (cabinet.viewDims),
// generované, neukládají se (základ 4); kresba kóty = délková kóta v řezu (section-dim/draw.ts).
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { drawSectionDim } from '../section-dim/draw.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { viewDimensionSettings, type DimensionSettings } from '../style/dimension-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import { isFront } from './roles.ts';
import { at, onSheet, sectionCabinets } from './section.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

/** Odstup řad kót od skříně (mm na papíře): 1 dílce, 2 čela, 3 celkové. */
export const CABINET_DIM_ROW_MM = 9;
/** Dílec je „tenký“ ve směru kóty, když je jeho průmět nejvýš tak široký (tloušťka desky). */
const THIN = 40;

type Sheet = ReturnType<typeof onSheet>;
interface Ctx {
  readonly id: string;
  readonly set: DimensionSettings;
  readonly scale: number;
  readonly g: ResolvedEffect;
}

/** Seřazené různé hodnoty v mezích (krajní vždy, bližší než 0,5 mm splynou). */
function stops(a: number, b: number, inner: readonly number[]): number[] {
  const all = [a, ...inner.filter((x) => x > a + 0.5 && x < b - 0.5), b].sort((x, y) => x - y);
  return all.filter((x, i) => i === 0 || x - (all[i - 1] as number) > 0.5);
}

/** Řetěz kót: úseky mezi hodnotami (svisle v ose x = at, vodorovně v y = at); texty místo čísel podle úseku. */
function chain(
  c: Ctx,
  key: string,
  vertical: boolean,
  at: number,
  vs: number[],
  texts: (string | null)[] = [],
) {
  return vs.slice(1).flatMap((b, i) => {
    const a = vs[i] as number;
    const pts: [Vec2, Vec2] = vertical
      ? [
          { x: at, y: a },
          { x: at, y: b },
        ]
      : [
          { x: a, y: at },
          { x: b, y: at },
        ];
    const d = {
      id: `cabinet:${c.id}/${key}/${i}`,
      orientation: vertical ? 'vertical' : 'horizontal',
    } as const;
    const out = drawSectionDim(d, pts, c.set, c.scale, c.g);
    const t = texts[i];
    return t
      ? out.map((p) => (p.kind === 'text' && p.source.role === 'číslo kóty' ? { ...p, text: t } : p))
      : out;
  });
}

/** „1/n“ u úseků stejně širokých čel vedle sebe (spáry mezi nimi jsou úseky navíc). */
function fractions(vs: number[], fronts: readonly [number, number][]): (string | null)[] {
  const seg = vs.slice(1).map((b, i) => [vs[i] as number, b] as const);
  const isFrontSeg = seg.map(([a, b]) =>
    fronts.some(([f0, f1]) => Math.abs(f0 - a) < 1 && Math.abs(f1 - b) < 1),
  );
  const out: (string | null)[] = seg.map(() => null);
  let i = 0;
  while (i < seg.length) {
    if (!isFrontSeg[i]) {
      i++;
      continue;
    }
    const [a0, b0] = seg[i] as readonly [number, number];
    const w = b0 - a0;
    const run = [i];
    let j = i + 1;
    while (j + 1 < seg.length && !isFrontSeg[j] && isFrontSeg[j + 1]) {
      const [a, b] = seg[j + 1] as readonly [number, number];
      if (Math.abs(b - a - w) > 1) break;
      run.push(j + 1);
      j += 2;
    }
    if (run.length > 1) for (const k of run) out[k] = `1/${run.length}`;
    i = (run[run.length - 1] as number) + 1;
  }
  return out;
}

/** Kóty jedné skříně v řezu / pohledu (souřadnice výkresu u, z). */
function cabinetDims(model: Model, c: Cabinet, f: SectionFrame, ctx: Ctx): Primitive[] {
  // Jen skříň rovnoběžná nebo kolmá k rovině (šikmo natočená by měla kóty z obálek dílců – Rozhodl Code).
  const cf = cabinetFrame(model, c);
  const du = Math.abs(at(f, toPlan(cf, 1000, 0)).u - at(f, toPlan(cf, 0, 0)).u);
  if (du > 1 && Math.abs(du - 1000) > 1) return [];
  const all = cabinetSolids(model, c).map((x) => ({ id: x.boardId, r: onSheet(f, x) }));
  const seen = all.filter(({ r }) => r.far >= -0.5 && r.near <= f.depth);
  // Kování a zaklopení nejsou dílce; korpusy zásuvek kótuje čelo (zvyklost výkresů, Rozhodl Code).
  const role = (id: string) => c.boards.find((b) => b.id === id)?.role;
  const boards = seen.filter((x) => !x.id.includes(':') && x.id !== 'cover' && role(x.id) !== 'drawerBox');
  if (!boards.length) return [];
  const rs = boards.map((x) => x.r);
  const [u0, u1] = [Math.min(...rs.map((r) => r.u0)), Math.max(...rs.map((r) => r.u1))];
  const [z0, z1] = [Math.min(...rs.map((r) => r.z0)), Math.max(...rs.map((r) => r.z1))];
  const row = (n: number) => n * CABINET_DIM_ROW_MM * ctx.scale;
  const thinU = rs.filter((r) => r.u1 - r.u0 <= THIN).flatMap((r) => [r.u0, r.u1]);
  const thinZ = rs.filter((r) => r.z1 - r.z0 <= THIN).flatMap((r) => [r.z0, r.z1]);
  const out = [
    ...chain(ctx, 'dílce-š', false, z0 - row(1), stops(u0, u1, thinU)),
    ...chain(ctx, 'dílce-v', true, u0 - row(1), stops(z0, z1, thinZ)),
    ...chain(ctx, 'celková-š', false, z0 - row(3), [u0, u1]),
    ...chain(ctx, 'celková-v', true, u0 - row(3), [z0, z1]),
  ];
  // Čela k pozorovateli (široká v pohledu): řetěz se spárami a poloha úchytek.
  const fronts = boards.filter((x) => {
    const b = c.boards.find((y) => y.id === x.id);
    return !!b && isFront(b) && x.r.u1 - x.r.u0 > THIN && x.r.z1 - x.r.z0 > THIN;
  });
  if (!fronts.length) return out;
  const fu = fronts.map((x) => [x.r.u0, x.r.u1] as [number, number]);
  const fz = fronts.map((x) => [x.r.z0, x.r.z1] as [number, number]);
  const su = stops(u0, u1, fu.flat());
  const sz = stops(z0, z1, fz.flat());
  out.push(...chain(ctx, 'čela-š', false, z0 - row(2), su, fractions(su, fu)));
  out.push(...chain(ctx, 'čela-v', true, u0 - row(2), sz, fractions(sz, fz)));
  out.push(...handleDims(seen, fronts, ctx));
  return out;
}

/** Úchytka: svislá kóta od bližší vodorovné hrany čela ke středu úchytky, vedle úchytky. */
function handleDims(
  seen: readonly { id: string; r: Sheet }[],
  fronts: readonly { id: string; r: Sheet }[],
  ctx: Ctx,
) {
  return seen.flatMap(({ id, r }, n) => {
    if (!id.startsWith('handle:')) return [];
    const fr = fronts.find((x) => x.id === id.slice(7))?.r;
    if (!fr) return [];
    const zc = (r.z0 + r.z1) / 2;
    const edge = fr.z1 - zc <= zc - fr.z0 ? fr.z1 : fr.z0;
    if (Math.abs(edge - zc) < 1) return [];
    const x = r.u1 + 3 * ctx.scale;
    return chain(ctx, `úchytka-${id}-${n}`, true, x, [Math.min(edge, zc), Math.max(edge, zc)]);
  });
}

/** Automatické kóty skříní v řezu a pohledu (položka kresby cabinet.viewDims). */
export function drawCabinetSectionDims(model: Model, s: Section, f: SectionFrame): Primitive[] {
  const set = viewDimensionSettings(model.display, s);
  return sectionCabinets(model, s).flatMap(({ c, g }) => {
    const st = g.item('cabinet.viewDims')?.stroke;
    if (!st) return [];
    const eff: ResolvedEffect = { ...g.effect, projectionPen: st.pen, lineColor: st.color };
    return cabinetDims(model, c, f, { id: c.id, set, scale: s.scale, g: eff });
  });
}
