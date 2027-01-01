// Řezané kusy s čárou vrstvy zvolenou ve skladbě (layered/marks.ts). Skladba bez čáry vrátí tytéž kusy.
import { clipRect, rect } from '../covering/polygon.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import { bandOutward, layerMarks, wallOutward, type LayerMark, type Outward } from '../layered/marks.ts';
import type { Model } from '../model/types.ts';
import type { WallLayer } from '../wall-type/types.ts';
import type { Wall } from '../wall/types.ts';
import type { CutPiece, MarkPart } from './cut.ts';
import { atFrame, type SectionFrame } from './frame.ts';
import { simplePieces } from './pieces.ts';

const marked = (p: CutPiece, mark: LayerMark | undefined): CutPiece => (mark ? { ...p, mark } : p);

/** Deska a střecha: vnější strana je nahoře, kolmo k pásu vrstvy. */
export function markedCut(layers: readonly WallLayer[], pieces: readonly CutPiece[]): readonly CutPiece[] {
  if (!layers.some((l) => l.line)) return pieces;
  return pieces.map((p) =>
    p.layer === undefined ? p : marked(p, layerMarks(layers, bandOutward(p.band.path))?.[p.layer]),
  );
}

const BIG = 1e7;

/** Nejmenší složka kolmice stěny do výkresu: stěna řezaná podél vrstvy v řezu vedle sebe nemá. */
const ALONG = 0.02;

/** Kolmice stěny v řezu: vodorovně vlevo nebo vpravo, oblouk v každém místě podle své půdorysné kolmice. */
function wallInSection(wall: Wall, f: SectionFrame): Outward {
  const plan = wallOutward(wall.path, wall.side);
  return ({ x: u }) => {
    const part = f.parts.find((p) => u >= p.u0 - 1 && u <= p.u1 + 1) ?? f.parts[0];
    const n = plan(atFrame(f, u, part?.d0 ?? 0));
    const du = n ? dot(n, f.right) : 0;
    return Math.abs(du) < ALONG ? null : { x: Math.sign(du), y: 0 };
  };
}

/** Stěna: každý výškový pás má svou skladbu. */
export function markedWallCut(
  m: Model,
  wall: Wall,
  f: SectionFrame,
  pieces: readonly CutPiece[],
): readonly CutPiece[] {
  const bands = m.wallTypes[wall.typeId]?.bands ?? [];
  if (!bands.some((b) => b.layers.some((l) => l.line))) return pieces;
  const outward = wallInSection(wall, f);
  const marks = bands.map((b, i) => layerMarks(b.layers, outward, i));
  const markOf = (band: number, layer: number) => marks[band]?.[layer];
  return pieces.map((p) => {
    if (p.layer === undefined) return p;
    if (!p.merged) return marked(p, markOf(p.bandIndex ?? 0, p.layer));
    // Hranice pásu je spodek vyššího; krajní pásy sahají až na konec vrstvy (šikmý vršek pod střechou).
    const markParts = p.merged.map((b, i, all): MarkPart => {
      const mark = markOf(b.bandIndex, b.layer);
      const [bottom, top] = [i ? b.bottom : -BIG, all[i + 1]?.bottom ?? BIG];
      return { bottom, top, ...(mark ? { mark } : {}) };
    });
    return { ...p, markParts };
  });
}

/** Plochy kusu pro čáry řezu: celé (`whole`), slitá vrstva s čarou jinak po výškách rozdělená. */
export function linePolygons(
  p: CutPiece,
  whole: readonly (readonly Vec2[])[],
): { polygon: readonly Vec2[]; mark?: LayerMark }[] {
  const withMark = (polygon: readonly Vec2[], mark?: LayerMark) => ({ polygon, ...(mark ? { mark } : {}) });
  if (!p.markParts) return whole.map((polygon) => withMark(polygon, p.mark));
  return p.markParts.flatMap(({ bottom, top, mark }) =>
    clipRect([...p.shapes], rect(-BIG, bottom, BIG, top))
      .flatMap(simplePieces)
      .map((polygon) => withMark(polygon, mark)),
  );
}
