// Šatní tyče jedním klikem (menu nábytku, Vnitřek › Šatní tyče): pevná ve výšce kliknutí, dvě nad sebou
// (pod horní deskou a v půlce), výsuvná pod horní deskou. Tvar tyče a její míry má rails.ts.
import { replaceAt } from '../panel-grid/edit.ts';
import type { LaidSpace } from './inside-split.ts';
import type { InsideDim, InsidePoint } from './inside-types.ts';
import { BELOW_TOP, cabinetRails, nextRailId, PULL_W, RAIL_H, railSelId, type SpaceRail } from './rails.ts';
import { spaceKey, spacesOf } from './spaces.ts';
import type { Cabinet, CabinetSpace } from './types.ts';

type RailTool = 'rail' | 'railPair' | 'railPullout';

/** Výšky os nových pevných tyčí; text = proč nejde žádná. */
function heights(s: LaidSpace, kind: RailTool, p: InsidePoint, has: readonly number[]): number[] | string {
  const r = s.rect;
  if (kind === 'rail') {
    const z = Math.round(Math.min(Math.max(p.z, r.z0 + RAIL_H), r.z1 - RAIL_H));
    return has.some((v) => Math.abs(v - z) < RAIL_H) ? 'Tady už tyč je' : [z];
  }
  // Tyč, která u jedné z obou výšek už visí, zůstane – doplní se jen druhá.
  const free = [r.z1 - BELOW_TOP, (r.z0 + r.z1) / 2].filter((z) => !has.some((v) => Math.abs(v - z) < 100));
  return free.length ? free.map(Math.round) : 'Dvě tyče nad sebou tu už jsou';
}

function added(c: Cabinet, s: LaidSpace, kind: RailTool, p: InsidePoint): SpaceRail[] | string {
  const old = s.panel.rails ?? [];
  if (kind === 'railPullout') {
    const n = old.filter((x) => x.kind === 'pullout').length + 1;
    if (n > 1 && (s.rect.x1 - s.rect.x0) / (n + 1) < PULL_W + 20)
      return `${n} výsuvné tyče se vedle sebe nevejdou`;
    return [{ id: nextRailId(old), kind: 'pullout' }];
  }
  const key = spaceKey(s.path);
  const has = cabinetRails(c)
    .filter((x) => x.key === key && x.kind === 'fixed')
    .map((x) => x.z);
  const zs = heights(s, kind, p, has);
  if (typeof zs === 'string') return zs;
  const out: SpaceRail[] = [];
  for (const z of zs) out.push({ id: nextRailId([...old, ...out]), kind: 'fixed', z });
  return out;
}

export function addRails(c: Cabinet, s: LaidSpace, kind: RailTool, p: InsidePoint) {
  const list = added(c, s, kind, p);
  if (typeof list === 'string') return list;
  const spaces = replaceAt<CabinetSpace>(spacesOf(c), s.path, (n) =>
    n.kind === 'panel' ? { ...n, rails: [...(n.rails ?? []), ...list] } : n,
  );
  const cabinet: Cabinet = { ...c, spaces };
  const created = list.map((t) => railSelId(spaceKey(s.path), t.id));
  const drawn = cabinetRails(cabinet).map((x) => x.id);
  if (!created.every((id) => drawn.includes(id))) return 'Tyč se do téhle přihrádky nevejde';
  const z = list[0]?.z;
  const dims: InsideDim[] =
    kind === 'rail' && z !== undefined ? [{ dir: 'v', from: s.rect.z0, to: z, at: p.x }] : [];
  return { cabinet, created, dims };
}
