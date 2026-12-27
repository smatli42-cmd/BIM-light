// Skříň s otevřenými dvířky a povysunutými zásuvkami (navrh-editor-skrine 5, E3 – 3D s otevřenými dvířky):
// jen zobrazení ve 3D, model se nemění. Dvířka se otočí o 90° ven kolem svislé osy v zadním rohu na straně
// pantu (hingeEdges), zásuvka i s korpusem a úchytkou vyjede o polovinu délky výsuvu. Posuvné křídlo na
// přední koleji přejede přes zadní (STAV-nabytek-atyp „Posuvné dveře“).
import type { Vec3 } from '../covering/frame.ts';
import { mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { boardBox, cabinetFrame, toPlan } from './frame.ts';
import { fittingItems, fittingSolidId } from './fittings.ts';
import { hingeEdges } from './roles.ts';
import { flapOf } from './door-types.ts';
import { flapMove } from './flap.ts';
import { tiltFront } from './front-grid.ts';
import { isSlideWing, slideDir, wingIndex, wingTrack } from './sliding.ts';
import { wingHardware } from './sliding-tracks.ts';
import { movedDecal } from './graphic-decals.ts';
import { cabinetSolids, type CabinetSolid } from './solids.ts';
import type { Board, Cabinet } from './types.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { placedFaces } from '../item/mesh-place.ts';
import type { MeshPlacement } from '../mesh/index.ts';

/** Pohyb bodu v půdorysu a výšce. */
export type Move = (p: Vec3) => Vec3;

const turn = (axis: Vec2, deg: number): Move => {
  const a = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return (p) => {
    const [x, y] = [p.x - axis.x, p.y - axis.y];
    return { x: axis.x + x * cos - y * sin, y: axis.y + x * sin + y * cos, z: p.z };
  };
};

const shift =
  (v: Vec2): Move =>
  (p) => ({ x: p.x + v.x, y: p.y + v.y, z: p.z });

/** Posun křídla na přední koleji o šířku bez překryvu ke středu (prostřední doleva); zadní stojí. */
function slideOpen(c: Cabinet, b: Board): number {
  const sl = c.sliding;
  const i = wingIndex(b);
  if (!sl || wingTrack(sl, i) !== sl.tracks - 1) return 0;
  return (slideDir(sl, i) || -1) * (b.length - sl.overlap);
}

/** Pohyb dílců podle id (dvířka, čela zásuvek a jejich korpusy, úchytky čel); `part` = jak moc je otevřeno (0–1). */
export function openMoves(model: Model, c: Cabinet, part = 1): Map<string, Move> {
  const f = cabinetFrame(model, c);
  const out = new Map<string, Move>();
  // Čelo zásuvky přihrádky `front:K:i` → korpus `drawer:K:i:…`, pole nezávislých čel `face:K:i` → `drawer:fK:i:…`.
  const drawerKey = (b: Board) => {
    const m = /^(front|face):([^:]+:\d+)$/.exec(b.gen ?? '');
    return m && (m[1] === 'face' ? 'f' : '') + m[2];
  };
  for (const b of c.boards) {
    const k = boardBox(b);
    if (isSlideWing(b)) {
      const v = slideOpen(c, b);
      const mv = shift(mul(f.ex, v * part));
      // S křídlem jedou i jeho vozíky a rám.
      if (v) for (const id of [b.id, ...wingHardware(b)]) out.set(id, mv);
      continue;
    }
    if (b.role === 'door') {
      const h = hingeEdges(b);
      // Výklop a sklopná dvířka kolem vodorovné osy (flap.ts); čelo myčky jde dolů s jejími dveřmi.
      const m =
        flapOf(b) || tiltFront(c, b)
          ? flapMove(f, b, part)
          : turn(toPlan(f, h.hinge, k.y + k.dy), (h.left ? -90 : 90) * part);
      out.set(b.id, m).set(`handle:${b.id}`, m);
    }
    if (b.role !== 'drawerFront') continue;
    const key = drawerKey(b);
    const box = c.boards.filter((x) => key && x.gen?.startsWith(`drawer:${key}:`));
    const runner = Math.max(0, ...box.map((x) => boardBox(x).dy));
    const m = shift(mul(f.ey, (-(runner || 300) / 2) * part));
    out.set(b.id, m).set(`handle:${b.id}`, m);
    for (const x of box) out.set(x.id, m);
  }
  // Čalounění jede se svým dílcem (STAV-calouneni 2).
  for (const p of cabinetCustomParts(model, c)) {
    const mv = p.mount === 'upholstery' && out.get(p.hostId);
    if (mv) out.set(p.id, mv);
  }
  // Háčky a lišta na dvířkách jedou s nimi.
  for (const it of fittingItems(c)) {
    const mv = out.get(c.fittings?.find((x) => x.id === it.fittingId)?.host ?? '');
    it.boxes.forEach((_, j) => mv && out.set(fittingSolidId(it, j), mv));
  }
  return out;
}

/** Umístění sítě po pohybu dílce. */
function movedPlace(p: MeshPlacement, mv: Move): MeshPlacement {
  const zero = mv({ x: 0, y: 0, z: 0 });
  const dir = (v: Vec3) => {
    const q = mv(p.dir(v));
    return { x: q.x - zero.x, y: q.y - zero.y, z: q.z - zero.z };
  };
  // Klíč nese i pohyb: jiná strana závěsu = jiné místo, i když kus stojí stejně.
  const way = [zero, mv({ x: 1, y: 0, z: 0 }), mv({ x: 0, y: 0, z: 1 })]
    .map((q) => [q.x, q.y, q.z].join())
    .join('|');
  return { ...p, key: `${p.key}|open|${way}`, point: (q) => mv(p.point(q)), dir };
}

/** Těleso po pohybu dílce (i předmět uložený na čele). */
export function movedSolid<T extends CabinetSolid>(s: T, mv: Move): T {
  const decals = s.decals?.map((d) => movedDecal(d, mv));
  if (!s.mesh) return { ...s, faces: s.faces.map((face) => face.map(mv)), ...(decals && { decals }) };
  const mesh = { local: s.mesh.local, place: movedPlace(s.mesh.place, mv) };
  // Trojúhelníky se spočítají, jen když je někdo chce (3D bere síť přímo) – kopie je nesmí číst.
  return Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(s),
      mesh: { value: mesh, enumerable: true },
      faces: { get: () => placedFaces(mesh.local, mesh.place), enumerable: true },
      ...(decals && { decals: { value: decals, enumerable: true } }),
    },
  ) as T;
}

/** Tělesa skříně s otevřenými dvířky a povysunutými zásuvkami (jen pro 3D). */
export function openCabinetSolids(model: Model, c: Cabinet): CabinetSolid[] {
  const m = openMoves(model, c);
  return cabinetSolids(model, c).map((s) => {
    const mv = m.get(s.boardId);
    return mv ? movedSolid(s, mv) : s;
  });
}
