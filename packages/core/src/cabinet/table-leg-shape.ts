// Šikmá, kuželová noha a noha z AI u stolu (menu nábytku E7): pata stojí tam, kde noha bez sklonu, vršek se nakloní ke
// středu desky – noha tak nikdy nečouhá ven a zrcadlové nohy zůstanou souměrné i po změně rozměrů.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { profileSize } from '../profile/profile.ts';
import type { ProfileDef } from '../profile/types.ts';
import { fittedPart, fittedProblem, type FittedPart } from './custom-part.ts';
import { legFootprint } from './custom-feet.ts';
import { barSize, legAxes, type BarSize } from './table-bar-place.ts';
import type { ShapedTable, TableBar, TableParams } from './table.ts';

export const MAX_TILT = 30;

/** Typ nohy z AI: vlastní, jinak společný; undefined = noha z profilu. */
export const legTypeOf = (p: Pick<TableParams, 'legTypeId'>, own?: TableBar): Id | undefined =>
  (own?.typeId === undefined ? p.legTypeId : own.typeId) ?? undefined;

/** Tvar nohy z AI ve výšce pod deskou `top`; null = noha z profilu nebo chybějící typ. */
export const aiLeg = (m: Model, p: ShapedTable, own: TableBar | undefined, top: number): FittedPart | null =>
  fittedPart(m, legTypeOf(p, own), 'leg', { height: top });

/** Místo, které noha zabere v půdorysu: průřez profilu, nebo obrys tvaru z AI. */
export function legSize(
  m: Model,
  p: ShapedTable,
  prof: ProfileDef,
  roll: number,
  top: number,
  own?: TableBar,
) {
  const x = aiLeg(m, p, own, top);
  return x ? legFootprint(x.shape.width, x.shape.depth, roll) : barSize(prof, roll);
}

/** Vodorovný posun vršku nohy na 1 mm výšky: směrem ke středu desky, stejně v obou osách. */
export function lean(p: ShapedTable, at: Vec2, top: number, own?: TableBar): Vec2 {
  const tilt = legTypeOf(p, own) ? 0 : (own?.tilt ?? p.legTilt ?? 0);
  if (!tilt || top <= 0) return { x: 0, y: 0 };
  const [dx, dy] = [p.width / 2 - at.x, p.depth / 2 - at.y].map((v) => (Math.abs(v) < 1 ? 0 : v)) as [
    number,
    number,
  ];
  const n = Math.hypot(Math.sign(dx), Math.sign(dy));
  if (!n) return { x: 0, y: 0 };
  const step = Math.tan((tilt * Math.PI) / 180) / n;
  const one = (d: number) => Math.sign(d) * Math.min(step, Math.abs(d) / top);
  return { x: one(dx), y: one(dy) };
}

/** Měřítko průřezu u podlahy; undefined = noha se nezužuje. */
export function taperOf(p: ShapedTable, prof: ProfileDef, own?: TableBar): number | undefined {
  const tip = legTypeOf(p, own) ? undefined : (own?.tip ?? p.legTip);
  const z = profileSize(prof);
  const k = !tip ? 1 : Math.round((tip / Math.max(z.width, z.height)) * 10000) / 10000;
  return Math.abs(k - 1) < 1e-4 ? undefined : k;
}

/** Proč noha z AI pod desku nejde; null = v pořádku. */
export function aiLegProblem(
  m: Model,
  p: ShapedTable,
  own: TableBar | undefined,
  top: number,
): string | null {
  const typeId = legTypeOf(p, own);
  if (!typeId) return null;
  const x = aiLeg(m, p, own, top);
  if (!x) return 'Noha z AI potřebuje typ ze šablony s uložením leg (noha nábytku)';
  const h = Math.round(x.shape.height * 10) / 10;
  return (
    fittedProblem(x) ??
    (Math.abs(h - top) > 0.5
      ? `Noha ${x.type.name} je vysoká ${h} mm a pod desku patří ${top} mm – změň výšku stolu nebo míru výšky v šabloně`
      : null)
  );
}

/** Osy rohových nohou pod deskou: u šikmých nohou posunuté ke středu. */
export function headAxes(p: ShapedTable, size: BarSize, top: number) {
  const { xs, ys } = legAxes(p, size);
  const l = lean(p, { x: xs[0], y: ys[0] }, top);
  const [dx, dy] = [l.x * top, l.y * top];
  return { xs: [xs[0] + dx, xs[1] - dx] as const, ys: [ys[0] + dy, ys[1] - dy] as const };
}

/** Vejdou se rohové nohy vedle sebe u podlahy i pod deskou? */
export function legsFit(m: Model, prof: ProfileDef, p: ShapedTable, top: number): boolean {
  const z = legSize(m, p, prof, p.legRoll ?? 0, top);
  const { xs, ys } = headAxes(p, z, top);
  return xs[1] - xs[0] >= z.w + 20 && ys[1] - ys[0] >= z.h + 20;
}

export interface LegShape {
  /** Sklon (°) a šířka u podlahy (mm); nezúžená noha má šířku profilu `width`. */
  readonly tilt: number;
  readonly tip: number;
  readonly width: number;
  /** Tvar z AI; sklon a zúžení pak má ve své šabloně. */
  readonly typeId?: Id;
}

/** Dnešní tvar nohy `key` stolu pro pole v panelu. */
export function legShapeOf(m: Model, p: TableParams, key: string, profileId: Id | undefined): LegShape {
  const own = p.bars?.find((b) => b.key === key);
  const prof = profileId && m.profiles[profileId];
  const z = prof ? profileSize(prof) : { width: 0, height: 0 };
  const width = Math.round(Math.max(z.width, z.height));
  const typeId = legTypeOf(p, own);
  return {
    ...{ tilt: own?.tilt ?? p.legTilt ?? 0, tip: (own?.tip ?? p.legTip) || width, width },
    ...(typeId && { typeId }),
  };
}
