// Dotaz na dělení plochy povrchu (návrh `docs/navrh-deleni-ploch.md` 3.6): dělicí čáry s polohou, buňky
// (podpis, zóna, vlastník) a díly s obálkou, m², typem a sousedy – AI vidí, co může sloučit a čím rozdělit.
import { faceCtx } from '../commands/covering/division-ctx.ts';
import { roomSurfaces } from '../covering/surfaces.ts';
import type { CoveringSurface } from '../covering/surface-types.ts';
import { isFlatKey } from '../division/flat.ts';
import { neighbours } from '../division/adjacency.ts';
import { partOriginKey } from '../division/data.ts';
import type { SurfaceDivision } from '../division/types.ts';
import { isRect, partRects, rectsBox, type RunLayout } from '../division/layout.ts';
import type { Model } from '../model/types.ts';
import { S } from '../commands/schema.ts';
import { SURFACE } from '../commands/covering/division-ctx.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const box = (b: { u0: number; u1: number; v0: number; v1: number }) => ({
  u0: r1(b.u0),
  u1: r1(b.u1),
  v0: r1(b.v0),
  v1: r1(b.v1),
});

/** Sousedé vlastníka buňky přes hranu: id dílů a podpisy buněk zón. */
function neighbourMap(l: RunLayout): Map<string, Set<string>> {
  const name = (k: number) => l.owner[k] ?? l.grid.cells[k]?.key ?? '';
  const out = new Map<string, Set<string>>();
  for (const [a, b] of neighbours(l)) {
    const [x, y] = [name(a), name(b)];
    if (x === y) continue;
    out.set(x, (out.get(x) ?? new Set()).add(y));
    out.set(y, (out.get(y) ?? new Set()).add(x));
  }
  return out;
}

/** Dělicí čáry úseku: poloha a rozsah z výpočtu, vazba a konce z dat. */
function dividerInfo(l: RunLayout, div: SurfaceDivision | undefined) {
  return l.segs
    .filter((s) => !s.id.startsWith('z'))
    .map((s) => {
      const d = div?.dividers.find((x) => x.id === s.id);
      const pt = (x: { x: number; y: number }) => ({ u: r1(x.x), v: r1(x.y) });
      return {
        id: s.id,
        dir: s.dir,
        ...(s.dir === 'free' ? { p: pt(s.p), q: pt(s.q), pts: d?.pts } : { pos: r1(s.pos) }),
        from: d?.at.from,
        d: d?.at.d,
        a: r1(s.a),
        b: r1(s.b),
        ends: d?.ends,
      };
    });
}

type TypeName = (id: string | null) => string | null;

function runInfo(m: Model, roomId: string, key: string, l: RunLayout, typeName: TypeName) {
  const room = m.rooms[roomId];
  const [wallId, side] = key.split(':');
  // Podlaha a strop (D3): plochy místa `floor` / `ceiling`; líc: stěna, strana a úsek.
  const mine = (s: CoveringSurface) =>
    isFlatKey(key) ? s.place === key : s.wallId === wallId && s.side === side && (s.run ?? 0) === l.run;
  const surfaces = room ? roomSurfaces(m, room).filter(mine) : [];
  const nb = neighbourMap(l);
  const div = room?.coverings?.divisions?.[key];
  const zoneType = (z: number) => l.ext.bands.find((b) => b.index === z)?.typeId ?? null;
  return {
    run: l.run,
    length: r1(l.ext.length),
    v0: r1(l.ext.vb),
    v1: r1(l.ext.vt),
    dividers: dividerInfo(l, div),
    cells: l.grid.cells.map((c, k) => ({
      key: c.key,
      zone: c.zone,
      owner: l.owner[k] ?? null,
      ...(l.owner[k] === null && { typeId: zoneType(c.zone), neighbours: [...(nb.get(c.key) ?? [])] }),
      box: box(rectsBox(c.rects) ?? { u0: 0, u1: 0, v0: 0, v1: 0 }),
    })),
    parts: (div?.parts ?? [])
      .filter((p) => (p.run ?? 0) === l.run)
      .flatMap((p) => {
        const rs = partRects(l, p.id);
        const b = rectsBox(rs);
        if (!b) return [];
        const s = surfaces.find((x) => x.region === p.id);
        return [
          {
            id: p.id,
            typeId: p.typeId,
            typeName: typeName(p.typeId),
            cells: l.grid.cells.filter((_, k) => l.owner[k] === p.id).map((c) => c.key),
            box: box(b),
            shape: isRect(rs) ? 'rect' : 'polygon',
            area: Math.round((s?.area ?? 0) / 1e4) / 100,
            neighbours: [...(nb.get(p.id) ?? [])],
            originKey: partOriginKey(key, p.id),
          },
        ];
      }),
  };
}

export const coveringDivision = defineQuery<{ roomId: string; surface: string }, unknown>({
  name: 'covering.division',
  label: 'Dělení plochy',
  description:
    'Dělení plochy povrchu (líc stěny `wallId:strana`): po úsecích líce dividers = dělicí čáry (id, dir v / h, ' +
    'pos = u nebo v v mm, from + d = vazba, a–b = rozsah, ends), cells = buňky (key = podpis pro ' +
    'covering.mergeParts › cells, zone, owner = díl nebo null = typ zóny, box), parts = díly (id, typeId, ' +
    'cells, box = obálka, shape rect / polygon (L, U), area v m² bez otvorů, neighbours = sousední díly ' +
    'a buňky přes hranu – jen ty jde sloučit, originKey). Úpravy: covering.divide, divideGrid, mergeParts, ' +
    'setPart, unmergePart, moveDivider, removeDivider.',
  group: 'Povrchy',
  params: S.object({ roomId: S.id, surface: SURFACE }, ['roomId', 'surface']),
  run(m, p) {
    const c = faceCtx(m, p.roomId, p.surface);
    const typeName = (id: string | null) => (id ? (m.coveringTypes[id]?.name ?? null) : null);
    return {
      surface: p.surface,
      runs: c.exts.map((_, run) => runInfo(m, p.roomId, p.surface, c.layout(run), typeName)),
    };
  },
});
