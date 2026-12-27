// Stěna místnosti za sestavou (průchod nábytkem 2026-12-27): kuchyňská linka z ní otevře výkres obkladu. Platí, jen
// stojí-li zády ke stejnému líci všechny spodní kusy; linka do L, ostrůvek nebo kus u jiné stěny = nejednoznačné.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { roomFaces } from '../covering/pick.ts';
import type { FaceSide } from '../covering/types.ts';
import { dot, norm, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rowMembers } from './shared-range.ts';
import type { FurnitureAssembly } from './types.ts';

export interface WallBehind {
  readonly roomId: Id;
  readonly wallId: Id;
  readonly side: FaceSide;
}
type Face = WallBehind & { readonly points: readonly { x: number; y: number }[] };

/** Jak daleko za zády kusu stěna ještě je „za ním“ a o kolik do ní smí kus zasahovat (mm). */
const REACH = 600;
const INSIDE = 60;

function faceBehind(m: Model, c: Cabinet, faces: readonly Face[]): Face | null {
  const [f, k] = [cabinetFrame(m, c), cabinetBox(c)];
  const back = toPlan(f, k.x + k.dx / 2, k.y + k.dy);
  let best: { face: Face; gap: number } | null = null;
  for (const face of faces)
    for (let i = 1; i < face.points.length; i++) {
      const [a, b] = [face.points[i - 1], face.points[i]];
      if (!a || !b) continue;
      const along = norm(sub(b, a));
      // Místnost je vlevo od obrysu, líc tedy míří doleva – proti zádům kusu.
      const out = { x: -along.y, y: along.x };
      if (dot(out, f.ey) > -0.999) continue;
      const u = dot(sub(back, a), along);
      const gap = dot(sub(back, a), out);
      if (u < 0 || u > dot(sub(b, a), along) || gap < -INSIDE || gap > REACH) continue;
      if (!best || gap < best.gap) best = { face, gap };
    }
  return best?.face ?? null;
}

/** Líc stěny za celou sestavou; null = není, nebo není jen jeden. */
export function assemblyWall(m: Model, a: FurnitureAssembly): WallBehind | null {
  const members = rowMembers(m, a, 'lower').filter((c) => !c.shared);
  const faces = Object.values(m.rooms)
    .filter((r) => r.storeyId === a.storeyId && r.variant.kind === 'main')
    .flatMap((r) => roomFaces(m, r).map((x) => ({ ...x, roomId: r.id })));
  const behind = members.map((c) => faceBehind(m, c, faces));
  const first = behind[0];
  if (
    !first ||
    behind.some((x) => x?.wallId !== first.wallId || x.side !== first.side || x.roomId !== first.roomId)
  )
    return null;
  return { roomId: first.roomId, wallId: first.wallId, side: first.side };
}
