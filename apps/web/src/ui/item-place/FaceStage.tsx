// Rozvinutá deska čelem (maketa „Panel na boku“): obrys, název plochy, přední hrana, čárkovaně desky, které na ni naráží,
// celkové míry; u stěny za kusem podlaha a nábytek před ní.
import {
  boardBox,
  cabinetBox,
  cabinetFrame,
  faceFrame,
  spotPoint,
  toFace,
  toPlan,
  type Cabinet,
  type Face,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { DimH, DimV, L, R, Txt } from '../cabinet-panel/draw.tsx';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { cabinetName, faceTitle } from './face-names.ts';
import { FaceMarks } from './face-marks.tsx';
import { faceMap, faceView } from './face-surface.ts';
import { SurfaceStage } from './SurfaceStage.tsx';

interface Bar {
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Desky, které na plochu naráží (police na boku, příčka na dně): jejich osa v rozvinuté desce. */
function joints(m: Model, face: Face): Bar[] {
  const map = faceMap(m, face);
  const f = faceFrame(m, face.host, face.side);
  if (!map || !f || !('board' in face.host)) return [];
  const [cabId, id] = face.host.board;
  const c = m.cabinets[cabId];
  const own = c?.boards.find((b) => b.id === id);
  if (!c || !own || own.orientation === 'front') return [];
  const fr = cabinetFrame(m, c);
  const at = spotPoint(f, face.side, 0, 0);
  return c.boards.flatMap((b) => {
    if (b.id === id || b.orientation === own.orientation || b.orientation === 'front') return [];
    const k = boardBox(b);
    const corner = (x: number, y: number, z: number) => ({
      ...toPlan(fr, k.x + x, k.y + y),
      z: fr.z0 + k.z + z,
    });
    // Dílec se plochy dotýká: jeho kvádr sahá až k ní (do 2 mm).
    const pts = [corner(0, 0, 0), corner(k.dx, k.dy, k.dz)];
    const deep = pts.map((p) =>
      own.orientation === 'flat' ? p.z - at.z : (p.x - at.x) * f.ey.x + (p.y - at.y) * f.ey.y,
    );
    if (Math.min(...deep.map(Math.abs)) > 2) return [];
    const [p, q] = pts.map((x) => map.to(toFace(f, face.side, x))) as [Vec2, Vec2];
    return own.orientation === 'flat'
      ? [{ a: { x: (p.x + q.x) / 2, y: p.y }, b: { x: (p.x + q.x) / 2, y: q.y } }]
      : [{ a: { x: p.x, y: (p.y + q.y) / 2 }, b: { x: q.x, y: (p.y + q.y) / 2 } }];
  });
}

interface Shadow {
  readonly name: string;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Nábytek, který stojí těsně před stěnou. */
function before(m: Model, face: Face): Shadow[] {
  const map = faceMap(m, face);
  const f = faceFrame(m, face.host, face.side);
  if (!map || !f || !('behind' in face.host)) return [];
  const own = face.host.behind;
  return Object.values(m.cabinets).flatMap((c) => {
    if (c.storeyId !== f.storeyId || !c.boards.length) return [];
    const [k, fr] = [cabinetBox(c), cabinetFrame(m, c)];
    const pts = [0, 1].flatMap((i) => [0, 1].map((j) => toPlan(fr, k.x + k.dx * i, k.y + k.dy * j)));
    const out = pts.map((p) => (p.x - f.origin.x) * f.ey.x + (p.y - f.origin.y) * f.ey.y);
    if (c.id !== own && (Math.min(...out) > 150 || Math.min(...out) < -50)) return [];
    const xs = pts.map((p) => map.to(toFace(f, face.side, { ...p, z: 0 })).x);
    const [x0, x1] = [Math.max(0, Math.min(...xs)), Math.min(map.w, Math.max(...xs))];
    const z0 = fr.z0 + k.z - f.z0;
    return x1 - x0 > 10 ? [{ name: cabinetName(c), x0, x1, z0, z1: z0 + k.dz }] : [];
  });
}

export function Picture(p: { m: Model; own: string; face: Face; at: Place; w: number }) {
  const { m, face, at } = p;
  const map = faceMap(m, face);
  if (!map) return null;
  const X = (v: number) => at.x + v * at.k;
  const Y = (v: number) => at.y - v * at.k;
  const wall = 'behind' in face.host;
  const flat = face.side === 'top' || face.side === 'bottom';
  // Ležící deska svým obrysem (pracovní deska do L není obdélník – zkušební stavby 5-3).
  const rings = flat ? (faceFrame(m, face.host, face.side)?.rings ?? []).map((r) => r.map(map.to)) : [];
  // Přední hrana desky: u boku tam, kde začíná osa u, u ležící desky dole.
  const front = map.flip ? X(map.w) + 14 : X(0) - 6;
  const upright = !wall && !flat && (face.side === 'left' || face.side === 'right');
  return (
    <>
      {rings.length ? (
        rings.map((r, i) => (
          <polygon
            key={i}
            class="d-out"
            data-testid="face-outline"
            points={r.map((q) => `${X(q.x)},${Y(q.y)}`).join(' ')}
          />
        ))
      ) : (
        <R x={X(0)} y={Y(map.h)} w={map.w * at.k} h={map.h * at.k} c="d-out" />
      )}
      <Txt x={X(map.w / 2)} y={Y(map.h) - 10} c="d-popis">
        {faceTitle(m, p.own, face)}
      </Txt>
      {joints(m, face).map((b, i) => (
        <L key={i} x1={X(b.a.x)} y1={Y(b.a.y)} x2={X(b.b.x)} y2={Y(b.b.y)} c="d-hid" />
      ))}
      <FaceMarks m={m} face={face} at={(q) => ({ x: X(q.x), y: Y(q.y) })} />
      {before(m, face).map((r) => (
        <g key={r.name}>
          <R x={X(r.x0)} y={Y(r.z1)} w={(r.x1 - r.x0) * at.k} h={(r.z1 - r.z0) * at.k} c="d-bd" />
          <Txt x={X((r.x0 + r.x1) / 2)} y={Y((r.z0 + r.z1) / 2)} c="d-popis">
            {r.name}
          </Txt>
        </g>
      ))}
      {wall && <L x1={0} y1={Y(0)} x2={p.w} y2={Y(0)} c="d-flr" />}
      {upright && (
        <g transform={`rotate(-90 ${front} ${Y(map.h / 2)})`}>
          <Txt x={front} y={Y(map.h / 2)} c="d-popis">
            přední hrana
          </Txt>
        </g>
      )}
      {flat && (
        <Txt x={X(map.w / 2)} y={Y(0) + 13} c="d-popis">
          přední hrana
        </Txt>
      )}
      <DimH a={X(0)} b={X(map.w)} at={Y(0) + 32} from={Y(0)} text={Math.round(map.w)} c="on2" />
      <DimV a={Y(map.h)} b={Y(0)} at={X(0) - 30} from={X(0)} text={Math.round(map.h)} c="on2" />
    </>
  );
}

export function FaceStage(p: { s: Session; c: Cabinet; face: Face; win: number; alien?: boolean }) {
  const { s, c, face, win } = p;
  const view = faceView(s, c, face);
  if (!view) return null;
  return (
    <SurfaceStage
      s={s}
      id={c.id}
      win={win}
      testid="cab-face-stage"
      label={faceTitle(s.model, c.id, face)}
      view={view}
      alien={p.alien}
      pic={(x) => <Picture m={s.model} own={c.id} face={face} at={x.at} w={x.w} />}
    />
  );
}
