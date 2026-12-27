// Co už na rozvinuté desce je: výřezy a kování s čalouněním na téže straně, čárkovaně (menu nábytku, etapa 3).
import {
  boardIn,
  cabinetFrame,
  cutoutPolygon,
  faceFrame,
  fittingItemBoxes,
  fittingSide,
  FITTING_PREFIX,
  graphicsOf,
  toFace,
  toPlan,
  uncutLow,
  type Board,
  type Cabinet,
  type Face,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { graphicRings } from './face-graphics.ts';
import { faceMap } from './face-surface.ts';

type Ring = readonly Vec2[];

/** Obrysy piktogramů, textů a log. */
const drawn = (m: Model, c: Cabinet, b: Board, face: Face, inHand?: string) =>
  graphicsOf(c)
    .filter((x) => x.b.id === b.id && x.f.side === face.side && x.f.id !== inHand)
    .map((x) => ({ x, rings: graphicRings(m, c, x, face) }));

const holes = (b: Board): Ring[] =>
  (b.cutouts ?? []).map((x) => cutoutPolygon(x).map((p) => ({ x: p.x, y: p.y + uncutLow(b) })));

/** Obrys kování a čalounění na ploše: obalový obdélník jeho těles. */
function parts(m: Model, c: Cabinet, b: Board, face: Face): Ring[] {
  const f = faceFrame(m, face.host, face.side);
  if (!f) return [];
  const [fr, moving] = [cabinetFrame(m, c), placeToolOf(c.id)?.job];
  const inHand = moving?.kind === 'fitting' ? moving.moving : undefined;
  return (c.fittings ?? [])
    .filter(
      (x) => x.kind !== 'graphic' && x.host === b.id && x.id !== inHand && fittingSide(c, b, x) === face.side,
    )
    .flatMap((x) => fittingItemBoxes(m, c, x))
    .map((boxes) => {
      const pts = boxes.flatMap((k) =>
        [0, 1].map((i) =>
          toFace(f, face.side, { ...toPlan(fr, k.x + k.dx * i, k.y + k.dy * i), z: fr.z0 + k.z + k.dz * i }),
        ),
      );
      const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];
    });
}

export function FaceMarks(p: { m: Model; face: Face; at: (q: Vec2) => Vec2 }) {
  const { m, face } = p;
  const map = faceMap(m, face);
  const c = 'board' in face.host ? m.cabinets[face.host.board[0]] : undefined;
  const b = c && boardIn(c, face);
  if (!map || !c || !b) return null;
  const job = placeToolOf(c.id)?.job;
  const inHand = job?.kind === 'graphic' ? job.moving : undefined;
  const text = (ring: Ring) =>
    ring
      .map((q) => p.at(map.to(q)))
      .map((q) => `${q.x},${q.y}`)
      .join(' ');
  return (
    <>
      {drawn(m, c, b, face, inHand).map(({ x, rings }) => {
        const on = pickedBoardsOf(c.id).includes(FITTING_PREFIX + x.f.id);
        return rings.map((ring, i) => (
          <polygon
            key={`${x.f.id}/${i}`}
            class={on ? 'd-pick' : 'd-out'}
            fill="none"
            data-testid="face-graphic"
            points={text(ring)}
          />
        ));
      })}
      {[...holes(b), ...parts(m, c, b, face)].map((ring, i) => (
        <polygon key={i} class="d-hid" fill="none" data-testid="face-mark" points={text(ring)} />
      ))}
    </>
  );
}
