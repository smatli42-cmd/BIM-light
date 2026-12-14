// Přichycení počátku spárořezu (krok B připomínek 2026-12-07; ArchiTiles „počátek kladení“, Revit Align
// vzoru): body v rovině plochy, kam obkladač počátek dává – rohy a střed stěny, hrany a osy otvorů, hrany
// zón (začátek obkladu nad soklem), u podlahy a stropu okraje a střed obálky. Přichytává se každá osa
// zvlášť (u = po líci, v = výška), takže jde „osa okna × hrana soklu“. Okno aplikace i AI berou stejné body.
import type { Vec2 } from '../geometry/index.ts';
import { zoneBands, zonesFor } from '../covering/zones.ts';
import type { Room } from '../room/types.ts';
import type { RoomElevationPanel } from './panels.ts';
import { panelBoundaries } from './panel-parts.ts';

export interface OriginSnap {
  readonly value: number;
  /** Proč: „roh“, „střed stěny“, „osa otvoru“, „hrana zóny“… */
  readonly label: string;
}

export interface OriginSnaps {
  readonly u: readonly OriginSnap[];
  readonly v: readonly OriginSnap[];
}

/** Hodnoty bez opakování (první popisek vyhrává), seřazené. */
function unique(list: readonly OriginSnap[]): OriginSnap[] {
  const out: OriginSnap[] = [];
  for (const s of list) if (!out.some((x) => Math.abs(x.value - s.value) < 0.5)) out.push(s);
  return out.sort((a, b) => a.value - b.value);
}

/** Body přichycení počátku pro panel výkresu (rovina plochy panelu); `skip` = id čáry, která se táhne. */
export function originSnaps(room: Room, p: RoomElevationPanel, skip?: string): OriginSnaps {
  const { u0, v0, u1, v1 } = p.box;
  const wall = p.place === 'wall';
  const u: OriginSnap[] = [
    { value: u0, label: wall ? 'roh stěny' : 'okraj' },
    { value: u1, label: wall ? 'roh stěny' : 'okraj' },
  ];
  const v: OriginSnap[] = [
    { value: v0, label: wall ? 'podlaha' : 'okraj' },
    { value: v1, label: wall ? 'strop' : 'okraj' },
  ];
  if (wall && p.wallId && p.side)
    for (const b of zoneBands(zonesFor(room, p.wallId, p.side), v1))
      if (b.v1 > v0 + 1 && b.v1 < v1 - 1) v.push({ value: b.v1, label: 'hrana zóny' });
  for (const b of panelBoundaries(room, p).filter((x) => x.id !== skip))
    if (b.dir === 'free') {
      u.push({ value: b.p.x, label: 'konec čáry' }, { value: b.q.x, label: 'konec čáry' });
      v.push({ value: b.p.y, label: 'konec čáry' }, { value: b.q.y, label: 'konec čáry' });
    } else (b.dir === 'v' ? u : v).push({ value: b.pos, label: 'hrana plochy' });
  // Podlaha a strop (D3b): rohy obrysu místnosti (i vnitřní roh L), ne jen okraje obálky.
  if (!wall)
    for (const s of p.surfaces)
      for (const q of s.polygons.flatMap((x) => x.outer)) {
        u.push({ value: q.x, label: 'roh místnosti' });
        v.push({ value: q.y, label: 'roh místnosti' });
      }
  for (const o of p.openings) {
    u.push({ value: (o.u0 + o.u1) / 2, label: 'osa otvoru' });
    u.push({ value: o.u0, label: 'hrana otvoru' }, { value: o.u1, label: 'hrana otvoru' });
    if (o.v0 > v0 + 1) v.push({ value: o.v0, label: 'parapet' });
    v.push({ value: o.v1, label: 'nadpraží' });
  }
  // Střed až nakonec: při shodě (parapet v polovině výšky) vyhraje konkrétnější popisek.
  u.push({ value: (u0 + u1) / 2, label: wall ? 'střed stěny' : 'střed' });
  v.push({ value: (v0 + v1) / 2, label: wall ? 'střed výšky' : 'střed' });
  return { u: unique(u), v: unique(v) };
}

export interface SnappedOrigin {
  readonly point: Vec2;
  /** Přichycená hodnota a popisek po osách (null = volně). */
  readonly u: OriginSnap | null;
  readonly v: OriginSnap | null;
}

const nearest = (list: readonly OriginSnap[], x: number, tol: number) => {
  let best: OriginSnap | null = null;
  for (const s of list)
    if (Math.abs(s.value - x) <= tol && (!best || Math.abs(s.value - x) < Math.abs(best.value - x))) best = s;
  return best;
};

/** Přichytí bod roviny (každou osu zvlášť) v dosahu `tol` (mm roviny). */
export function snapOrigin(snaps: OriginSnaps, p: Vec2, tol: number): SnappedOrigin {
  const u = nearest(snaps.u, p.x, tol);
  const v = nearest(snaps.v, p.y, tol);
  return { point: { x: u ? u.value : p.x, y: v ? v.value : p.y }, u, v };
}
