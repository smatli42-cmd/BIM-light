// Stínění ve 3D (návrh venkovních žaluzií, dávka 2): desky kastlíku, žaluzie podle stažení a vodicí lišty jako tělesa
// ve stejných mírách jako řez a pohled (parts.ts, elevation.ts). Souřadnice modelu v mm, nic se neukládá.
import type { Model } from '../../model/types.ts';
import type { Opening } from '../../opening/types.ts';
import { openingReveal } from '../../reveal/build.ts';
import { getWall } from '../../wall/queries.ts';
import { worldPoint, type FillPlace } from '../place.ts';
import { prism, type SolidGeom } from '../solid-geom.ts';
import type { FillPart } from '../solids.ts';
import type { ShadingBox } from './box.ts';
import { railSpans, slatSpan } from './elevation.ts';
import { BOARD_COLOR, RAIL_CASE } from './library.ts';
import { blindParts, boxBoards, railDepth, type PartRect } from './parts.ts';
import { shadingSetting } from './setting.ts';

type Span = readonly [number, number];
/** Průřez v hloubce a výšce (v, z). */
type Profile2 = readonly { readonly x: number; readonly y: number }[];

/** Tloušťka plechu lamely a krytu přiznaného kastlíku ve 3D (mm). */
const SHEET = 2;

const rect = (r: PartRect): Profile2 => [
  { x: r.v0, y: r.z0 },
  { x: r.v1, y: r.z0 },
  { x: r.v1, y: r.z1 },
  { x: r.v0, y: r.z1 },
];

/** Průřez vytažený po šířce okna od x0 do x1. */
const along = (p: FillPlace, ring: Profile2, [x0, x1]: Span): SolidGeom =>
  prism((v, x, z) => worldPoint(p, x, v, z), ring, x0, x1);

/** Kastlík: horní, čelní a boční desky, u přiznaného krycí plech ze všech stran kromě spodku. */
function boxSolids(p: FillPlace, b: ShadingBox): SolidGeom[] {
  const [v0, v1] = b.depth;
  const [x0, x1] = b.length;
  const exposed = b.mount === 'exposed';
  const t = exposed ? SHEET : b.board;
  const whole: PartRect = { v0, v1, z0: b.bottom, z1: b.top };
  const sheets: PartRect[] = [
    { ...whole, z0: b.top - SHEET },
    { ...whole, v1: v0 + SHEET, z1: b.top - SHEET },
  ];
  const across = exposed ? sheets : boxBoards(b);
  if (t <= 0) return across.map((r) => along(p, rect(r), [x0, x1]));
  // Boční desky mezi čelní a horní, aby se tělesa nepřekrývala.
  const front = exposed ? SHEET : b.front;
  const side = rect({ v0: v0 + front, v1, z0: b.bottom, z1: b.top - t });
  return [
    ...across.map((r) => along(p, rect(r), [x0, x1])),
    along(p, side, [x0, x0 + t]),
    along(p, side, [x1 - t, x1]),
  ];
}

/** Nakloněná lamela jako tenký plech; vnější hrana níž. */
function slat(axis: number, z: number, width: number, tilt: number): Profile2 {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const at = (along2: number, up: number) => ({ x: axis + along2 * c - up * s, y: z + along2 * s + up * c });
  const [h, t] = [width / 2, SHEET / 2];
  return [at(-h, -t), at(h, -t), at(h, t), at(-h, t)];
}

function blindSolids(p: FillPlace, b: ShadingBox): SolidGeom[] {
  const d = blindParts(b);
  const span = slatSpan(b);
  const blocks = [d.head, d.bundle, d.bar, ...(d.curtain ? [d.curtain] : [])].filter(
    (r) => r.z1 - r.z0 > 0.5,
  );
  return [
    ...blocks.map((r) => along(p, rect(r), span)),
    ...d.slats.map((z) => along(p, slat(b.axis, z, d.slat, d.tilt), span)),
  ];
}

function railSolids(p: FillPlace, b: ShadingBox): SolidGeom[] {
  const half = RAIL_CASE[1] / 2;
  const recessed = b.values.rails === 'recessed';
  const [v0, v1] = recessed ? [b.axis - half, b.axis + half] : railDepth(b);
  // Pouzdro zapuštěné lišty leží v ostění; o milimetr vyčnívá, aby bylo jeho čelo vidět.
  const [left, right] = railSpans(b);
  const spans: Span[] =
    recessed && left && right
      ? [[left[0], left[1] + 1] as const, [right[0] - 1, right[1]] as const]
      : [...railSpans(b)];
  return b.bottom > 0.5 ? spans.map((s) => along(p, rect({ v0, v1, z0: 0, z1: b.bottom }), s)) : [];
}

/** Výřez kastlíku ve stěně jako jedno těleso (IFC: IfcOpeningElement); přiznaný kastlík stěnu neřeže. */
export function shadingVoid(model: Model, o: Opening): readonly number[] | null {
  if (!shadingSetting(model, o)) return null;
  const r = openingReveal(model, o, getWall(model, o.hostId));
  const b = r?.shading;
  if (!r || !b?.cuts) return null;
  const [v0, v1] = b.depth;
  return along(r.place, rect({ v0, v1, z0: b.bottom, z1: b.top }), b.length).mesh;
}

export type ShadingPartRole = 'box' | 'blind' | 'rail';

/** Tělesa stínění podle dílů; kastlík, který se nevejde, se nekreslí. */
export function shadingSolids(model: Model, o: Opening): { role: ShadingPartRole; part: FillPart }[] {
  if (!shadingSetting(model, o)) return [];
  const r = openingReveal(model, o, getWall(model, o.hostId));
  const b = r?.shading;
  if (!b || !(b.cuts || b.mount === 'exposed')) return [];
  const { color } = b.values;
  const as = (role: ShadingPartRole, list: SolidGeom[], paint: string) =>
    list.map((g) => ({ role, part: { role: 'shading' as const, color: paint, opacity: 1, ...g } }));
  return [
    ...as('box', boxSolids(r.place, b), b.mount === 'exposed' ? color : BOARD_COLOR),
    ...as('blind', blindSolids(r.place, b), color),
    ...as('rail', railSolids(r.place, b), color),
  ];
}
