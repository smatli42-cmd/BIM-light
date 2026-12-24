// Terén v půdorysu (navrh-teren T1b): vrstevnice kolem domu, každá pátá silná s výškou v přerušení čáry, a hranice
// řešeného pozemku. Leží pod vším ostatním; vrstevnice počítá contours.ts, stejně jako pro situaci.
import type { Primitive } from '../../drawing/primitives.ts';
import { readableAngle } from '../../dimension/layout-text.ts';
import { textWidth } from '../../drawing/text-width.ts';
import { sub, type Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import type { OptionValue } from '../../style/items/types.ts';
import type { View } from '../../view/types.ts';
import { terrainContours } from '../contours.ts';
import { houseShape } from '../house-place.ts';
import { toLocal } from '../place.ts';
import { boxPlanes, type HalfPlane } from '../region.ts';
import { clipPolyline, lineLength, subLine } from './clip-line.ts';
import { groundStorey, storeyFootprint } from './ground-storey.ts';
import { TERRAIN_ROLE, terrainLine, terrainLook, type TerrainLook } from './look.ts';

/** Vzdálenost popisů téže vrstevnice a nejkratší čára kolem popisu (mm na papíře). */
const LABEL_EVERY = 120;
const LABEL_ROOM = 12;
/** Mezera mezi popisem a čárou vrstevnice (násobek výšky písma). */
const LABEL_GAP = 0.35;

type Options = Readonly<Record<string, OptionValue>>;

/** Rozteč vrstevnic půdorysu (m): podle stylu, „auto“ podle měřítka (navrh-teren 3.4). */
export function planContourStep(options: Options, scale: number): number {
  const v = options.step ?? 'auto';
  return v === 'auto' ? (scale <= 200 ? 0.5 : 1) : Number(v);
}

/** „250,0“; u rozteče po čtvrt metru na dvě místa. */
export const contourLabel = (z: number, step: number): string =>
  z.toFixed(Number.isInteger(step * 2) ? 1 : 2).replace('.', ',');

/** Okolí domu, ve kterém se terén kreslí; bez domu nebo s okolím 0 celý. */
function region(m: Model, around: number): HalfPlane[] {
  const { box } = houseShape(m);
  if (!box || !(around > 0)) return [];
  const d = around * 1000;
  return boxPlanes({ x0: box.x0 - d, y0: box.y0 - d, x1: box.x1 + d, y1: box.y1 + d });
}

interface Label {
  readonly text: string;
  /** Výška písma na papíře (mm). */
  readonly h: number;
  readonly color: string;
}

/** Čára s popisy v přerušení: text leží na čáře a čte se zdola nebo zprava. */
function labelled(l: readonly Vec2[], k: number, label: Label, id: string, draw: (p: readonly Vec2[]) => Primitive) {
  const w = textWidth(label.text, label.h);
  const [length, gap] = [lineLength(l), (w + 2 * LABEL_GAP * label.h) * k];
  if (length < (w + LABEL_ROOM) * k) return [draw(l)];
  const n = Math.max(1, Math.round(length / (LABEL_EVERY * k)));
  const out: Primitive[] = [];
  let from = 0;
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) * length) / n;
    const chord = subLine(l, s - gap / 2, s + gap / 2);
    const [a, b] = [chord[0], chord.at(-1)] as [Vec2, Vec2];
    out.push(draw(subLine(l, from, s - gap / 2)), {
      kind: 'text',
      at: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      text: label.text,
      heightMm: label.h,
      angle: readableAngle(sub(b, a)),
      color: label.color,
      source: { elementId: id, role: TERRAIN_ROLE.contourText },
    });
    from = s + gap / 2;
  }
  return [...out, draw(subLine(l, from, length))];
} // prettier-ignore

/** Kreslí se terén v tomto půdorysu? */
const belongs = (m: Model, view: View, options: Options) =>
  !view.kind && (options.storeys === 'all' || view.storeyId === groundStorey(m));

export function drawPlanTerrain(m: Model, view: View): Primitive[] {
  const look = m.site?.terrain && terrainLook(m, view);
  if (!look) return [];
  const { t, gx } = look;
  // Rozteč, rozsah a podlaží platí i při vypnutých tenkých vrstevnicích, proto se berou ze stavu položky.
  const options = gx.itemState('terrain.contour').options;
  if (!belongs(m, view, options)) return [];
  const planes = region(m, Number(options.around ?? 0));
  const georef = m.project.georef;
  const plot = gx.item('terrain.plot');
  const edges = plot
    ? (m.site?.parcels ?? [])
        .filter((p) => p.role === 'subject')
        .flatMap((p) => p.rings)
        .flatMap((r) =>
          clipPolyline(
            [...r, ...r.slice(0, 1)].map((q) => toLocal(georef, q)),
            planes,
            [],
          ),
        )
        .map((l) => terrainLine(t.id, l, plot.stroke, TERRAIN_ROLE.plot))
    : [];
  return [...contourLines(m, view, planes, look), ...edges];
}

function contourLines(
  m: Model,
  view: View,
  planes: readonly HalfPlane[],
  { t, gx }: TerrainLook,
): Primitive[] {
  const [thin, thick] = [gx.item('terrain.contour'), gx.item('terrain.contourMajor')];
  if (!thin && !thick) return [];
  const step = planContourStep(gx.itemState('terrain.contour').options, view.scale);
  const every = Number(thick?.options.every ?? 5);
  const holes = storeyFootprint(m, view.storeyId);
  const georef = m.project.georef;
  return terrainContours(t, step).flatMap(({ z, line }) => {
    const major = !!thick && every > 0 && Math.round(z / step) % every === 0;
    const item = major ? thick : thin;
    if (!item) return [];
    const role = major ? TERRAIN_ROLE.contourMajor : TERRAIN_ROLE.contour;
    const draw = (p: readonly Vec2[]) => terrainLine(t.id, p, item.stroke, role);
    return clipPolyline(line.map((q) => toLocal(georef, q)), planes, holes).flatMap((part) =>
      major && item.options.labels !== false
        ? labelled(part, view.scale, { text: contourLabel(z, step), h: Number(item.options.size ?? 1.8), color: item.stroke.color }, t.id, draw)
        : [draw(part)],
    ); // prettier-ignore
  });
}
