// Řezané kusy s čárou vrstvy zvolenou ve skladbě (layered/marks.ts). Skladba bez čáry vrátí tytéž kusy.
import { dot } from '../geometry/index.ts';
import { bandOutward, layerMarks, wallOutward, type LayerMark, type Outward } from '../layered/marks.ts';
import type { Model } from '../model/types.ts';
import type { WallLayer } from '../wall-type/types.ts';
import type { Wall } from '../wall/types.ts';
import type { CutPiece } from './cut.ts';
import { atFrame, type SectionFrame } from './frame.ts';

const marked = (p: CutPiece, mark: LayerMark | undefined): CutPiece => (mark ? { ...p, mark } : p);

/** Deska a střecha: vnější strana je nahoře, kolmo k pásu vrstvy. */
export function markedCut(layers: readonly WallLayer[], pieces: readonly CutPiece[]): readonly CutPiece[] {
  if (!layers.some((l) => l.line)) return pieces;
  return pieces.map((p) =>
    p.layer === undefined ? p : marked(p, layerMarks(layers, bandOutward(p.band.path))?.[p.layer]),
  );
}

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
  return pieces.map((p) => (p.layer === undefined ? p : marked(p, marks[p.bandIndex ?? 0]?.[p.layer])));
}
